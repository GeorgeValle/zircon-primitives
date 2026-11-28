// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";
import dts from "vite-plugin-dts";

const clientEntries = new Set(["drawer", "file-upload"]);

export default defineConfig({
  plugins: [
    dts({
      exclude: ["src/internal/**"],
      include: ["src"],
    }),
    {
      name: "primitives-client-entries",
      renderChunk(code, chunk) {
        if (chunk.isEntry && clientEntries.has(chunk.name) && !code.startsWith('"use client";')) {
          return { code: `"use client";\n${code}`, map: null };
        }
      },
      generateBundle(_options, bundle) {
        const chunks = Object.values(bundle).filter((entry) => entry.type === "chunk");
        const expectedFiles = ["index", ...clientEntries].map((name) => `${name}.js`).sort();
        if (chunks.map((chunk) => chunk.fileName).sort().join(",") !== expectedFiles.join(",")) {
          this.error(`Expected only ${expectedFiles.join(", ")}; shared chunks require review`);
        }
        const root = chunks.find((chunk) => chunk.fileName === "index.js");
        if (!root || chunks.some((chunk) => !chunk.isEntry)) {
          this.error("Missing library entry chunk");
        }
        for (const id of Object.keys(root.modules)) {
          if (/\/(?:drawer\.ts|file-upload\.ts|components\/(?:Drawer|FileUpload)\.|internal\/composeRefs\.)/.test(id.replaceAll("\\", "/"))) {
            this.error(`Client module leaked into the root entry: ${id}`);
          }
        }
        for (const chunk of chunks) {
          if (chunk.dynamicImports.length || chunk.imports.some((id) => id !== "react" && !id.startsWith("react/"))) {
            this.error(`Unexpected dependency in ${chunk.fileName}`);
          }
          const isClient = clientEntries.has(chunk.name);
          if (isClient ? !chunk.code.startsWith('"use client";') : chunk.code.includes('"use client"')) {
            this.error(`Incorrect published client boundary: ${chunk.fileName}`);
          }
        }
      },
    },
  ],
  build: {
    lib: {
      entry: {
        index: fileURLToPath(new URL("./src/index.ts", import.meta.url)),
        drawer: fileURLToPath(new URL("./src/drawer.ts", import.meta.url)),
        "file-upload": fileURLToPath(new URL("./src/file-upload.ts", import.meta.url)),
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
      cssFileName: "styles",
    },
    rollupOptions: {
      external: [/^react(?:\/.*)?$/],
    },
    sourcemap: false,
    cssCodeSplit: false,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
