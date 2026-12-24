import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig(({ isSsrBuild }) => ({
    // Relative addresses work under any GitHub Pages path.
    base: "./",
    plugins: [vue()],
    define: { __REPOSITORY__: JSON.stringify(process.env.GITHUB_REPOSITORY ?? "lunisstv/barbrary") },
    build: { outDir: isSsrBuild ? "../node_modules/.site-server" : "../dist", emptyOutDir: true, copyPublicDir: !isSsrBuild },
}));
