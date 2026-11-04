import { defineConfig, mergeConfig } from "vite";
import { fileURLToPath } from "node:url";
import base from "./vite.config";

export default mergeConfig(base, defineConfig({
  build: {
    outDir: "dist-template-lab",
    rollupOptions: { input: fileURLToPath(new URL("./template-lab.html", import.meta.url)) },
  },
}));
