export function policyDeclarations(code) {
    const terms = [];
    let term = '', depth = 0, block = 0, quote = '', line = false;
    for (let i = 0; i < code.length; i++) {
        const c = code[i], next = code[i + 1];
        if (line) {
            if (c === '\n') {
                line = false;
                term += '\n';
            }
            continue;
        }
        if (block) {
            if (c === '/' && next === '*') {
                block++;
                i++;
            }
            else if (c === '*' && next === '/') {
                block--;
                i++;
            }
            continue;
        }
        if (quote) {
            term += c;
            if (c === '\\') {
                term += code[++i] ?? '';
            }
            else if (c === quote) {
                if (next === quote) {
                    term += next;
                    i++;
                }
                else
                    quote = '';
            }
            continue;
        }
        if (c === '%') {
            line = true;
            term += ' ';
            continue;
        }
        if (c === '/' && next === '*') {
            block = 1;
            term += ' ';
            i++;
            continue;
        }
        if ('"\'`'.includes(c)) {
            quote = c;
            term += c;
            continue;
        }
        if ('([{'.includes(c))
            depth++;
        else if (')]}'.includes(c))
            depth--;
        term += c;
        if (c === '.' && depth === 0 && (!next || /\s|%/.test(next))) {
            terms.push(term.trim());
            term = '';
        }
    }
    if (quote || block || depth || term.trim())
        throw new Error('Unterminated DML declaration or term');
    const result = { instructions: [], recipes: [] };
    const literal = '"(?:[^"\\\\]|\\\\.)*"';
    for (const text of terms) {
        const kind = text.match(/^(rules_instruction|rules_recipe)\s*\(/)?.[1];
        if (!kind)
            continue;
        const match = text.match(new RegExp('^' + kind + '\\s*\\(\\s*(' + literal + ')' + (kind === 'rules_recipe' ? '\\s*,\\s*(' + literal + ')' : '') + '\\s*\\)\\s*\\.$', 's'));
        if (!match)
            throw new Error(kind + ' must be a literal fact using double-quoted JSON-compatible strings; use runtime goals for computed conditions');
        const values = match.slice(1).map(value => {
            let s;
            try {
                s = JSON.parse(value);
            }
            catch {
                throw new Error('Use ordinary escaped strings in ' + kind);
            }
            if (typeof s !== 'string' || !s.trim() || s.length > 1600 || /[\x00-\x08\x0b-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(s))
                throw new Error('Unsafe or oversized ' + kind + ' text');
            return s;
        });
        if (kind === 'rules_instruction')
            result.instructions.push(values[0]);
        else {
            if (!/^[a-z0-9][a-z0-9._-]{0,79}$/.test(values[0]))
                throw new Error('Recipe names must be short lowercase slugs');
            result.recipes.push({ name: values[0], content: values[1] });
        }
    }
    if (result.instructions.length > 16 || result.recipes.length > 16 || result.instructions.join('\n').length > 8000 || new Set(result.recipes.map(r => r.name)).size !== result.recipes.length)
        throw new Error('Too many instructions/recipes, oversized guidance, or duplicate recipe names');
    return result;
}
//# sourceMappingURL=declarations.js.map