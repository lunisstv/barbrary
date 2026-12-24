const FIELDS = [
    { name: "name", label: "Name", hint: "As printed on the label" },
    { name: "kind", label: "Kind", options: [["product", "Specific product"], ["type", "Generic type"]] },
    { name: "parent_id", label: "Belongs to", options: [["", "Not sure"]] },
    { name: "producer", label: "Producer" },
    { name: "abv", label: "Strength (% ABV)", number: true },
    { name: "abv_note", label: "Strength note", hint: "For example: 47% in the US" },
    { name: "sugar_g_per_l", label: "Sugar (g per litre)", number: true },
    { name: "origin", label: "Origin" },
    { name: "color", label: "Colour", hint: "Hex value such as #ca101e" },
    { name: "aliases", label: "Other names", list: true, hint: "Separate with commas" },
    { name: "flavors", label: "Flavours", list: true, hint: "Separate with commas" },
    { name: "source_url", label: "Source link", hint: "A page that confirms the values" },
    { name: "description", label: "Description", long: true },
];

export function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
}

export async function api(path, method = "GET", body) {
    const response = await fetch(`/api/v1${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : {},
        body: body && JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        // A proxy may answer with HTML. The status check below reports it.
    }
    if (!response.ok) {
        throw Object.assign(new Error(data?.error?.message ?? "The server did not respond properly."), { status: response.status, fields: data?.error?.fields ?? {} });
    }
    return data;
}

/** Builds the ingredient inputs inside `container`, with ids that stay unique per form. */
export function buildFields(container, prefix, extra = []) {
    for (const field of [...FIELDS, ...extra]) {
        const id = `${prefix}-${field.name}`;
        const input = field.options
            ? el("select", {}, ...field.options.map(([value, text]) => el("option", { value, textContent: text })))
            : el(field.long ? "textarea" : "input", field.number ? { inputMode: "decimal" } : {});
        Object.assign(input, { id, name: field.name });
        input.setAttribute("aria-describedby", `${id}-hint ${id}-error`);
        if (field.name === "name") input.required = true;
        container.append(
            el(
                "div",
                { className: field.long ? "field wide" : "field" },
                el("label", { htmlFor: id, textContent: field.label }),
                input,
                el("small", { id: `${id}-hint`, textContent: field.hint ?? "" }),
                el("small", { id: `${id}-error`, className: "error" }),
            ),
        );
    }
}

export async function loadTypes(select) {
    const { data } = await api("/ingredients?kind=type&limit=500");
    data.sort((a, b) => a.name.localeCompare(b.name));
    select.replaceChildren(select.options[0], ...data.map((item) => el("option", { value: item.id, textContent: item.name })));
}

export function readFields(form) {
    const result = {};
    for (const { name, number, list } of FIELDS) {
        const value = form.elements[name].value.trim();
        if (list) result[name] = value.split(",").map((part) => part.trim()).filter(Boolean);
        // Text that is not a number is sent as is, so the server names the field that is wrong.
        else if (number && value) result[name] = Number.isNaN(Number(value.replace(",", "."))) ? value : Number(value.replace(",", "."));
        else result[name] = value || null;
    }
    return result;
}

export function fillFields(form, item) {
    for (const { name, list } of FIELDS) form.elements[name].value = list ? (item[name] ?? []).join(", ") : (item[name] ?? (name === "kind" ? "product" : ""));
}

export function showErrors(form, errors = {}) {
    let first;
    for (const input of form.querySelectorAll(".fields [name]")) {
        const message = errors[input.name] ?? "";
        document.getElementById(`${input.id}-error`).textContent = message;
        input.setAttribute("aria-invalid", String(Boolean(message)));
        if (message) first ??= input;
    }
    first?.focus();
}

export function debounce(work, delay = 200) {
    let timer;
    return () => {
        clearTimeout(timer);
        timer = setTimeout(work, delay);
    };
}

export function resultButton(item, onClick) {
    const swatch = el("span", { className: "swatch" });
    if (item.color) swatch.style.backgroundColor = item.color;
    const about = [item.kind === "type" ? "Type" : "Product", item.parent_name].filter(Boolean).join(" · ");
    const button = el(
        "button",
        { type: "button" },
        swatch,
        el("span", {}, item.name, el("small", { textContent: about })),
        el("span", { className: "mono", textContent: item.abv === null ? "" : `${item.abv}%` }),
    );
    button.addEventListener("click", () => onClick(item, button));
    return button;
}
