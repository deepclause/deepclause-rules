import { fork } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeFacts, decodeAnswer } from './template.js';
export class DmlEvaluator {
    child;
    temp;
    ready;
    busy = false;
    diagnostic = '';
    start() {
        this.temp = mkdtempSync(join(tmpdir(), 'dc-rules-worker-'));
        this.child = fork(fileURLToPath(new URL('./worker.js', import.meta.url)), [], {
            cwd: this.temp, env: { PATH: dirname(process.execPath), HOME: this.temp, TMPDIR: this.temp, NODE_NO_WARNINGS: '1' },
            execArgv: ['--max-old-space-size=384'], stdio: ['ignore', 'ignore', 'pipe', 'ipc'], serialization: 'json',
        });
        this.child.stderr?.on('data', (data) => { this.diagnostic = (this.diagnostic + data.toString()).slice(-2000); });
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => { cleanup(); this.close(); reject(new Error('SDK startup timed out')); }, 20000);
            const child = this.child;
            const cleanup = () => { clearTimeout(timer); child.off('message', message); child.off('exit', exit); child.off('error', error); };
            const message = (m) => { if (m.ready) {
                cleanup();
                resolve();
            } };
            const exit = () => { cleanup(); reject(new Error('SDK worker exited during startup: ' + this.diagnostic)); };
            const error = (e) => { cleanup(); reject(e); };
            child.on('message', message);
            child.on('exit', exit);
            child.on('error', error);
        });
    }
    async evaluate(rows, signal) {
        encodeFacts(rows);
        signal?.throwIfAborted();
        if (this.busy)
            throw new Error('Policy worker is busy');
        this.busy = true;
        try {
            this.ready ??= this.start();
            await this.ready;
            signal?.throwIfAborted();
            return await new Promise((resolve, reject) => {
                const child = this.child;
                const cleanup = () => { clearTimeout(timer); child.off('message', message); child.off('exit', exit); child.off('error', error); signal?.removeEventListener('abort', abort); };
                const fail = (e) => { cleanup(); this.close(); reject(e); };
                const message = (m) => {
                    try {
                        const data = m;
                        if (data.error)
                            throw new Error(data.error);
                        const output = decodeAnswer(JSON.stringify(data.rows), rows.length);
                        cleanup();
                        resolve(output);
                    }
                    catch (e) {
                        fail(e);
                    }
                };
                const exit = () => fail(new Error('SDK worker exited: ' + this.diagnostic));
                const error = (e) => fail(e);
                const abort = () => fail(new Error('Policy evaluation cancelled'));
                const timer = setTimeout(() => fail(new Error('DML evaluation timed out')), 10000);
                child.once('message', message);
                child.once('exit', exit);
                child.once('error', error);
                signal?.addEventListener('abort', abort, { once: true });
                child.send({ rows }, e => { if (e)
                    fail(e); });
            });
        }
        finally {
            this.busy = false;
        }
    }
    close() {
        this.child?.kill('SIGKILL');
        this.child = undefined;
        this.ready = undefined;
        if (this.temp) {
            rmSync(this.temp, { recursive: true, force: true });
            this.temp = undefined;
        }
    }
}
//# sourceMappingURL=dml.js.map