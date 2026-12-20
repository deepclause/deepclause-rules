import { readFileSync } from 'node:fs';
import { runProcess } from '../../../packages/checks/src/index.js';

export interface SandboxDiagnostic {
  status: 'ready' | 'blocked' | 'unavailable' | 'not-applicable';
  reason: string;
  code: 'ok' | 'loopback-denied' | 'namespace-denied' | 'probe-failed' | 'probe-unavailable' | 'not-linux';
  exitCode: number | null;
  probe: { executable: string; args: string[]; timeoutMs: number };
  userNamespaceRestriction: 'enabled' | 'disabled' | 'unknown';
  apparmorMayBeInvolved: boolean;
  rootCauseConfirmed: false;
  nextStep?: string;
  modelRequestStarted: false;
  settingsChanged: false;
}
interface ProbeOptions {
  platform?: NodeJS.Platform;
  runner?: typeof runProcess;
  readRestriction?: () => string;
}

// Explicit diagnostic only: never called from a hook or the engine policy path.
// The command starts the normal sandbox around /usr/bin/true, not repository code.
export async function diagnoseCodexSandbox(root: string, options: ProbeOptions = {}): Promise<SandboxDiagnostic> {
  const platform = options.platform ?? process.platform;
  const probe = { executable: 'codex', args: ['--sandbox', 'workspace-write', 'sandbox', 'linux', '--', '/usr/bin/true'], timeoutMs: 5000 };
  const base = {
    probe, exitCode: null, userNamespaceRestriction: 'unknown' as SandboxDiagnostic['userNamespaceRestriction'],
    apparmorMayBeInvolved: false, rootCauseConfirmed: false as const, modelRequestStarted: false as const, settingsChanged: false as const
  };
  if (platform !== 'linux') return { ...base, status: 'not-applicable', code: 'not-linux', reason: 'This no-op preflight covers the Linux Codex sandbox only' };
  try {
    const raw = (options.readRestriction ?? (() => readFileSync('/proc/sys/kernel/apparmor_restrict_unprivileged_userns', 'utf8')))().trim();
    base.userNamespaceRestriction = raw === '1' ? 'enabled' : raw === '0' ? 'disabled' : 'unknown';
  } catch { /* Missing or unreadable kernel metadata is unknown, not disabled. */ }
  let result;
  try { result = await (options.runner ?? runProcess)(probe.executable, probe.args, root, probe.timeoutMs); }
  catch { return { ...base, status: 'unavailable', code: 'probe-unavailable', reason: 'Could not execute the Codex sandbox no-op probe' }; }
  const outcome = { ...base, exitCode: result.exitCode };
  if (result.unavailable || result.cancelled || result.timedOut || result.truncated || result.exitCode === null) {
    return { ...outcome, status: 'unavailable', code: 'probe-unavailable', reason: 'Sandbox preflight unavailable, cancelled, timed out or incomplete; readiness is not established' };
  }
  if (result.exitCode === 0) return { ...outcome, status: 'ready', code: 'ok', reason: 'The normal Codex Linux sandbox executed /usr/bin/true; this does not certify hook delivery or repository checks' };
  // Report only recognized diagnostic signatures, never arbitrary stdout/config text.
  const loopback = /bwrap: loopback: Failed RTM_NEWADDR: Operation not permitted/.test(result.output);
  const namespace = /bwrap:[^\n]*(?:namespace|unshare)[^\n]*(?:Operation not permitted|Permission denied)/i.test(result.output);
  return {
    ...outcome, status: 'blocked', code: loopback ? 'loopback-denied' : namespace ? 'namespace-denied' : 'probe-failed',
    reason: loopback ? 'bwrap loopback setup denied: Failed RTM_NEWADDR: Operation not permitted' : namespace ? 'bwrap namespace setup denied by the host' : 'The Codex sandbox no-op probe failed; inspect the exact probe in a trusted terminal',
    apparmorMayBeInvolved: (loopback || namespace) && base.userNamespaceRestriction === 'enabled',
    nextStep: 'Review matching kernel audit records and the host application-specific sandbox/AppArmor policy with an administrator. Do not disable the sandbox, enable broad permissions or auto-approve requests to make the probe pass.'
  };
}
