// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [
    dts({
      exclude: ["src/internal/**", "src/components/Progress.tsx"],
      include: ["src"],
    }),
    {
      name: "client-boundaries",
      renderChunk(code, chunk) {
        if (chunk.isEntry && ["drawer", "textarea", "file-upload"].includes(chunk.name) && !code.startsWith('"use client";')) {
          return { code: `"use client";\n${code}`, map: null };
        }
      },
      generateBundle(_options, bundle) {
        const chunks = Object.values(bundle).filter((entry) => entry.type === "chunk");
        const entries = ["index.js", "drawer.js", "textarea.js", "file-upload.js"];
        const emitted = new Set(chunks.map((chunk) => chunk.fileName));
        for (const entry of entries) if (!emitted.has(entry)) this.error(`Missing library entry: ${entry}`);
        const root = chunks.find((chunk) => chunk.fileName === "index.js");
        const drawer = chunks.find((chunk) => chunk.fileName === "drawer.js");
        if (!root || !drawer || !root.isEntry || !drawer.isEntry) this.error("Missing library entry chunk");
        for (const id of Object.keys(root.modules)) {
          if (/\/(?:drawer\.ts|textarea\.ts|file-upload\.ts|components\/(?:Drawer|Textarea|FileUpload|Progress)\.|internal\/composeRefs\.)/.test(id.replaceAll("\\", "/"))) {
            this.error(`Client module leaked into the root entry: ${id}`);
          }
        }
        const runtimeImports = new Set(chunks.map((chunk) => chunk.fileName));
        for (const chunk of chunks) {
          if (!chunk.isEntry && !chunk.fileName.startsWith("chunks/")) this.error(`Unexpected shared chunk: ${chunk.fileName}`);
          if (chunk.dynamicImports.length || chunk.imports.some((id) => id !== "react" && !id.startsWith("react/") && !runtimeImports.has(id))) {
            this.error(`Unexpected dependency in ${chunk.fileName}`);
          }
          if (chunk.fileName !== "index.js" && chunk.isEntry && !chunk.code.startsWith('"use client";')) this.error(`Missing client directive in ${chunk.fileName}`);
        }
        if (!drawer.code.startsWith('"use client";') || root.code.includes('"use client"')) {
          this.error("Incorrect published client boundary");
        }
      },
    },
  ],
  build: {
    lib: {
      entry: {
        index: fileURLToPath(new URL("./src/index.ts", import.meta.url)),
        drawer: fileURLToPath(new URL("./src/drawer.ts", import.meta.url)),
        textarea: fileURLToPath(new URL("./src/textarea.ts", import.meta.url)),
        "file-upload": fileURLToPath(new URL("./src/file-upload.ts", import.meta.url)),
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
      cssFileName: "styles",
    },
    rollupOptions: {
      external: [/^react(?:\/.*)?$/],
      output: { chunkFileNames: "chunks/[name]-[hash].js" },
    },
    sourcemap: false,
    cssCodeSplit: false,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
