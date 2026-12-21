import { fork, type ChildProcess, type Serializable } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest } from '../../contracts/src/index.js';
import type { ProgramHost } from './program-host.js';
import { ProgramInput, ProgramResult, type ProgramCandidate, type ProgramBundle, type ProgramValidation } from '../../contracts/src/program.js';
import { SessionContextSnapshot } from '../../contracts/src/session-context.js';

export class ProgramEvaluator {
  private host?: ProgramHost;
  private effects?: AbortController;
  setHost(host: ProgramHost): void { this.host = host; }
  private child?: ChildProcess; private temp?: string; private busy = false; private ready?: Promise<void>; private codeDigest?: string;
  private start(): Promise<void> {
    this.temp = mkdtempSync(join(tmpdir(), 'dc-rules-dml-'));
    const child = this.child = fork(fileURLToPath(new URL('./program-worker.js', import.meta.url)), [], {
      cwd: this.temp, env: { HOME: this.temp, TMPDIR: this.temp, PATH: dirname(process.execPath), NODE_NO_WARNINGS: '1' },
      execArgv: ['--max-old-space-size=384'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'], serialization: 'json',
    });
    return new Promise((resolve, reject) => {
      const cleanup = (): void => { clearTimeout(timer); child.off('message', message); child.off('exit', exit); child.off('error', error); };
      const fail = (e: Error): void => { cleanup(); this.close(); reject(e); };
      const message = (m: unknown): void => { if ((m as { ready?: boolean }).ready) { cleanup(); resolve(); } };
      const exit = (): void => fail(new Error('DML program worker exited during startup'));
      const error = (e: Error): void => fail(e);
      const timer = setTimeout(() => fail(new Error('DML program startup timeout')), 20000);
      child.on('message', message); child.on('exit', exit); child.on('error', error);
    });
  }
  private async request(request: unknown, timeout: number, signal?: AbortSignal): Promise<unknown> {
    signal?.throwIfAborted(); if (this.busy) throw new Error('DML program worker is busy'); this.busy = true;
    try {
      this.ready ??= this.start();
      const cancelStartup = (): void => this.close();
      signal?.addEventListener('abort', cancelStartup, { once: true });
      try { await this.ready; signal?.throwIfAborted(); } finally { signal?.removeEventListener('abort', cancelStartup); }
      const host = this.host; const controller = this.effects = new AbortController(); let effects = 0, events = 0;
      return await new Promise((resolve, reject) => {
        const child = this.child!;
        const cleanup = (): void => { controller.abort(); if (this.effects === controller) this.effects = undefined; clearTimeout(timer); child.off('message', message); child.off('exit', exit); child.off('error', error); signal?.removeEventListener('abort', abort); };
        const fail = (e: Error): void => { cleanup(); this.close(); reject(e); };
        const message = (m: unknown): void => {
          const data = m as { value?: unknown; error?: string; effect?: { id: number; kind: string; request: unknown }; event?: Parameters<NonNullable<ProgramHost['event']>>[0] };
          if (Buffer.byteLength(JSON.stringify(m)) > 512 * 1024) { fail(new Error('DML host request exceeds its size limit')); return; }
          if (data.event) { try { if (++events <= 200) host?.event?.(data.event); } catch { fail(new Error('DeepClause host event delivery failed')); } return; }
          if (data.effect) {
            if (++effects > 16) { fail(new Error('DeepClause reached its 16-step model/input limit')); return; }
            const effect = data.effect;
            const dispatch = async (): Promise<unknown> => {
              if (!host) throw new Error('Semantic rules need pi current model; run this policy in pi');
              if (effect.kind === 'model') return host.complete({ ...(effect.request as Parameters<ProgramHost['complete']>[0]), signal: controller.signal });
              if (effect.kind === 'judge') return host.judge({ ...(effect.request as Parameters<ProgramHost['judge']>[0]), signal: controller.signal });
              if (effect.kind === 'resolve' && host.resolve) return host.resolve(effect.request, controller.signal);
              if (effect.kind === 'input' && host.input && typeof effect.request === 'string') return host.input(effect.request.slice(0, 1600), controller.signal);
              throw new Error('Unsupported DeepClause host operation');
            };
            const reply = (value: { reply: number; value?: unknown; error?: string }): void => {
              if (controller.signal.aborted || !child.connected) return;
              try {
                if (Buffer.byteLength(JSON.stringify(value)) > 512 * 1024) { fail(new Error('DeepClause host reply exceeds its size limit')); return; }
                child.send(value as Serializable, error => { if (error && !controller.signal.aborted) fail(error); });
              } catch { if (!controller.signal.aborted) fail(new Error('DeepClause host reply could not be delivered')); }
            };
            void dispatch().then(value => reply({ reply: effect.id, value }), error => reply({ reply: effect.id, error: String(error).slice(0, 1600) })); return;
          }
          if (data.error) { fail(new Error(data.error)); return; }
          if ('value' in data) { cleanup(); resolve(data.value); }
        };
        const exit = (): void => fail(new Error('DML program worker exited; no answer established'));
        const error = (e: Error): void => fail(e);
        const abort = (): void => fail(new Error('DML program evaluation cancelled'));
        const timer = setTimeout(() => fail(new Error('DML program evaluation timeout')), timeout);
        child.on('message', message); child.once('exit', exit); child.once('error', error); signal?.addEventListener('abort', abort, { once: true });
        child.send(request as Serializable, error => { if (error) fail(error); });
      });
    } finally { this.busy = false; }
  }
  async validate(candidate: ProgramCandidate, prior?: ProgramBundle, signal?: AbortSignal): Promise<ProgramValidation> {
    const value = await this.request({ kind: 'validate', candidate, prior }, candidate.language ? 90000 : 30000, signal) as ProgramValidation;
    if (value?.passed !== true || value.validator !== 'rules.dml.validate.v1' || value.sdk !== '0.7.2') throw new Error('Invalid program validation report'); return value;
  }
  async evaluate(code: string, input: ProgramInput, signal?: AbortSignal, language?: 'dml', sessionContext?: SessionContextSnapshot): Promise<ProgramResult> {
    if (this.busy) throw new Error('DML program worker is busy');
    const hash = digest({ code, language: language ?? 'deterministic' }); if (this.codeDigest && this.codeDigest !== hash) this.close();
    this.codeDigest = hash;
    const data = ProgramInput.parse(input);
    if (Buffer.byteLength(JSON.stringify(data)) > 2 * 1024 * 1024) throw new Error('DML observations exceed 2 MiB');
    const context = language && sessionContext ? SessionContextSnapshot.parse(JSON.parse(JSON.stringify(sessionContext))) : undefined;
    if (context && Buffer.byteLength(JSON.stringify({ input: data, sessionContext: context })) > 2 * 1024 * 1024) throw new Error('DML observations and session context exceed 2 MiB');
    return ProgramResult.parse(await this.request({ kind: 'run', code, input: data, language, ...(context ? { sessionContext: context } : {}) }, language ? 90000 : 10000, signal));
  }
  close(): void {
    this.effects?.abort(); this.effects = undefined;
    this.child?.kill('SIGKILL'); this.child = undefined; this.ready = undefined; this.codeDigest = undefined;
    if (this.temp) { rmSync(this.temp, { recursive: true, force: true }); this.temp = undefined; }
  }
}
