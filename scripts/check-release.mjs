// Offline manifest, public-documentation and Git-install checks; not live qualification.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
const root = process.cwd(); const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(pkg.version, '0.1.0-alpha.1');
assert.equal(pkg.dependencies['deepclause-sdk'], '0.7.2');
assert.equal(pkg.devDependencies['@earendil-works/pi-coding-agent'], '1.10.0');
assert.equal(pkg.peerDependencies['@earendil-works/pi-coding-agent'], '*');
assert.equal(pkg.dependencies['@earendil-works/pi-coding-agent'], undefined);
assert.equal(pkg.packageManager, 'pnpm@10.34.1');
assert.equal(pkg.publishConfig.tag, 'alpha');
assert.deepEqual(pkg.pi.extensions, ['./dist/packages/adapters/pi/src/index.js']);
assert.deepEqual(pkg.pi.skills, ['./skills']);
const runtime = pkg.pi.extensions[0]; assert.ok(existsSync(runtime), 'Build the tracked Git-install runtime first');
const registrations = readFileSync('packages/adapters/pi/src/authoring.ts', 'utf8').matchAll(/registerCommand\('([^']+)'/g);
assert.deepEqual([...registrations].map(m => m[1]).sort(), ['dc-rules-active', 'dc-teach-rules']);
assert.ok(!/^dist\//m.test(readFileSync('.gitignore', 'utf8')), 'Git consumers need committed build output');
const collect = directory => readdirSync(directory).flatMap(name => {
  const path = `${directory}/${name}`; return statSync(path).isDirectory() ? collect(path) : [path];
});
const markdown = [...pkg.files.filter(p => p.endsWith('.md')), ...collect('skills').filter(p => p.endsWith('.md'))];
const publicFiles = new Set(pkg.files.filter(p => p.endsWith('.md')));
let links = 0, fences = 0;
for (const path of markdown) {
  const text = readFileSync(path, 'utf8'); let fence;
  for (const line of text.split('\n')) {
    const m = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line); if (!m) continue;
    if (!fence) { fence = m[1]; fences++; }
    else if (m[1][0] === fence[0] && m[1].length >= fence.length && !m[2].trim()) fence = undefined;
  }
  assert.equal(fence, undefined, `Unclosed code fence: ${path}`);
  for (const m of text.matchAll(/!?\[[^\]\n]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = m[1]; if (/^(?:[a-z]+:|#)/i.test(target)) continue;
    const destination = resolve(dirname(path), decodeURIComponent(target.split('#')[0]));
    assert.ok(destination.startsWith(root + '/'), `Nonportable link: ${path}`);
    assert.ok(existsSync(destination), `Broken link in ${path}: ${target}`);
    const local = relative(root, destination);
    assert.ok(local.startsWith('skills/') || publicFiles.has(local), `Not in package: ${path} -> ${target}`);
    links++;
  }
}
assert.equal(collect('skills/rules-authoring/examples').filter(p => p.endsWith('.dml')).length, 14);
assert.ok(!pkg.files.some(p => /(?:^\.pi|live-results|\.json$|node_modules)/.test(p)), 'Local records are not package files');
const readme = readFileSync('README.md', 'utf8');
assert.match(readme, /Claude Code and Codex integrations are TODO/);
const publishingBlocked = readme.includes('github.com/OWNER/');
console.log(JSON.stringify({ passed: true, version: pkg.version, markdownFiles: markdown.length, localLinks: links, codeFences: fences, cookbookPrograms: 14, gitRuntimePresent: true, publishingBlocked, limitation: 'Manifest/docs audit only; no real-model, human or native enforcement qualification' }, null, 2));
