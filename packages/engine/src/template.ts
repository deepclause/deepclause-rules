// Packaged deterministic policy only. Repository text is never executable DML.
export const TEMPLATE = String.raw`
% rule(Index, Family, Mode, Applicable, EvidenceState).
% Family: guidance=0, check=1, package-manager=2, protected=3, dependency=4.
% Mode: observe=0, assist=1, guard=2.
% State: passed=0,pending=1,failed=2,stale=3,unknown=4,violation=5,
%        approved=6,guidance=7,skipped=8.
requirement(I) :- rule(I, 1, _, 1, _).
satisfied(I) :- requirement(I), rule(I, 1, _, 1, 0).
result(I, Out, K) :- rule(I, F, M, A, S),
    ( A =:= 0 -> Out = 8, K = 0
    ; F =:= 0 -> Out = 7, (M =:= 0 -> K = 0 ; K = 1)
    ; Out = S,
      ( S =:= 0 -> K = 0
      ; S =:= 6 -> K = 0
      ; M =:= 0 -> K = 0
      ; F =:= 4, S =:= 1, M =:= 2 -> K = 3
      ; S =:= 5, M =:= 2 -> K = 2
      ; F =:= 1 -> K = 4
      ; K = 1 ) ).
agent_main :-
    findall([I,S,K], result(I,S,K), Rows),
    format(string(Json), "~w", [Rows]),
    answer(Json).
`;
export const statusNames = ['passed', 'pending', 'failed', 'stale', 'unknown', 'violation', 'approved', 'guidance', 'skipped'] as const;
export type FactRow = [number, number, number, number, number];
export type ResultRow = [number, number, number];
export function encodeFacts(rows: FactRow[]): string {
  if (rows.length > 500) throw new Error('Too many policy facts');
  return rows.map((row, index) => {
    if (row.length !== 5 || !row.every(Number.isSafeInteger) || row[0] !== index || row[1]! < 0 || row[1]! > 4 || row[2]! < 0 || row[2]! > 2 || row[3]! < 0 || row[3]! > 1 || row[4]! < 0 || row[4]! > 8) throw new Error('Invalid ground fact row');
    return `rule(${row.join(',')}).`;
  }).join('\n');
}
export function decodeAnswer(answer: string, count: number): ResultRow[] {
  const rows: unknown = JSON.parse(answer);
  if (!Array.isArray(rows) || rows.length !== count) throw new Error('DML answer missing requirements');
  rows.forEach((row, index) => {
    if (!Array.isArray(row) || row.length !== 3 || row[0] !== index || !row.every(Number.isSafeInteger) || row[1] < 0 || row[1] > 8 || row[2] < 0 || row[2] > 4) throw new Error('Invalid DML answer');
  });
  return rows as ResultRow[];
}
