#!/usr/bin/env node
// Resolve relative to this installation, never npx or download on a hook call.
try {
  const { main } = await import('../dist/apps/cli/src/index.js');
  process.exitCode = await main();
} catch (error) {
  // A hook startup failure still emits native-compatible JSON, never a stack trace on stdout.
  if (process.argv[2] === 'hook') {
    console.error('[DeepClause] Hook unavailable:', String(error instanceof Error ? error.message : error).slice(0, 2000));
    let eventName = '';
    try {
      let input = ''; for await (const chunk of process.stdin) { input += chunk; if (input.length > 1048576) break; }
      eventName = JSON.parse(input).hook_event_name;
    } catch {}
    const reason = '[DeepClause] Hook startup failed; inspect dc-rules doctor. Host fail-open behavior may still apply.';
    // Without a loadable trusted policy we cannot identify a covered Guard boundary.
    console.log(JSON.stringify({ systemMessage: reason }));
    // Exit 2 at Stop can create a continuation. Startup failure must never restart it.
    process.exitCode = 0;
  } else {
    console.error('[DeepClause]', error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  }
}
