import { createServer } from 'node:net';
import { chmodSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DmlEvaluator } from './dml.js';
import { checkPrivate } from './local-worker.js';
import { encodeFacts } from './template.js';
const directory = process.argv[2];
const temp = process.argv[3];
checkPrivate(directory, true);
const socketPath = join(directory, 'worker-v1.sock');
const lock = join(directory, 'worker-start.lock');
const evaluator = new DmlEvaluator();
let queue = Promise.resolve();
let pending = 0;
let idle;
const reset = () => { clearTimeout(idle); idle = setTimeout(() => { if (!pending)
    shutdown();
else
    reset(); }, 30000); };
const shutdown = () => { evaluator.close(); server.close(); rmSync(socketPath, { force: true }); rmSync(lock, { force: true, recursive: true }); rmSync(temp, { force: true, recursive: true }); process.exit(0); };
const server = createServer(socket => {
    if (pending >= 32) {
        socket.destroy();
        return;
    }
    let data = '';
    let accepted = false;
    socket.setTimeout(30000, () => socket.destroy());
    socket.on('error', () => { });
    socket.on('data', chunk => {
        if (accepted) {
            socket.destroy();
            return;
        }
        data += chunk.toString('utf8');
        if (data.length > 100000) {
            socket.destroy();
            return;
        }
        if (!data.includes('\n'))
            return;
        accepted = true;
        let request;
        try {
            request = JSON.parse(data.trim());
            if (request.schema !== 1 || request.sdk !== '0.7.2' || typeof request.nonce !== 'string' || request.nonce.length > 100 || !Array.isArray(request.rows))
                throw new Error('Invalid protocol');
            encodeFacts(request.rows);
        }
        catch {
            socket.destroy();
            return;
        }
        const { rows, nonce } = request;
        pending++;
        reset();
        queue = queue.then(async () => {
            try {
                const output = await evaluator.evaluate(rows);
                socket.end(JSON.stringify({ schema: 1, sdk: '0.7.2', nonce, rows: output }) + '\n');
            }
            catch (e) {
                socket.end(JSON.stringify({ schema: 1, sdk: '0.7.2', nonce, error: e instanceof Error ? e.message : 'Evaluation failed' }) + '\n');
            }
            finally {
                pending--;
                reset();
            }
        });
    });
});
server.on('error', () => shutdown());
server.listen(socketPath, () => { chmodSync(socketPath, 0o600); rmSync(lock, { recursive: true, force: true }); reset(); });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
//# sourceMappingURL=service.js.map