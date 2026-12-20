import { existsSync, readFileSync, copyFileSync, mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { atomicJson, inside, readJson, digest, uid, type Host } from '../../../packages/contracts/src/index.js';
import { Store } from '../../../packages/state/src/index.js';
import { runProcess } from '../../../packages/checks/src/index.js';
import { fixtureVersions } from '../../../packages/adapters/native.js';
export interface Installation { host: Host; path: string; command?: string; loader?: string; owned: boolean; ownedEvents?: string[]; version: string }
export interface InstallPlan { host: Host; version: string; available: boolean; supported: boolean; path: string; preview: unknown; command?: string; loader?: string }
export const hookEvents = { codex: ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Stop', 'Interrupt', 'SessionEnd'], claude: ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'Stop', 'Interrupt', 'StopFailure', 'SessionEnd'] } as const;
const quote = (s: string): string => "'" + s.replaceAll("'", "'\\''") + "'";
export async function probeHost(host: Host): Promise<{ available: boolean; version: string; supported: boolean }> {
  const result = await runProcess(host, ['--version'], process.cwd(), 5000);
  const version = result.output.match(/\b(\d+\.\d+\.\d+)\b/)?.[1] ?? 'unknown';
  return { available: !result.unavailable && result.exitCode === 0, version, supported: version === fixtureVersions[host] };
}
export function hookConfig(current: unknown, host: 'codex' | 'claude', command: string, remove = false, ownedEvents?: string[]): { config: Record<string, unknown>; changed: boolean } {
  if (!current || typeof current !== 'object' || Array.isArray(current)) throw new Error('Host settings must be an object');
  const config = structuredClone(current) as Record<string, unknown>;
  if (config.hooks !== undefined && (!config.hooks || typeof config.hooks !== 'object' || Array.isArray(config.hooks))) throw new Error('Invalid native hooks configuration');
  const hooks = (config.hooks ?? {}) as Record<string, unknown>;
  const before = JSON.stringify(config);
  for (const event of hookEvents[host]) {
    if (remove && ownedEvents && !ownedEvents.includes(event)) continue;
    const entries = hooks[event] ?? [];
    if (!Array.isArray(entries)) throw new Error(`Invalid hooks for ${event}`);
    if (remove) {
      hooks[event] = entries.flatMap(entry => {
        if (!entry || typeof entry !== 'object' || !Array.isArray(entry.hooks)) return [entry];
        const remaining = entry.hooks.filter((h: unknown) => !(h && typeof h === 'object' && (h as Record<string, unknown>).type === 'command' && (h as Record<string, unknown>).command === command));
        return remaining.length ? [{ ...entry, hooks: remaining }] : [];
      });
      if (!(hooks[event] as unknown[]).length) delete hooks[event];
    } else {
      const found = entries.some(entry => entry && Array.isArray(entry.hooks) && entry.hooks.some((h: Record<string, unknown>) => h?.command === command));
      if (!found) entries.push({ ...(event.includes('ToolUse') ? { matcher: '.*' } : {}), hooks: [{ type: 'command', command, timeout: event === 'Interrupt' || event === 'SessionEnd' ? 3 : 45 }] });
      hooks[event] = entries;
    }
  }
  if (Object.keys(hooks).length) config.hooks = hooks; else delete config.hooks;
  return { config, changed: before !== JSON.stringify(config) };
}
export async function planInstall(root: string, hosts: Host[]): Promise<InstallPlan[]> {
  const bin = fileURLToPath(new URL('../../../../bin/dc-rules.mjs', import.meta.url));
  const extension = fileURLToPath(new URL('../../../packages/adapters/pi/src/index.js', import.meta.url));
  return Promise.all(hosts.map(async host => {
    const probe = await probeHost(host);
    const path = inside(root, host === 'codex' ? '.codex/hooks.json' : host === 'claude' ? '.claude/settings.local.json' : '.pi/extensions/dc-rules.js');
    if (host === 'pi') {
      const loader = `// Owned by @deepclause/rules v1; no dc_* tools or commands.\nexport { default } from ${JSON.stringify(pathToFileURL(extension).href)};\n`;
      if (existsSync(path) && readFileSync(path, 'utf8') !== loader) throw new Error('Refusing to overwrite an existing pi extension: ' + path);
      return { host, ...probe, path, loader, preview: loader };
    }
    const command = [process.execPath, bin, 'hook', '--host=' + host, '--host-version=' + probe.version, '--root=' + root, '--integration=deepclause-rules-v1'].map(quote).join(' ');
    const current = existsSync(path) ? readJson(path) : {};
    return { host, ...probe, path, command, preview: hookConfig(current, host, command).config };
  }));
}
function backup(path: string, store: Store): void {
  if (!existsSync(path)) return;
  const directory = join(dirname(store.path), 'backups'); mkdirSync(directory, { recursive: true, mode: 0o700 });
  copyFileSync(path, join(directory, `${Date.now()}-${uid()}-${digest(path).slice(0, 12)}.json`));
}
export function applyInstall(root: string, plans: InstallPlan[], store: Store): string[] {
  const installed = store.get<Installation[]>('installations') ?? []; const messages: string[] = [];
  for (const plan of plans) {
    inside(root, plan.path);
    if (!plan.available || !plan.supported) { messages.push(`Skipped ${plan.host}: ${plan.available ? 'untested version ' + plan.version : 'not installed'}`); continue; }
    const previous = installed.find(i => i.path === plan.path && i.command === plan.command);
    let owned = previous?.owned ?? false;
    let ownedEvents = previous?.ownedEvents ?? [];
    if (plan.host === 'pi') {
      if (!existsSync(plan.path)) { mkdirSync(dirname(plan.path), { recursive: true }); writeFileSync(plan.path, plan.loader!, { flag: 'wx', mode: 0o600 }); owned = true; }
      else if (readFileSync(plan.path, 'utf8') !== plan.loader) throw new Error('Extension changed after preview');
    } else {
      const current = existsSync(plan.path) ? readJson(plan.path) : {};
      const hooks = (current as { hooks?: Record<string, { hooks?: { command?: string }[] }[]> }).hooks ?? {};
      ownedEvents = [...new Set([...ownedEvents, ...hookEvents[plan.host].filter(event => !(hooks[event] ?? []).some(entry => entry.hooks?.some(hook => hook.command === plan.command)))])];
      const next = hookConfig(current, plan.host, plan.command!);
      if (next.changed) { backup(plan.path, store); atomicJson(plan.path, next.config); owned = true; }
    }
    const record: Installation = { host: plan.host, path: plan.path, ...(plan.command ? { command: plan.command } : {}), ...(plan.loader ? { loader: plan.loader } : {}), owned, ...(plan.host !== 'pi' ? { ownedEvents } : {}), version: plan.version };
    const i = installed.findIndex(x => x.path === plan.path && x.command === plan.command); if (i < 0) installed.push(record); else installed[i] = record;
    store.set('installations', installed);
    messages.push(`${plan.host}: configuration installed, delivery unverified. Restart/reload host and approve native project trust.`);
  }
  return messages;
}
export function uninstall(root: string, store: Store): string[] {
  const installed = store.get<Installation[]>('installations') ?? []; const remaining: Installation[] = []; const messages: string[] = [];
  for (const item of installed) {
    try {
      inside(root, item.path);
      if (!item.owned || !existsSync(item.path)) continue;
      if (item.host === 'pi') {
        if (readFileSync(item.path, 'utf8') === item.loader) { backup(item.path, store); unlinkSync(item.path); }
        else { remaining.push(item); messages.push(`Preserved modified extension ${item.path}`); continue; }
      } else { const next = hookConfig(readJson(item.path), item.host, item.command!, true, item.ownedEvents ?? []); if (next.changed) { backup(item.path, store); atomicJson(item.path, next.config); } }
      messages.push(`Removed owned ${item.host} entries only`);
    } catch (error) { remaining.push(item); messages.push(`Preserved ${item.path}: ${String(error)}`); }
  }
  store.set('installations', remaining); return messages;
}
