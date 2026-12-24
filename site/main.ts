import "@fontsource-variable/mona-sans/wght.css";
import { createApp, createSSRApp } from "vue";
import App from "./App.vue";
import { link, pageAt, setEntries, setRoot } from "./catalog.ts";
import "./style.css";

// Published pages arrive complete and only become interactive here. In development this builds the whole page.
const host = document.querySelector("#app")!;
const root = import.meta.env.DEV ? "/" : document.documentElement.dataset.root!;
setRoot(root);
try {
    const response = await fetch(link("api/v1/ingredients.json"));
    if (!response.ok) throw new Error(`Status ${response.status}`);
    setEntries((await response.json()).data);
    const path = location.pathname.slice(new URL(root, location.href).pathname.length);
    (host.hasChildNodes() ? createSSRApp : createApp)(App, { page: pageAt(path) }).mount(host);
} catch (error) {
    console.error(error);
    const notice = document.createElement("p");
    notice.className = "notice";
    notice.setAttribute("role", "alert");
    notice.textContent = "Search and filters are unavailable because the catalogue could not be loaded. Reload the page to try again.";
    document.body.prepend(notice);
}
