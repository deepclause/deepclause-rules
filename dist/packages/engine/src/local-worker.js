import { createConnection } from 'node:net';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, lstatSync, rmSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { uid } from '../../contracts/src/index.js';
import { encodeFacts, decodeAnswer } from './template.js';
export function checkPrivate(path, directory = false) {
    const st = lstatSync(path);
    if (st.isSymbolicLink() || st.uid !== process.getuid?.() || st.mode & 0o077 || directory && !st.isDirectory() || !directory && !st.isSocket())
        throw new Error('Worker socket/directory must be private, user-owned and non-symlink');
}
export class LocalEvaluator {
    directory;
    socket;
    constructor(directory) {
        this.directory = directory;
        this.socket = join(directory, 'worker-v1.sock');
    }
    async evaluate(rows, signal) {
        encodeFacts(rows);
        signal?.throwIfAborted();
        mkdirSync(this.directory, { recursive: true, mode: 0o700 });
        checkPrivate(this.directory, true);
        if (this.socket.length > 100)
            throw new Error('Local worker socket path too long; use one-shot diagnostic mode');
        try {
            return await this.request(rows, signal);
        }
        catch (e) {
            if (!['ENOENT', 'ECONNREFUSED'].includes(e.code ?? ''))
                throw e;
        }
        const lock = join(this.directory, 'worker-start.lock');
        let ownsLock = false;
        try {
            mkdirSync(lock, { mode: 0o700 });
            ownsLock = true;
        }
        catch (e) {
            if (e.code !== 'EEXIST')
                throw e;
            checkPrivate(lock, true);
            if (Date.now() - lstatSync(lock).mtimeMs > 30000) {
                rmSync(lock, { recursive: true });
                return this.evaluate(rows, signal);
            }
        }
        if (ownsLock) {
            if (existsSync(this.socket)) {
                checkPrivate(this.socket);
                rmSync(this.socket);
            }
            const cwd = mkdtempSync(join(tmpdir(), 'dc-rules-service-'));
            const child = spawn(process.execPath, [fileURLToPath(new URL('./service.js', import.meta.url)), this.directory, cwd], { cwd, detached: true, stdio: 'ignore', env: { PATH: dirname(process.execPath), HOME: cwd, TMPDIR: cwd, NODE_NO_WARNINGS: '1' } });
            child.unref();
            child.once('error', () => { rmSync(lock, { recursive: true, force: true }); rmSync(cwd, { recursive: true, force: true }); });
        }
        const deadline = Date.now() + 25000;
        while (Date.now() < deadline) {
            signal?.throwIfAborted();
            try {
                return await this.request(rows, signal);
            }
            catch (e) {
                if (!['ENOENT', 'ECONNREFUSED'].includes(e.code ?? ''))
                    throw e;
            }
            await new Promise(r => setTimeout(r, 40));
        }
        throw new Error('Local worker startup timed out; use dc-rules doctor for one-shot diagnostics');
    }
    async request(rows, signal) {
        if (existsSync(this.socket))
            checkPrivate(this.socket);
        const nonce = uid();
        return new Promise((resolve, reject) => {
            const socket = createConnection(this.socket);
            let data = '';
            const timer = setTimeout(() => finish(new Error('Worker response timeout')), 25000);
            const cleanup = () => { clearTimeout(timer); signal?.removeEventListener('abort', abort); socket.destroy(); };
            const finish = (e) => { cleanup(); reject(e); };
            const abort = () => finish(new Error('Worker evaluation cancelled'));
            signal?.addEventListener('abort', abort, { once: true });
            socket.on('error', finish);
            socket.on('connect', () => socket.write(JSON.stringify({ schema: 1, sdk: '0.7.2', nonce, rows }) + '\n'));
            socket.on('data', chunk => {
                data += chunk.toString('utf8');
                if (data.length > 100000)
                    return finish(new Error('Worker response too large'));
                if (!data.includes('\n'))
                    return;
                try {
                    const output = JSON.parse(data.trim());
                    if (output.schema !== 1 || output.sdk !== '0.7.2' || output.nonce !== nonce)
                        throw new Error('Worker protocol/version mismatch');
                    if (output.error)
                        throw new Error(String(output.error));
                    const result = decodeAnswer(JSON.stringify(output.rows), rows.length);
                    cleanup();
                    resolve(result);
                }
                catch (e) {
                    finish(e);
                }
            });
        });
    }
    close() { } // Shared service owns its lifetime; idle shutdown, not caller exit.
}
//# sourceMappingURL=local-worker.js.map