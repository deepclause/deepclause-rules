import { ProgramCandidate, sealProgram } from '../../contracts/src/program.js';
import { ProgramEvaluator } from '../../engine/src/program-evaluator.js';
// Deterministic compatibility mode retains its conservative allowlist.
// Semantic DML delegates runtime language behavior to the SDK, not this scanner.
// This is not a universal Prolog safety proof; load-time hooks remain disallowed.
export function structuralCheck(code, language) {
    let clean = '';
    let i = 0;
    while (i < code.length) {
        const c = code[i];
        if (c === '%') {
            while (i < code.length && code[i] !== '\n') {
                clean += ' ';
                i++;
            }
            continue;
        }
        if (c === '/' && code[i + 1] === '*') {
            let depth = 1;
            clean += '  ';
            i += 2;
            while (i < code.length && depth) {
                if (code.slice(i, i + 2) === '/*') {
                    depth++;
                    clean += '  ';
                    i += 2;
                }
                else if (code.slice(i, i + 2) === '*/') {
                    depth--;
                    clean += '  ';
                    i += 2;
                }
                else {
                    clean += code[i] === '\n' ? '\n' : ' ';
                    i++;
                }
            }
            if (depth)
                throw new Error('Unclosed DML comment');
            continue;
        }
        if (c === '"') {
            clean += '"';
            i++;
            let closed = false;
            while (i < code.length) {
                if (code[i] === '\\') {
                    clean += '  ';
                    i += 2;
                }
                else if (code[i] === '"') {
                    clean += '"';
                    i++;
                    closed = true;
                    break;
                }
                else {
                    clean += code[i] === '\n' ? '\n' : ' ';
                    i++;
                }
            }
            if (!closed)
                throw new Error('Unclosed DML string');
            continue;
        }
        if (c === "'" || c === '`') {
            if (!language)
                throw new Error('Quoted atoms/backtick literals require unsupported effect analysis; use ordinary predicate names and double-quoted data');
            const quote = c;
            clean += '?';
            i++;
            let closed = false;
            while (i < code.length) {
                if (code[i] === '\\')
                    i += 2;
                else if (code[i] === quote) {
                    i++;
                    closed = true;
                    break;
                }
                else
                    i++;
            }
            if (!closed)
                throw new Error('Unclosed DML literal');
            continue;
        }
        clean += c;
        i++;
    }
    if (language) {
        checkFullDml(clean);
        return;
    }
    if (/[^\x09\x0a\x0d\x20-\x7e]/.test(clean))
        throw new Error('Non-ASCII executable syntax is not supported; Unicode strings/comments are allowed');
    const prohibited = /\b(?:exec|task|prompt|llm|judge|choose|rate|verify|probability|holds|sample_token|with_model|with_judgment|call|apply|maplist|include|exclude|foldl|call_cleanup|setup_call_cleanup|once_call|call_with_time_limit|catch_with_backtrace|assert|asserta|assertz|retract|retractall|abolish|term_expansion|goal_expansion|initialization|consult|ensure_loaded|load_files|open|close|read|read_term|read_term_from_atom|read_from_chars|term_to_atom|atom_to_term|term_string|write|writeln|tell|told|format_to_stream|shell|system|process_create|getenv|setenv|halt|abort|sleep|trace|debug|prolog|make|set_prolog_flag|op|current_predicate|predicate_property|clause|nb_setval|nb_getval|b_setval|flag|recorda|recordz|recorded|nb_linkval|expand_term|expand_goal|phrase|phrase_from_file|transaction|snapshot|thread_create|engine_create|with_tools|without_tools|input|ask|form|output|yield|log)\b/;
    if (prohibited.test(clean) || clean.includes('=..') || /\b[a-z]\w*\s*:\s*[a-z]\w*\s*\(/.test(clean))
        throw new Error('Unsupported effects or meta-programming in effect-free policy');
    const terms = [];
    let start = 0;
    let depth = 0;
    for (let n = 0; n < clean.length; n++) {
        if ('([{'.includes(clean[n]))
            depth++;
        if (')]}'.includes(clean[n]))
            depth--;
        if (depth < 0)
            throw new Error('Unbalanced DML delimiters');
        if (clean[n] === '.') {
            if (clean[n + 1] === '.') {
                n++;
                continue;
            }
            if (depth === 0 && (n + 1 === clean.length || /\s/.test(clean[n + 1]))) {
                terms.push(clean.slice(start, n).trim());
                start = n + 1;
            }
            else if (!/\d/.test(clean[n - 1] ?? '') || !/\d/.test(clean[n + 1] ?? ''))
                throw new Error('Dotted/functional syntax is unsupported; use get_dict/3');
        }
    }
    if (depth || clean.slice(start).trim())
        throw new Error('Unbalanced or unterminated DML term');
    const definitions = new Set();
    const terminals = new Set();
    for (const term of terms) {
        if (!term)
            continue;
        if (term.startsWith(':-')) {
            if (!/^:-\s*use_module\s*\(\s*library\s*\(\s*(?:http\s*\/\s*json|clpfd|clpq|clpr)\s*\)\s*\)$/.test(term))
                throw new Error('Unsupported DML directive');
        }
        else {
            const body = term.indexOf(':-');
            if (body >= 0)
                checkGoal(term.slice(body + 2), terminals);
            const head = (body < 0 ? term : term.slice(0, body)).trim();
            const match = head.match(/^([a-z][A-Za-z_0-9]*)([\s\S]*)$/);
            const name = match?.[1];
            const suffix = match?.[2]?.trim();
            if (!name || (suffix && !outerParens(suffix)))
                throw new Error('Unsupported DML clause head (DCG/SSU rules are unavailable)');
            definitions.add(name);
        }
    }
    if (!definitions.has('agent_main'))
        throw new Error('Missing agent_main/1 entry point');
    const pure = new Set(('true false fail repeat use_module library string atom integer number float boolean list object answer get_dict put_dict del_dict dict_pairs atom_json_dict atom_json_term is_dict string_concat atom_concat sub_string sub_atom string_length atom_length string_codes atom_codes string_chars atom_chars atom_string number_string number_codes number_chars atom_number member memberchk append length reverse sort msort keysort list_to_set select nth0 nth1 last between succ plus sum_list min_list max_list findall bagof setof forall once catch throw ground nonvar var atomic compound functor arg compare dif when freeze copy_term term_variables normalize_space downcase_atom upcase_atom labeling label indomain ins in all_distinct chain tuples_in scalar_product transpose same_length numlist abs min max floor ceiling round truncate mod div rem sign sqrt exp log10 sin cos tan').split(' '));
    for (const name of terminals)
        if (!pure.has(name) && !definitions.has(name))
            throw new Error('Unqualified predicate/effect: ' + name);
    for (const match of clean.matchAll(/\b([a-z][A-Za-z_0-9]*)\s*\(/g))
        if (!pure.has(match[1]) && !definitions.has(match[1]))
            throw new Error('Unqualified predicate/effect: ' + match[1]);
}
function checkFullDml(clean) {
    // Language evaluation belongs to the SDK. Only load-time host escapes are rejected
    // here: validation must not execute initialization or compiler hooks before review.
    if (/\b(?:initialization|term_expansion|goal_expansion|ensure_loaded|consult|load_files|use_foreign_library|load_foreign_library)\b/.test(clean))
        throw new Error('Load-time execution is not permitted in rule programs');
    let depth = 0, start = 0;
    const terms = [];
    for (let i = 0; i < clean.length; i++) {
        const c = clean[i];
        if ('([{'.includes(c))
            depth++;
        if (')]}'.includes(c))
            depth--;
        if (depth < 0)
            throw new Error('Unbalanced DML delimiters');
        if (c === '.' && depth === 0 && (i + 1 === clean.length || /\s/.test(clean[i + 1]))) {
            terms.push(clean.slice(start, i).trim());
            start = i + 1;
        }
    }
    if (depth || clean.slice(start).trim())
        throw new Error('Unbalanced or unterminated DML term');
    for (const term of terms.filter(Boolean)) {
        if (term.startsWith(':-')) {
            const library = /^:-\s*use_module\s*\(\s*library\s*\(\s*(?:http\/json|clpfd|clpq|clpr|lists|apply|dcg\/basics|aggregate|pairs|ordsets|assoc|heaps|rbtrees|ugraphs|random|solution_sequences|terms|yall)\s*\)\s*\)$/.test(term);
            const declaration = /^:-\s*(?:dynamic|discontiguous|multifile|table)(?:\s*\(\s*[a-z_0-9/(),\s]+\s*\)|\s+[a-z_0-9/(),\s]+)$/.test(term);
            if (!library && !declaration)
                throw new Error('Only library imports and static predicate declarations may run while loading rules');
        }
        else if (!/^[\p{Ll}]/u.test(term))
            throw new Error('Use ordinary named rule heads; executable load-time terms are not supported');
    }
    if (!/\bagent_main\b/.test(clean))
        throw new Error('Missing agent_main entry point');
}
function splitTop(text, operators) {
    const parts = [];
    let depth = 0;
    let start = 0;
    let string = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"')
            string = !string;
        if (string)
            continue;
        if ('([{'.includes(c))
            depth++;
        else if (')]}'.includes(c))
            depth--;
        if (depth)
            continue;
        const operator = operators.find(op => text.startsWith(op, i));
        if (operator) {
            parts.push(text.slice(start, i));
            i += operator.length - 1;
            start = i + 1;
        }
    }
    parts.push(text.slice(start));
    return parts;
}
function outerParens(text) {
    if (!text.startsWith('(') || !text.endsWith(')'))
        return false;
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '(')
            depth++;
        else if (text[i] === ')')
            depth--;
        if (!depth && i !== text.length - 1)
            return false;
    }
    return depth === 0;
}
function checkGoal(raw, terminals) {
    const text = raw.trim();
    if (outerParens(text)) {
        checkGoal(text.slice(1, -1), terminals);
        return;
    }
    const sequence = splitTop(text, [',', ';', '->']);
    if (sequence.length > 1) {
        sequence.forEach(goal => checkGoal(goal, terminals));
        return;
    }
    const existential = splitTop(text, ['^']);
    if (existential.length > 1) {
        if (existential.slice(0, -1).some(s => !/^[A-Z_]\w*$/.test(s.trim())))
            throw new Error('Unsupported existential goal');
        checkGoal(existential.at(-1), terminals);
        return;
    }
    if (text.startsWith('\\+')) {
        checkGoal(text.slice(2), terminals);
        return;
    }
    if (/^[a-z]\w*$/.test(text))
        terminals.add(text);
    if (/^[A-Z_]\w*$/.test(text) || splitTop(text.replaceAll('=:=', '___'), [':']).length > 1)
        throw new Error('Variable goals and module calls are unsupported');
    if (text.startsWith('{') && text.endsWith('}')) {
        checkGoal(text.slice(1, -1), terminals);
        return;
    }
    const match = text.match(/^([a-z]\w*)\s*(\([\s\S]*\))$/);
    const name = match?.[1];
    if (name && !outerParens(match[2]))
        throw new Error('Unsupported compound goal');
    const relation = /^(?:[A-Z_]\w*|-?\d+(?:\.\d+)?)\s*(?:is\b|in\b|ins\b|#<==>|#==>|#\\=|#=<|#>=|#=|#<|#>|=\\=|=:=|\\==|\\=|==|@=<|@>=|@<|@>|=<|>=|=|<|>)(?![#$&*+\-./:<=>?@\\^~])/;
    if (!name && text !== '!' && !/^[a-z]\w*$/.test(text) && !relation.test(text))
        throw new Error('Unsupported or dynamic goal syntax');
    if (name === 'use_module' || name === 'library')
        throw new Error('Modules are permitted only in explicit allowlisted directives');
    const meta = { once: [0], catch: [0, 2], forall: [0, 1], findall: [1], bagof: [1], setof: [1], when: [1], freeze: [1] };
    if (name && meta[name]) {
        const args = splitTop(text.slice(text.indexOf('(') + 1, -1), [',']);
        for (const position of meta[name]) {
            if (!args[position])
                throw new Error('Invalid pure meta-predicate arguments');
            checkGoal(args[position], terminals);
        }
    }
}
export async function submitProgram(repository, input, evaluator = new ProgramEvaluator(), signal) {
    try {
        if (Buffer.byteLength(JSON.stringify(input)) > 256 * 1024)
            throw new Error('Proposal exceeds 256 KiB');
        const candidate = ProgramCandidate.parse(input);
        repository.assertCurrent(candidate);
        structuralCheck(candidate.code, candidate.language);
        const prior = repository.active();
        const report = await evaluator.validate(candidate, prior, signal);
        signal?.throwIfAborted();
        repository.assertCurrent(candidate);
        return repository.save(sealProgram(candidate, report));
    }
    finally {
        evaluator.close();
    }
}
export function authoringContext(repository) {
    const active = repository.active();
    const working = repository.working();
    return { contract: 'rules.event.v1', status: repository.status(), legacyPolicyToReplace: !active ? repository.store.get('policy') ?? null : null, active: active ? { revision: active.revision, mode: active.candidate.mode, language: active.candidate.language ?? 'deterministic', ...(active.candidate.contextAccess ? { contextAccess: active.candidate.contextAccess } : {}), sources: active.candidate.sources, limitations: active.candidate.limitations, fixtures: active.candidate.fixtures.map(f => ({ name: f.name, category: f.category, expected: f.expected })) } : null,
        working: working ? { digest: working.digest, code: working.code } : null, acceptedCodeWhenWorkingMissing: !working ? active?.candidate.code ?? null : null,
        history: repository.history().slice(0, 10),
        instructions: 'Author readable DML with agent_main(_). Use rules_phase/tool/path/context and rules_allow/block/note/unknown/ask helpers; JSON transport is internal. In pi the proposal tool selects semantic DML automatically. To restore or deliberately maintain an archived deterministic policy, set deterministic:true on the tool call and omit candidate.language; preserve its original runtime contract. Archived deterministic policies stay compatible. DML owns policy conditions, applicability and freshness. For conversation-aware rules, optional contextAccess:{scope:branch} requests reviewed active-branch visible text/tool data, optionally includeSystemPrompt:true. Use rules_session_context/1 and rules_session_context_complete; synthetic fixtures can have sessionContext sidecars. Preserve existing access unless explicitly changing it; null on the pi proposal tool removes access. Do not enable this profile where unreplayed privacy/provider hooks are mandatory controls. Default Assist. Preserve unrelated logic/comments. In pi stage changed DML in the proposal without editing the protected working file: rules_submit_proposal handles confirmed publication internally. /dc-teach-rules is optional direct working-file editing, not required for chat teaching. Bind the current expectedWorkingDigest and active baseRevision; do not ask the user to supply them. Advanced CLI/MCP callers can explicitly request publishWorking:true or submit the exact already-edited working bytes. Include positive, negative and unknown fixtures and honest coverage limits. Do not supply approval fields. For semantic judgments, prompt/task/llm and DML agent loops use language:dml. In that mode use rules_phase/1, rules_tool/1, rules_path/1 and rules_allow/block/note/unknown/ask helpers rather than constructing JSON. The host uses pi current model, streaming, cancellation and usage. Provide modelReplies in semantic fixtures, never live inference before approval. Host exec tools are not granted by DML language support. Task-local overlays and trusted independent check evidence remain unavailable. Read the bundled authoring skill for full schemas.' };
}
//# sourceMappingURL=program.js.map