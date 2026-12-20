import { fork, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeFacts, decodeAnswer, type FactRow, type ResultRow } from './template.js';

export class DmlEvaluator {
  private child?: ChildProcess;
  private temp?: string;
  private ready?: Promise<void>;
  private busy = false;
  private diagnostic = '';
  private start(): Promise<void> {
    this.temp = mkdtempSync(join(tmpdir(), 'dc-rules-worker-'));
    this.child = fork(fileURLToPath(new URL('./worker.js', import.meta.url)), [], {
      cwd: this.temp, env: { PATH: dirname(process.execPath), HOME: this.temp, TMPDIR: this.temp, NODE_NO_WARNINGS: '1' },
      execArgv: ['--max-old-space-size=384'], stdio: ['ignore', 'ignore', 'pipe', 'ipc'], serialization: 'json',
    });
    this.child.stderr?.on('data', (data: Buffer) => { this.diagnostic = (this.diagnostic + data.toString()).slice(-2000); });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { cleanup(); this.close(); reject(new Error('SDK startup timed out')); }, 20000);
      const child = this.child!;
      const cleanup = (): void => { clearTimeout(timer); child.off('message', message); child.off('exit', exit); child.off('error', error); };
      const message = (m: unknown): void => { if ((m as { ready?: boolean }).ready) { cleanup(); resolve(); } };
      const exit = (): void => { cleanup(); reject(new Error('SDK worker exited during startup: ' + this.diagnostic)); };
      const error = (e: Error): void => { cleanup(); reject(e); };
      child.on('message', message); child.on('exit', exit); child.on('error', error);
    });
  }
  async evaluate(rows: FactRow[], signal?: AbortSignal): Promise<ResultRow[]> {
    encodeFacts(rows); signal?.throwIfAborted();
    if (this.busy) throw new Error('Policy worker is busy'); this.busy = true;
    try {
      this.ready ??= this.start(); await this.ready; signal?.throwIfAborted();
      return await new Promise<ResultRow[]>((resolve, reject) => {
        const child = this.child!;
        const cleanup = (): void => { clearTimeout(timer); child.off('message', message); child.off('exit', exit); child.off('error', error); signal?.removeEventListener('abort', abort); };
        const fail = (e: Error): void => { cleanup(); this.close(); reject(e); };
        const message = (m: unknown): void => {
          try {
            const data = m as { rows?: unknown; error?: string };
            if (data.error) throw new Error(data.error);
            const output = decodeAnswer(JSON.stringify(data.rows), rows.length); cleanup(); resolve(output);
          } catch (e) { fail(e as Error); }
        };
        const exit = (): void => fail(new Error('SDK worker exited: ' + this.diagnostic));
        const error = (e: Error): void => fail(e);
        const abort = (): void => fail(new Error('Policy evaluation cancelled'));
        const timer = setTimeout(() => fail(new Error('DML evaluation timed out')), 10000);
        child.once('message', message); child.once('exit', exit); child.once('error', error); signal?.addEventListener('abort', abort, { once: true });
        child.send({ rows }, e => { if (e) fail(e); });
      });
    } finally { this.busy = false; }
  }
  close(): void {
    this.child?.kill('SIGKILL'); this.child = undefined; this.ready = undefined;
    if (this.temp) { rmSync(this.temp, { recursive: true, force: true }); this.temp = undefined; }
  }
}
