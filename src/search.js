/** @type {Record<string, string>} */
const LETTERS = { ł: "l", ø: "o", ß: "ss", æ: "ae", œ: "oe" };

/**
 * Lowercase words without accents or punctuation, so "Rémy" and "Gordon's" match "remy" and "gordons".
 * @param {string} text
 */
export function searchKey(text) {
    return text
        .normalize("NFKD")
        .replace(/[\p{M}'’.]/gu, "")
        .toLowerCase()
        .replace(/[łøßæœ]/g, (letter) => LETTERS[letter])
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

/**
 * Finds ingredients whose name, aliases or parent contain every word of the query.
 * Exact names win, so "gin" returns plain Gin before any specific gin.
 * @template {{ name: string, kind: string, parent_name?: string | null, aliases: string[] }} T
 * @param {T[]} ingredients
 * @param {string} query
 * @returns {T[]}
 */
export function searchIngredients(ingredients, query) {
    const key = searchKey(query);
    if (!key) return query.trim() ? [] : ingredients;
    const words = key.split(" ").map((word) => ` ${word}`);
    const matches = [];
    for (const item of ingredients) {
        const name = searchKey(item.name);
        const aliases = item.aliases.map(searchKey);
        const parent = searchKey(item.parent_name ?? "");
        const text = ` ${[name, ...aliases, parent].join(" ")}`;
        if (!words.every((word) => text.includes(word))) continue;
        const rank = name === key ? 0 : aliases.includes(key) ? 1 : ` ${name} `.includes(` ${key} `) ? 2 : parent === key ? 3 : 4;
        matches.push({ item, name, rank, kind: item.kind === "type" ? 0 : 1 });
    }
    return matches.sort((a, b) => a.rank - b.rank || a.kind - b.kind || (a.name < b.name ? -1 : 1)).map((match) => match.item);
}

/**
 * Picks any one ingredient. Filter the list first to narrow the choice.
 * @template T
 * @param {T[]} ingredients
 * @returns {T | undefined} undefined if the list is empty
 */
export function randomIngredient(ingredients) {
    return ingredients[Math.floor(Math.random() * ingredients.length)];
}
