import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import App from "./App.vue";
import { headOf, pageAt, setEntries, setRoot, type Entry } from "./catalog.ts";

export { setEntries, type Entry };

/** The finished HTML of one page. `root` leads from that page back to the front page. */
export async function render(path: string, root: string) {
    setRoot(root);
    const page = pageAt(path);
    return { html: await renderToString(createSSRApp(App, { page })), ...headOf(page) };
}
