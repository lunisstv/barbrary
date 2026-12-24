import { api, buildFields, debounce, el, loadTypes, readFields, showErrors } from "./shared.js";

const $ = (id) => document.getElementById(id);
const query = $("q");
let latest = 0;

document.querySelectorAll(".origin").forEach((node) => (node.textContent = location.origin));

// Search
function row(item, index) {
    const swatch = el("span", { className: "swatch" });
    if (item.color) swatch.style.background = item.color;
    const json = el("pre", { id: `json-${index}`, hidden: true, tabIndex: 0 });
    json.setAttribute("aria-label", `JSON for ${item.name}`);
    const toggle = el("button", { type: "button", textContent: "Show JSON" });
    toggle.setAttribute("aria-label", `Show JSON for ${item.name}`);
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", json.id);
    toggle.addEventListener("click", () => {
        json.hidden = !json.hidden;
        json.textContent ||= JSON.stringify(item, null, 2);
        const verb = json.hidden ? "Show" : "Hide";
        toggle.textContent = `${verb} JSON`;
        toggle.setAttribute("aria-label", `${verb} JSON for ${item.name}`);
        toggle.setAttribute("aria-expanded", String(!json.hidden));
    });
    const about = item.parent_name ?? (item.kind === "type" ? "Type" : "Product");
    const abv = el("span", { className: "mono", textContent: item.abv === null ? "" : `${item.abv}%` });
    return el("li", {}, el("div", { className: "row" }, swatch, el("span", {}, item.name, el("small", { textContent: about })), abv, toggle), json);
}

async function search() {
    const run = ++latest;
    try {
        const { data, total } = await api(`/ingredients?q=${encodeURIComponent(query.value.trim())}&limit=5`);
        if (run !== latest) return;
        $("results").replaceChildren(...data.map(row));
        $("count").textContent = total === 0 ? "Nothing found. You can request it below." : total > data.length ? `${total} found, showing the first ${data.length}` : `${total} found`;
    } catch (error) {
        if (run === latest) $("count").textContent = `Search failed. ${error.message}`;
    }
}
query.value = new URLSearchParams(location.search).get("q") ?? query.value;
query.addEventListener("input", debounce(search));
search();

// Tabs, following the WAI-ARIA tabs pattern
const tabs = [...document.querySelectorAll("[role=tab]")];
function selectTab(selected) {
    for (const tab of tabs) {
        tab.setAttribute("aria-selected", String(tab === selected));
        tab.tabIndex = tab === selected ? 0 : -1;
        $(tab.getAttribute("aria-controls")).hidden = tab !== selected;
    }
}
tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (event) => {
        const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: -1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        const next = tabs.at(target % tabs.length);
        selectTab(next);
        next.focus();
    });
});

// Request form
const form = $("request-form");
const status = form.querySelector(".status");
buildFields(form.querySelector(".fields"), "request", [{ name: "comment", label: "Note to the admin", long: true }]);
loadTypes(form.elements.parent_id).catch(() => {});

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.elements.website.value) return;
    const button = form.querySelector("button");
    button.disabled = true;
    status.textContent = "";
    showErrors(form);
    try {
        const ingredient = readFields(form);
        await api("/requests", "POST", { ...ingredient, comment: form.elements.comment.value.trim() || null });
        form.reset();
        status.textContent = `Request for ${ingredient.name} sent. It appears once an admin approves it.`;
    } catch (error) {
        status.textContent = error.message;
        showErrors(form, error.fields);
    } finally {
        button.disabled = false;
    }
});

// Figures, all drawn from the live catalogue
const STEPS = 36;
for (let i = 0; i < STEPS; i++) {
    const step = el("span");
    const fromEdge = Math.min(i, STEPS - 1 - i) / (STEPS / 2);
    step.style.setProperty("--drop", `${Math.round(fromEdge ** 1.4 * 60 - 12)}%`);
    $("glow").append(step);
}

const FAMILIES = {
    spirits: "spirits",
    liqueurs: "liqueurs",
    aperitif: "liqueurs",
    bitters: "liqueurs",
    wines: "wines",
    "fortified-wine": "wines",
};

async function loadAll() {
    const all = [];
    let total = 1;
    while (all.length < total) {
        const page = await api(`/ingredients?limit=500&offset=${all.length}`);
        if (page.data.length === 0) break;
        all.push(...page.data);
        total = page.total;
    }
    return all;
}

function drawFigures(all) {
    const byId = new Map(all.map((item) => [item.id, item]));
    const lineage = (item) => (item ? [...lineage(byId.get(item.parent_id)), item] : []);

    $("total").textContent = `${all.length} ingredients`;
    const counts = { spirits: 0, liqueurs: 0, wines: 0, other: 0 };
    // The nearest known family wins, so an amaro under Liqueurs counts there.
    for (const item of all) counts[lineage(item).map((entry) => FAMILIES[entry.id]).findLast(Boolean) ?? "other"]++;
    for (const [family, count] of Object.entries(counts)) {
        document.querySelector(`[data-family=${family}]`).textContent = count;
        const part = el("span", { className: family });
        part.style.flexGrow = count;
        $("share").append(part);
    }

    for (const node of document.querySelectorAll("[data-known]")) {
        const known = all.filter((item) => item[node.dataset.known] !== null && item[node.dataset.known].length !== 0).length;
        const percent = `${Math.floor((known / all.length) * 100)}%`;
        node.textContent = percent;
        node.parentElement.querySelector(".ticks").style.setProperty("--value", percent);
    }

    const pick = (...ids) => ids.map((id) => byId.get(id)).filter(Boolean);
    const strengths = pick("aperol", "pfeffi", "campari", "gin", "absinthe").filter((item) => item.abv);
    const strongest = Math.max(...strengths.map((item) => item.abv));
    $("bars").append(
        ...strengths.map((item) => {
            const bar = el("i");
            bar.style.height = `${(item.abv / strongest) * 7.5}rem`;
            return el("div", { className: item.abv === strongest ? "top" : "", title: item.name }, `${item.abv}%`, bar, el("small", { textContent: item.name }));
        }),
    );

    const colors = [...new Set(all.map((item) => item.color).filter((color) => color && color !== "#ffffff"))];
    $("colors").append(
        ...Array.from({ length: Math.min(48, colors.length) }, (_, i) => {
            const cell = el("span");
            cell.style.background = colors[Math.floor((i * colors.length) / 48)];
            return cell;
        }),
    );

    $("tree").append(
        ...lineage(byId.get("tanqueray-london-dry-gin")).map((item, level) => {
            const node = el("li", { textContent: item.name });
            node.style.setProperty("--level", level + 0.5);
            return node;
        }),
    );
    $("sources").append(
        ...pick("monkey-47-schwarzwald-dry-gin", "nikka-from-the-barrel", "luxardo-maraschino-originale")
            .filter((item) => item.source_url)
            .map((item) => el("li", {}, item.name, el("span", { textContent: new URL(item.source_url).hostname.replace("www.", "") }))),
    );
}
loadAll()
    .then(drawFigures)
    .catch(() => ($("total").textContent = "Catalogue figures could not be loaded"));
