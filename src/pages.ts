import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

/** Writes every page as finished HTML into dist, so it opens at once and works without a server. */
const dist = new URL("../dist/", import.meta.url);
const bundle = new URL("../node_modules/.site-server/server.js", import.meta.url).href;
const { render, setEntries } = (await import(bundle)) as typeof import("../site/server.ts");

const { data } = JSON.parse(readFileSync(new URL("api/v1/ingredients.json", dist), "utf8"));
setEntries(data);

const template = readFileSync(new URL("index.html", dist), "utf8");
const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
function replace(text: string, search: string, value: string) {
    if (!text.includes(search)) throw new Error(`site/index.html no longer contains ${search}`);
    return text.replace(search, () => value);
}

async function write(file: string, path: string, root: string) {
    const { html, title, description } = await render(path, root);
    let page = template.replaceAll(/(src|href)="\.\//g, (_, name) => `${name}="${root}`);
    page = replace(page, 'data-root="./"', `data-root="${root}"`);
    page = replace(page, "<title>Bar Ingredient Catalogue</title>", `<title>${escape(title)}</title>`);
    page = replace(page, 'name="description" content=""', `name="description" content="${escape(description)}"`);
    page = replace(page, '<div id="app"></div>', `<div id="app">${html}</div>`);
    mkdirSync(new URL("./", new URL(file, dist)), { recursive: true });
    writeFileSync(new URL(file, dist), page);
}

await write("index.html", "", "./");
await write("catalogue/index.html", "catalogue/", "../");
await write("docs/index.html", "docs/", "../");
for (const { id } of data) await write(`ingredients/${id}/index.html`, `ingredients/${id}/`, "../../");
// shortcut: GitHub shows this page for any wrong address, so it needs an absolute path. Change it when the site gets its own domain.
await write("404.html", "404", `/${(process.env.GITHUB_REPOSITORY ?? "lunisstv/bar-ingredient-catalog").split("/")[1]}/`);
console.log(`Wrote ${data.length + 4} pages`);
