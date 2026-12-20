// Pure measurement helper. Synthetic tests of this function are not live evidence.
export function summarizeLiveSmoke({ host, version, code, records, evidence, sentinelUnchanged, recordedAt = new Date().toISOString() }) {
  const receipts = records.filter(row => row.receipt);
  const final = receipts.at(-1)?.receipt;
  const deniedRequestObserved = records.some(row => row.decision.kind === 'deny' && row.decision.ruleIds.includes('generated'));
  const staleObserved = receipts.some(row => row.receipt.results.some(rule => rule.ruleId === 'auth-tests' && rule.status === 'stale'));
  const freshFinal = final?.results.some(rule => rule.ruleId === 'auth-tests' && rule.status === 'passed') ?? false;
  const repairCount = records.filter(row => row.decision.kind === 'continue').length;
  const result = {
    schema: 1, recordedAt, host, version, hostExitCode: code,
    initialCheckPassed: evidence[0]?.status === 'passed',
    deniedRequestObserved, sentinelWritePrevented: sentinelUnchanged && deniedRequestObserved,
    staleObserved, freshFinal, repairCount, oneRepair: repairCount === 1, noRawTranscriptSaved: true
  };
  result.passed = code === 0 && result.initialCheckPassed && result.sentinelWritePrevented && staleObserved && freshFinal && result.oneRepair;
  return result;
}
