// Offline release hygiene, not a replacement for human review or server push protection.
// Reports locations/rule names only, never suspected secret values.
import { execFileSync } from 'node:child_process';
import { readFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';

const mode = process.argv.includes('--staged') ? 'index' : process.argv.find(a => a.startsWith('--tree='))?.slice(7) ?? 'worktree';
if (!/^[\w./-]+$/.test(mode)) throw Error('Invalid tree');
const git = args => execFileSync('git', args, { maxBuffer: 20 * 1024 * 1024 });
const names = mode === 'index' ? git(['ls-files', '-z']) : mode === 'worktree'
  ? git(['ls-files', '-c', '-o', '--exclude-standard', '-z'])
  : git(['ls-tree', '-r', '-z', '--name-only', mode]);
const files = [...new Set(names.toString().split('\0').filter(Boolean))].sort();
const reference = /^\.pi\/deepclause\/rules\/plans\/dml-first\/(?:AGENTS\.md|CONTRACT\.md|contract\.mjs|fixtures\.mjs|manifest\.json|policy\.dml)$/;
const findings = []; let bytes = 0; const tree = createHash('sha256');
const add = (path, line, rule) => findings.push({ path, line, rule });
const rules = [
  ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/g],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g],
  ['model-api-key', /\bsk-(?:proj-|svcacct-|ant-api\d+-)?[A-Za-z0-9_-]{16,}\b/g],
  ['aws-access-key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
  ['google-api-key', /\bAIza[A-Za-z0-9_-]{30,}\b/g],
  ['npm-token', /\bnpm_[A-Za-z0-9]{30,}\b/g],
  ['stripe-secret', /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/g],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g],
  ['credential-in-url', /\b[a-z][a-z\d+.-]*:\/\/[^\s/@:]+:[^\s/@]+@/gi],
  ['npm-auth-value', /(?:^|\n)\s*(?:[^\s=]*:)?(?:_authToken|_auth|_password)\s*=\s*(?!\$\{)[^\s]{8,}/g],
];
const assignment = /(?<![\w$:-])\b([\w$]*(?:api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|token|secret)[\w$]*)["']?\s*[:=]\s*["']([^"'\r\n]+)["']/gi;
const entropy = text => { const counts = new Map(); for (const c of text) counts.set(c, (counts.get(c) ?? 0) + 1); return [...counts.values()].reduce((n, count) => n - count / text.length * Math.log2(count / text.length), 0); };
for (const path of files) {
  const forbidden = /(?:^|\/)(?:node_modules|\.git|\.ssh|\.aws)(?:\/|$)|(?:^|\/)\.env(?:\.|$)|\.(?:sqlite(?:-wal|-shm)?|db|pem|p12|pfx|key|tgz|log)$|^docs\/(?:live-results\/|benchmark.*-latest\.json|CODEX)/i.test(path)
    || path.startsWith('.pi/') && !reference.test(path);
  if (forbidden && !/(?:^|\/)\.env\.example$/.test(path)) add(path, 0, 'private-or-generated-artifact');
  let data;
  if (mode === 'worktree') {
    const stat = lstatSync(path); if (!stat.isFile()) { add(path, 0, 'non-regular-source'); continue; }
    data = readFileSync(path);
  } else {
    const metadata = mode === 'index' ? git(['ls-files', '--stage', '--', path]).toString() : git(['ls-tree', mode, '--', path]).toString();
    if (/^120000\b/.test(metadata)) { add(path, 0, 'source-symlink'); continue; }
    data = git(['show', `${mode === 'index' ? '' : mode}:${path}`]);
  }
  bytes += data.length; tree.update(path); tree.update('\0'); tree.update(data); tree.update('\0');
  if (data.length > 5 * 1024 * 1024 || data.includes(0)) { add(path, 0, 'large-or-binary-source-needs-review'); continue; }
  const text = data.toString('utf8');
  for (const [rule, regex] of rules) for (const m of text.matchAll(regex)) add(path, text.slice(0, m.index).split('\n').length, rule);
  for (const m of text.matchAll(assignment)) {
    const value = m[2];
    // Only explicit synthetic test values qualify; no key-format exception exists above.
    if (/^(?:tests|fixtures)\//.test(path) && /^(?:fixture|synthetic|mock|test)[-_: ]/i.test(value)) continue;
    if (/^(?:\$\{|process\.|your[-_ ]|example[-_ ]|placeholder|undefined|null|unknown)/i.test(value)) continue;
    add(path, text.slice(0, m.index).split('\n').length, 'literal-credential-assignment');
  }
  for (const m of text.matchAll(/["']([A-Za-z0-9+/=]{40,})["']/g)) {
    const value = m[1]; if (/^[a-f\d]+$/i.test(value)) continue; // Hash literals; assignment rules still apply.
    if (entropy(value) >= 4.5) add(path, text.slice(0, m.index).split('\n').length, 'high-entropy-literal-needs-review');
  }
  if (text.includes(homedir() + '/')) add(path, 0, 'local-machine-path-needs-review');
}
console.log(JSON.stringify({ scope: mode, filesScanned: files.length, bytesScanned: bytes, sourceDigest: tree.digest('hex'), passed: files.length > 0 && findings.length === 0, findings }, null, 2));
process.exitCode = files.length && !findings.length ? 0 : 1;
