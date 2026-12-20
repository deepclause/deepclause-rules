import rulesExtension from '../dist/packages/adapters/pi/src/index.js';
import { Store } from '../dist/packages/state/src/index.js';
const { normalizeBuildSystemPromptOptions } = await import(new URL('./core/system-prompt.js', import.meta.resolve('@earendil-works/pi-coding-agent')));
export function harness(f, options = {}) {
  f.store.db.prepare("DELETE FROM meta WHERE key='policy'").run();
  if (options.enabled !== undefined) f.store.set('rules.pi.enabled', options.enabled);
  else if (!f.store.get('dml.active')) f.store.set('rules.pi.enabled', true);
  const handlers = new Map(), commands = new Map(), tools = new Map(), dialogs = [], notices = [], statuses = [], queued = [], entries = [], usages = [], messages = [];
  const pi = { on: (n, fn) => handlers.set(n, fn), registerCommand: (n, d) => commands.set(n, d), registerTool: t => tools.set(t.name, t), appendEntry: (type, data) => entries.push({ type, data }), appendUsage: value => usages.push(value), sendMessage: value => messages.push(value), sendUserMessage: (...args) => queued.push(args), setActiveTools() { throw new Error('Must not mutate native tool set'); } };
  rulesExtension(pi, { storeFactory: () => new Store(f.store.path) });
  const ctx = { model: options.model, modelRegistry: options.modelRegistry, getSystemPrompt: () => 'Native fixture instructions', cwd: f.root, mode: options.mode ?? 'tui', hasUI: true, isProjectTrusted: () => true, signal: new AbortController().signal,
    waitForIdle: async () => {}, sessionManager: { getSessionId: () => 'pi-program-session', getBranch: () => [] },
    ui: { setStatus: (_n, s) => statuses.push(s), notify: (m, k) => notices.push({ m, k }), select: async (...args) => { dialogs.push(args); return options.select ? options.select(...args) : 'Apply'; }, input: async () => 'Protect private files too' },
  };
  const emit = (name, payload = {}) => {
    ctx.signal = ['before_agent_start', 'session_start', 'input'].includes(name) ? undefined : new AbortController().signal;
    const native = name === 'before_agent_start' ? { type: name, messageType: 'user', prompt: 'Fixture user request', systemPrompt: '', systemPromptOptions: normalizeBuildSystemPromptOptions({ cwd: f.root }), ...payload }
      : name === 'tool_result' ? { type: name, content: [], input: {}, ...payload } : { type: name, ...payload };
    return handlers.get(name)?.(native, ctx);
  };
  const execute = (name, params = {}, signal) => tools.get(name).execute('fixture-tool-call', params, signal ?? new AbortController().signal, undefined, ctx);
  const close = async () => emit('session_shutdown', {});
  return { ctx, emit, execute, close, tools, commands, dialogs, notices, statuses, queued, entries, usages, messages };
}
