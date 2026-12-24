import { api, buildFields, debounce, el, fillFields, loadTypes, readFields, resultButton, showErrors } from "./shared.js";

const $ = (id) => document.getElementById(id);
const editor = $("editor");
const form = editor.querySelector("form");
let view = "pending";
let latest = 0;
let onSave;
let onDelete;

buildFields(form.querySelector(".fields"), "edit");

function showLogin() {
    if (editor.open) editor.close();
    $("workspace").hidden = $("logout").hidden = true;
    $("list").replaceChildren();
    $("login").hidden = false;
    $("username").focus();
}

/** Runs an admin action and returns to the sign-in form when the session has ended. */
async function guarded(work, report = (error) => ($("message").textContent = error.message)) {
    try {
        await work();
    } catch (error) {
        if (error.status === 401) showLogin();
        else report(error);
    }
}

$("login").addEventListener("submit", async (event) => {
    event.preventDefault();
    const login = event.target;
    const status = login.querySelector(".status");
    status.textContent = "";
    try {
        await api("/admin/login", "POST", { username: login.elements.username.value, password: login.elements.password.value });
        login.reset();
        refresh();
    } catch (error) {
        status.textContent = error.message;
    }
});
$("logout").addEventListener("click", () => guarded(async () => {
    await api("/admin/logout", "POST");
    showLogin();
}));

function requestPanel(request) {
    const item = request.ingredient;
    const facts = el("dl");
    const add = (label, value) => {
        if (value !== null && value !== "" && value?.length !== 0) facts.append(el("dt", { textContent: label }), el("dd", {}, value));
    };
    add("Kind", item.kind);
    add("Belongs to", item.parent_id);
    add("Other names", item.aliases.join(", "));
    add("Producer", item.producer);
    add("Strength", item.abv === null ? null : `${item.abv}%`);
    add("Strength note", item.abv_note);
    add("Sugar", item.sugar_g_per_l === null ? null : `${item.sugar_g_per_l} g/l`);
    add("Origin", item.origin);
    add("Colour", item.color);
    add("Flavours", item.flavors.join(", "));
    add("Description", item.description);
    // The server only stores http and https links.
    add("Source", item.source_url && el("a", { href: item.source_url, textContent: item.source_url, rel: "noreferrer noopener", target: "_blank" }));
    add("Note", request.comment);
    add("Sent", new Date(request.created_at).toLocaleString());
    if (request.decided_at) add("Decided", new Date(request.decided_at).toLocaleString());

    const panel = el("article", { className: "panel" }, el("h3", { textContent: item.name }), facts);
    if (request.status === "pending") {
        const review = el("button", { className: "primary", textContent: "Review and approve" });
        review.addEventListener("click", () =>
            openEditor({ title: `Approve ${item.name}`, saveText: "Approve and publish", item, done: "published", save: (body) => api(`/admin/requests/${request.id}/approve`, "POST", body) }),
        );
        const reject = el("button", { textContent: "Reject" });
        reject.addEventListener("click", () => {
            if (!confirm(`Reject the request for ${item.name}?`)) return;
            guarded(async () => {
                await api(`/admin/requests/${request.id}/reject`, "POST", {});
                await refresh(`${item.name} rejected.`);
            });
        });
        panel.append(el("div", { className: "actions" }, review, reject));
    }
    return panel;
}

async function refresh(message = "") {
    const run = ++latest;
    await guarded(async () => {
        // This call also tells us whether we are signed in.
        const { data } = await api(`/admin/requests?status=${view === "ingredients" ? "pending" : view}`);
        const found = view === "ingredients" ? await api(`/ingredients?limit=50&q=${encodeURIComponent($("find").value.trim())}`) : null;
        if (run !== latest) return;
        $("login").hidden = true;
        $("workspace").hidden = $("logout").hidden = false;
        $("ingredient-tools").hidden = view !== "ingredients";
        document.querySelectorAll("[data-view]").forEach((tab) => tab.setAttribute("aria-pressed", String(tab.dataset.view === view)));
        if (found) {
            $("list").replaceChildren(el("ul", { className: "results" }, ...found.data.map((item) => el("li", {}, resultButton(item, editIngredient)))));
            $("message").textContent = message || (found.total > found.data.length ? `Showing ${found.data.length} of ${found.total}. Search to narrow it down.` : `${found.total} found`);
        } else {
            $("list").replaceChildren(...data.map(requestPanel));
            $("message").textContent = message || (data.length ? "" : view === "pending" ? "No open requests." : "Nothing here yet.");
        }
    });
}

function openEditor({ title, saveText, item, save, done, remove }) {
    $("editor-title").textContent = title;
    $("save").textContent = saveText;
    $("delete").hidden = !remove;
    form.querySelector(".status").textContent = "";
    showErrors(form);
    onSave = async () => {
        const body = readFields(form);
        await save(body);
        editor.close();
        await refresh(`${body.name} ${done}.`);
    };
    onDelete = remove;
    guarded(async () => {
        await loadTypes(form.elements.parent_id);
        fillFields(form, item);
        editor.showModal();
    });
}

function editIngredient(item) {
    const path = `/admin/ingredients/${encodeURIComponent(item.id)}`;
    openEditor({
        title: `Edit ${item.name}`,
        saveText: "Save changes",
        item,
        done: "saved",
        save: (body) => api(path, "PUT", body),
        remove: async () => {
            if (!confirm(`Delete ${item.name} for good?`)) return;
            await api(path, "DELETE");
            editor.close();
            await refresh(`${item.name} deleted.`);
        },
    });
}

function reportInEditor(error) {
    form.querySelector(".status").textContent = error.message;
    showErrors(form, error.fields);
}
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    $("save").disabled = true;
    await guarded(onSave, reportInEditor);
    $("save").disabled = false;
});
$("delete").addEventListener("click", () => guarded(onDelete, reportInEditor));
$("cancel").addEventListener("click", () => editor.close());
$("add").addEventListener("click", () => openEditor({ title: "Add ingredient", saveText: "Add ingredient", item: {}, done: "added", save: (body) => api("/admin/ingredients", "POST", body) }));
$("find").addEventListener("input", debounce(() => refresh()));
document.querySelectorAll("[data-view]").forEach((tab) =>
    tab.addEventListener("click", () => {
        view = tab.dataset.view;
        refresh();
    }),
);

refresh();
