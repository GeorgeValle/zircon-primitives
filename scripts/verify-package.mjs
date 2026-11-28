// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const corepack = process.platform === "win32" ? "corepack.cmd" : "corepack";
const expectedPackageFiles = [
  "dist/components/Badge.d.ts",
  "dist/components/Button.d.ts",
  "dist/components/Card.d.ts",
  "dist/components/Checkbox.d.ts",
  "dist/components/Divider.d.ts",
  "dist/components/Drawer.d.ts",
  "dist/components/Input.d.ts",
  "dist/components/RadioGroup.d.ts",
  "dist/components/Skeleton.d.ts",
  "dist/components/Textarea.d.ts",
  "dist/components/FileUpload.d.ts",
  "dist/drawer.d.ts",
  "dist/drawer.js",
  "dist/file-upload.d.ts",
  "dist/file-upload.js",
  "dist/index.d.ts",
  "dist/index.js",
  "dist/styles.css",
  "dist/textarea.d.ts",
  "dist/textarea.js",
  "LICENSE",
  "NOTICE",
  "package.json",
  "README.md",
];
const sharedChunks = readdirSync(join(root, "dist", "chunks"));
assert.equal(sharedChunks.length, 2, "Only Button and cx may be shared");
for (const name of ["Button", "cx"]) {
  assert.equal(sharedChunks.filter((file) => new RegExp(`^${name}-[A-Za-z0-9_-]+\\.js$`).test(file)).length, 1);
}
expectedPackageFiles.push(...sharedChunks.map((file) => `dist/chunks/${file}`));
const expectedArchiveFiles = expectedPackageFiles.map((path) => `package/${path}`);
const expectedDevDependencies = {
  "@testing-library/dom": "10.4.1",
  "@testing-library/react": "16.3.2",
  "@types/node": "24.13.3",
  "@types/react": "19.2.18",
  "@types/react-dom": "19.2.7",
  "@typescript/native": "npm:typescript@7.0.2",
  jsdom: "29.1.1",
  react: "19.2.8",
  "react-dom": "19.2.8",
  typescript: "npm:@typescript/typescript6@6.0.2",
  vite: "8.2.2",
  "vite-plugin-dts": "5.1.0",
  vitest: "4.1.10",
};

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    ...options,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed with exit code ${result.status}\n${result.stdout}\n${result.stderr}`,
    );
  }

  return result.stdout;
}

function gitStatus() {
  return run("git", ["status", "--porcelain=v1", "--untracked-files=all"]);
}

function assertNoNpmrc(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === ".npmrc") {
      throw new Error(`Unexpected .npmrc at ${relative(root, join(directory, entry.name))}`);
    }

    if (
      entry.isDirectory() &&
      ![".git", "dist", "node_modules"].includes(entry.name)
    ) {
      assertNoNpmrc(join(directory, entry.name));
    }
  }
}

function assertManifest(manifest) {
  assert.equal(manifest.name, "@zircon-labs/primitives");
  assert.equal(manifest.version, "0.1.0-beta.4");
  assert.equal("private" in manifest, false);
  assert.equal(manifest.type, "module");
  assert.equal(manifest.license, "Apache-2.0");
  assert.equal(manifest.main, "./dist/index.js");
  assert.equal(manifest.types, "./dist/index.d.ts");
  assert.deepEqual(manifest.files, ["dist", "README.md", "LICENSE", "NOTICE"]);
  assert.deepEqual(manifest.exports, {
    ".": {
      types: "./dist/index.d.ts",
      import: "./dist/index.js",
    },
    "./styles.css": "./dist/styles.css",
    "./drawer": {
      types: "./dist/drawer.d.ts",
      import: "./dist/drawer.js",
    },
    "./textarea": {
      types: "./dist/textarea.d.ts",
      import: "./dist/textarea.js",
    },
    "./file-upload": {
      types: "./dist/file-upload.d.ts",
      import: "./dist/file-upload.js",
    },
  });
  assert.deepEqual(manifest.sideEffects, ["**/*.css"]);
  assert.equal(manifest.packageManager, "pnpm@10.33.0");
  assert.equal("engines" in manifest, false);
  assert.deepEqual(manifest.publishConfig, { access: "public", tag: "beta" });

  for (const field of ["dependencies", "optionalDependencies"]) {
    assert.equal(field in manifest, false, `${field} must be absent`);
  }

  assert.deepEqual(manifest.peerDependencies, { react: "^19.0.0" });

  assert.deepEqual(manifest.devDependencies, expectedDevDependencies);

  for (const [name, specifier] of Object.entries(manifest.devDependencies)) {
    assert.equal(isAbsolute(specifier), false, `${name} uses an absolute path`);
    assert.equal(/^[A-Za-z]:[\\/]/.test(specifier), false, `${name} uses an absolute path`);
    assert.equal(
      /^(?:file|link|workspace|git|git\+|github|https?):/i.test(specifier),
      false,
      `${name} uses a disallowed source`,
    );
  }

  assert.equal(manifest.scripts.prepublishOnly, "pnpm check");
  assert.equal("prepack" in manifest.scripts, false);
  for (const name of Object.keys(manifest.scripts)) {
    if (name === "prepublishOnly") continue;
    assert.equal(
      /^(?:pre|post)?(?:publish|release|version)/i.test(name),
      false,
      `Disallowed lifecycle script: ${name}`,
    );
  }
}

const initialStatus = gitStatus();
const temporaryRoot = mkdtempSync(join(tmpdir(), "zircon-primitives-"));
let verificationError;

try {
  const userConfig = join(temporaryRoot, "npmrc");
  writeFileSync(userConfig, "", "utf8");

  const isolatedEnv = { ...process.env };
  for (const name of Object.keys(isolatedEnv)) {
    if (/^(?:npm_token|node_auth_token)$/i.test(name) || /^npm_config_.*(?:auth|token|password|username)/i.test(name)) {
      delete isolatedEnv[name];
    }
  }
  isolatedEnv.NPM_CONFIG_USERCONFIG = userConfig;
  isolatedEnv.npm_config_userconfig = userConfig;
  const globalConfig = join(temporaryRoot, "global-npmrc");
  writeFileSync(globalConfig, "", "utf8");
  isolatedEnv.NPM_CONFIG_GLOBALCONFIG = globalConfig;
  isolatedEnv.npm_config_globalconfig = globalConfig;

  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assertManifest(manifest);
  assertNoNpmrc(root);
  assert.equal(
    readFileSync(join(root, "NOTICE"), "utf8"),
    "Zircon Primitives\nCopyright 2026 Jorge Guillermo Valle\nAdapted component implementations and styles: Copyright 2026 Jorge Guillermo Valle.\nRedistributed under Apache License 2.0 with the copyright holder's authorization.\n",
  );

  const bundle = readFileSync(join(root, "dist", "index.js"), "utf8");
  assert.match(bundle, /from ["']react\/jsx-runtime["']/);
  assert.doesNotMatch(bundle, /["']use client["']|Drawer|Textarea|FileUpload|Progress|composeRefs/);
  assert.doesNotMatch(bundle, /@zircon-labs\/iu|react\.production|minified React error/i);
  const exportedNames = bundle.match(/export \{([^}]+)\}/)?.[1] ?? "";
  for (const name of ["Badge", "Button", "Card", "Checkbox", "Divider", "Input", "RadioGroup", "Skeleton"]) {
    assert.match(exportedNames, new RegExp(`\\b${name}\\b`), `Missing public export: ${name}`);
  }

  const drawerBundle = readFileSync(join(root, "dist", "drawer.js"), "utf8");
  assert.match(drawerBundle, /^"use client";/);
  assert.equal((drawerBundle.match(/["']use client["']/g) ?? []).length, 1);
  assert.doesNotMatch(drawerBundle, /@zircon-labs\/iu|--_?iu-|sourceMappingURL/);
  const textareaBundle = readFileSync(join(root, "dist", "textarea.js"), "utf8");
  const fileUploadBundle = readFileSync(join(root, "dist", "file-upload.js"), "utf8");
  for (const entry of [drawerBundle, textareaBundle, fileUploadBundle]) {
    assert.match(entry, /^"use client";/);
    assert.equal((entry.match(/["']use client["']/g) ?? []).length, 1);
  }
  assert.match(fileUploadBundle, /progressbar/);
  assert.doesNotMatch(fileUploadBundle, /@zircon-labs\/iu|--_?iu-/);
  for (const file of ["index.js", "drawer.js", "textarea.js", "file-upload.js", ...sharedChunks.map((name) => `chunks/${name}`)]) {
    const entry = readFileSync(join(root, "dist", file), "utf8");
    assert.doesNotMatch(entry, /@zircon-labs\/iu|sourceMappingURL/);
    for (const match of entry.matchAll(/from ["'](\.[^"']+)["']/g)) {
      const target = resolve(join(root, "dist"), dirname(file), match[1]);
      assert.ok(expectedPackageFiles.includes(relative(root, target)), `Missing shared chunk ${match[1]} from ${file}`);
    }
    assert.doesNotMatch(entry, /sourceMappingURL/);
  }
  const drawerTypes = readFileSync(join(root, "dist", "drawer.d.ts"), "utf8");
  assert.match(drawerTypes, /DrawerProps.*DrawerSide.*DrawerSize/);
  const componentTypes = readFileSync(join(root, "dist", "components", "Drawer.d.ts"), "utf8");
  assert.match(componentTypes, /HTMLDialogElement/);
  assert.doesNotMatch(componentTypes, /internal\//);
  for (const [subpath, pattern] of [["textarea", /TextareaProps/], ["file-upload", /FileUploadProps.*FileUploadSize.*FileUploadStatus/]]) {
    assert.match(readFileSync(join(root, "dist", `${subpath}.d.ts`), "utf8"), pattern);
  }
  assert.doesNotMatch(readFileSync(join(root, "dist", "index.d.ts"), "utf8"), /Textarea|FileUpload|Progress/);
  assert.equal(expectedPackageFiles.some((file) => file.includes("Progress.d.ts")), false);

  const stylesheet = readFileSync(join(root, "dist", "styles.css"), "utf8");
  for (const token of [
    "--zircon-divider-color-subtle",
    "--zircon-divider-color-neutral",
    "--zircon-divider-spacing-md",
    "--zircon-button-primary-background",
    "--zircon-button-danger-background",
    "--zircon-input-background",
    "--zircon-input-border",
    "--zircon-checkbox-accent",
    "--zircon-radio-group-accent",
    "--zircon-skeleton-background",
    "--zircon-skeleton-highlight",
    "--zircon-skeleton-radius",
    "--zircon-card-background",
    "--zircon-textarea-background",
    "--zircon-badge-warning-background",
    "--zircon-file-upload-radius",
    "--zircon-progress-track",
  ]) {
    assert.ok(stylesheet.includes(token), `Missing public CSS token: ${token}`);
  }
  assert.doesNotMatch(stylesheet, /--_?iu-|@zircon-labs\/iu|sourceMappingURL/);
  for (const suffix of [
    "size-sm", "size-md", "size-lg", "bg", "color", "shadow", "border",
    "header-border", "footer-border", "backdrop", "header-padding", "body-padding",
    "footer-padding", "header-gap", "title-font-size", "title-font-weight",
    "description-gap", "description-color", "description-font-size", "close-radius",
    "close-hover-bg", "focus-ring-color",
  ]) {
    assert.ok(stylesheet.includes(`--zircon-drawer-${suffix}`));
    assert.ok(stylesheet.includes(`--_zircon-drawer-adapter-${suffix}`));
  }
  assert.match(stylesheet, /@media\s*\(forced-colors:\s*active\)/);
  assert.equal(
    (stylesheet.match(/outline:2px solid Highlight/gi) ?? []).length,
    3,
    "Button, Input, and Textarea must retain visible focus outlines in forced-colors mode",
  );
  const textInputTypeSelector =
    ":is(:not([type]),[type=text],[type=email],[type=password],[type=search],[type=tel],[type=url],[type=number])";
  assert.ok(
    stylesheet.includes(textInputTypeSelector),
    "Input field styles must use an explicit text-type inclusion selector",
  );
  const appearanceRule = stylesheet.match(/[^{}]*\{[^{}]*appearance:none[^{}]*\}/)?.[0] ?? "";
  assert.ok(appearanceRule.includes(":is(:not([type]),[type=text],[type=email],[type=password],[type=search],[type=tel],[type=url])"));
  assert.doesNotMatch(appearanceRule, /\[type=number\]/);
  for (const type of [
    "checkbox",
    "radio",
    "range",
    "file",
    "color",
    "date",
    "datetime-local",
    "month",
    "time",
    "week",
    "hidden",
    "button",
    "submit",
    "reset",
    "image",
  ]) {
    assert.doesNotMatch(
      stylesheet,
      new RegExp(`\\[type=${type}\\]`),
      `Text-field styles must not target input type ${type}`,
    );
  }

  const dryRun = JSON.parse(
    run(corepack, ["pnpm", "pack", "--dry-run", "--json"], { env: isolatedEnv }),
  );
  assert.equal(Array.isArray(dryRun), false);
  assert.equal(dryRun.name, manifest.name);
  assert.equal(dryRun.version, manifest.version);
  assert.ok(Array.isArray(dryRun.files));
  assert.deepEqual(
    dryRun.files.map(({ path }) => path).sort(),
    [...expectedPackageFiles].sort(),
  );

  const packOutput = run(
    corepack,
    ["pnpm", "pack", "--json", "--pack-destination", temporaryRoot],
    { env: isolatedEnv },
  );
  const packed = JSON.parse(packOutput);
  const tarball = isAbsolute(packed.filename)
    ? packed.filename
    : join(temporaryRoot, packed.filename);
  const archiveFiles = run("tar", ["-tzf", tarball], { env: isolatedEnv })
    .trim()
    .split("\n")
    .sort();
  assert.deepEqual(archiveFiles, [...expectedArchiveFiles].sort());
  assert.equal(archiveFiles.filter((path) => path.endsWith(".map")).length, 0, "Tarball must not include source maps");
  for (const path of archiveFiles.filter((file) => /\.(?:js|css)$/.test(file))) {
    assert.doesNotMatch(
      run("tar", ["-xOzf", tarball, path], { env: isolatedEnv }),
      /sourceMappingURL/,
      `Unexpected sourceMappingURL in packed ${path}`,
    );
  }
  const packedManifest = JSON.parse(
    run("tar", ["-xOzf", tarball, "package/package.json"], { env: isolatedEnv }),
  );
  assert.deepEqual(packedManifest.publishConfig, { access: "public", tag: "beta" });
  assert.equal(packedManifest.version, manifest.version);
  assert.deepEqual(packedManifest.exports, manifest.exports);

  const consumer = join(temporaryRoot, "consumer");
  const consumerManifest = {
    name: "package-consumer",
    version: "0.0.0",
    private: true,
    type: "module",
    packageManager: manifest.packageManager,
    dependencies: {
      "@zircon-labs/primitives": `file:${tarball}`,
      react: "19.2.8",
      "react-dom": "19.2.8",
    },
    devDependencies: {
      "@types/react": "19.2.18",
    },
  };

  // Frozen repository installs provide package contents, but not necessarily the
  // registry metadata needed to resolve a new consumer without a lockfile.
  // Prepare public prerequisites separately; neither consumer install uses the network.
  const prerequisites = join(temporaryRoot, "public-prerequisites");
  mkdirSync(prerequisites);
  writeFileSync(
    join(prerequisites, "package.json"),
    `${JSON.stringify({
      name: "package-consumer-prerequisites",
      private: true,
      packageManager: manifest.packageManager,
      dependencies: {
        react: consumerManifest.dependencies.react,
        "react-dom": consumerManifest.dependencies["react-dom"],
        ...consumerManifest.devDependencies,
      },
    }, null, 2)}\n`,
    "utf8",
  );
  run(corepack, ["pnpm", "install", "--ignore-scripts", "--registry=https://registry.npmjs.org/"], {
    cwd: prerequisites,
    env: isolatedEnv,
  });

  mkdirSync(consumer);
  writeFileSync(
    join(consumer, "package.json"),
    `${JSON.stringify(consumerManifest, null, 2)}\n`,
    "utf8",
  );
  run(corepack, ["pnpm", "install", "--offline", "--ignore-scripts"], {
    cwd: consumer,
    env: isolatedEnv,
  });
  rmSync(join(consumer, "node_modules"), { recursive: true, force: true });
  run(corepack, ["pnpm", "install", "--offline", "--frozen-lockfile", "--ignore-scripts"], {
    cwd: consumer,
    env: isolatedEnv,
  });
  const consumerCheck = `
    import { readFileSync } from "node:fs";
    import { fileURLToPath } from "node:url";
    import { createElement } from "react";
    import { renderToStaticMarkup } from "react-dom/server";
    import * as rootExports from "@zircon-labs/primitives";
    import { Badge, Button, Card, Checkbox, Divider, Input, RadioGroup, Skeleton } from "@zircon-labs/primitives";
    import { Drawer } from "@zircon-labs/primitives/drawer";
    import { Textarea } from "@zircon-labs/primitives/textarea";
    import { FileUpload } from "@zircon-labs/primitives/file-upload";

    if (Object.keys(rootExports).sort().join(",") !== "Badge,Button,Card,Checkbox,Divider,Input,RadioGroup,Skeleton") process.exit(1);
    const drawer = renderToStaticMarkup(createElement(Drawer, {
      open: true, onOpenChange() {}, title: "Details", closeLabel: "Close", children: "Body",
    }));
    if (!drawer.includes("data-zircon-drawer") || !drawer.includes("aria-labelledby")) process.exit(1);
    if (/<dialog[^>]*\\sopen(?:=|\\s|>)/.test(drawer)) process.exit(1);

    const button = renderToStaticMarkup(createElement(Button, { variant: "danger" }, "Remove"));
    const divider = renderToStaticMarkup(createElement(Divider, { label: "Section" }));
    const input = renderToStaticMarkup(createElement(Input, { hint: "At least one", label: "Quantity", type: "number" }));
    const skeleton = renderToStaticMarkup(createElement(Skeleton, { animated: false }));
    const checkbox = renderToStaticMarkup(createElement(Checkbox, { label: "Include notes", hint: "Optional" }));
    const radio = renderToStaticMarkup(createElement(RadioGroup, { name: "choice", label: "Choose", options: [{value: "a", label: "Alpha"}] }));
    const badge = renderToStaticMarkup(createElement(Badge, { tone: "warning" }, "Caution"));
    const card = renderToStaticMarkup(createElement(Card, { padding: "lg" }, "Content"));
    const textarea = renderToStaticMarkup(createElement(Textarea, { label: "Notes", hint: "Optional" }));
    const upload = renderToStaticMarkup(createElement(FileUpload, { files: [], onFilesChange() {}, ariaLabel: "Files", dropLabel: "Drop files", selectLabel: "Select files", loadingLabel: "Loading", status: "loading" }));
    if (!badge.includes("Caution") || !card.includes("Content") || !textarea.includes('aria-describedby=') || !upload.includes('aria-busy="true"') || !upload.includes('role="progressbar"')) process.exit(1);
    if (!checkbox.includes('type="checkbox"') || !checkbox.includes('aria-describedby=') || !radio.includes('type="radio"') || !radio.includes("Alpha")) process.exit(1);
    if (!button.includes('type="button"') || !button.includes("Remove")) process.exit(1);
    if (!divider.includes("Section") || !input.includes('type="number"')) process.exit(1);
    if (!input.includes('aria-describedby=') || !skeleton.includes('aria-hidden="true"')) process.exit(1);

    const stylesUrl = import.meta.resolve("@zircon-labs/primitives/styles.css");
    const styles = readFileSync(fileURLToPath(stylesUrl), "utf8");
    if (!styles.includes("--zircon-divider-color-subtle") || !styles.includes("--zircon-file-upload-radius")) process.exit(1);
  `;
  run(process.execPath, ["--input-type=module", "--eval", consumerCheck], {
    cwd: consumer,
    env: isolatedEnv,
  });
  const typeFixture = join(consumer, "consumer-check.tsx");
  writeFileSync(typeFixture, `
    import { createRef } from "react";
    import { Drawer, type DrawerProps, type DrawerSide, type DrawerSize } from "@zircon-labs/primitives/drawer";
    import { Badge, Button, Card, Checkbox, Divider, Input, RadioGroup, Skeleton, type BadgeProps, type BadgeSize, type BadgeTone, type CardProps, type CardPadding, type CardTone, type CheckboxDensity, type CheckboxProps, type RadioGroupDensity, type RadioGroupOption, type RadioGroupOrientation, type RadioGroupProps } from "@zircon-labs/primitives";
    import { Textarea, type TextareaProps } from "@zircon-labs/primitives/textarea";
    import { FileUpload, type FileUploadProps, type FileUploadSize, type FileUploadStatus } from "@zircon-labs/primitives/file-upload";
    // @ts-expect-error Drawer is not a root export.
    import { Drawer as RootDrawer } from "@zircon-labs/primitives";
    // @ts-expect-error Textarea is client-only and not a root export.
    import { Textarea as RootTextarea } from "@zircon-labs/primitives";
    // @ts-expect-error Progress is internal.
    import { Progress } from "@zircon-labs/primitives";
    const side: DrawerSide = "left";
    const size: DrawerSize = "sm";
    const props: DrawerProps = {
      open: false, onOpenChange() {}, title: "Details", closeLabel: "Close", children: "Body",
      ref: createRef<HTMLDialogElement>(), side, size,
    };
    const density: CheckboxDensity & RadioGroupDensity = "compact";
    const orientation: RadioGroupOrientation = "horizontal";
    const options: RadioGroupOption[] = [{ value: "a", label: "Alpha" }];
    const checkProps: CheckboxProps = { label: "Notes", density, ref: createRef<HTMLInputElement>() };
    const radioProps: RadioGroupProps = { name: "choice", options, density, orientation, ref: createRef<HTMLFieldSetElement>() };
    const badgeSize: BadgeSize = "sm";
    const badgeTone: BadgeTone = "info";
    const badgeProps: BadgeProps = { size: badgeSize, tone: badgeTone };
    const cardPadding: CardPadding = "md";
    const cardTone: CardTone = "muted";
    const cardProps: CardProps = { padding: cardPadding, tone: cardTone, ref: createRef<HTMLDivElement>() };
    const textareaProps: TextareaProps = { label: "Notes", ref: createRef<HTMLTextAreaElement>() };
    const uploadSize: FileUploadSize = "lg";
    const uploadStatus: FileUploadStatus = "idle";
    const uploadProps: FileUploadProps = { size: uploadSize, status: uploadStatus, files: [], onFilesChange() {}, ariaLabel: "Files", dropLabel: "Drop", selectLabel: "Select", loadingLabel: "Loading" };
    <><Drawer {...props} /><Badge {...badgeProps} /><Button /><Card {...cardProps} /><Checkbox {...checkProps} /><Divider /><Input /><RadioGroup {...radioProps} /><Skeleton /><Textarea {...textareaProps} /><FileUpload {...uploadProps} /></>;
  `, "utf8");
  run(process.execPath, [
    join(root, "scripts", "tsc-native.mjs"), "--noEmit", "--strict", "--jsx", "react-jsx",
    "--target", "ES2022", "--module", "NodeNext", "--moduleResolution", "NodeNext", typeFixture,
  ], { cwd: consumer, env: isolatedEnv });

  // Bundle the installed tarball from an independent Vite app, including its CSS
  // and every entry. This also resolves the shared Button and cx chunks.
  writeFileSync(join(consumer, "index.html"), '<div id="root"></div><script type="module" src="/entry.jsx"></script>\n', "utf8");
  writeFileSync(join(consumer, "entry.jsx"), `
    import { createElement } from "react";
    import { createRoot } from "react-dom/client";
    import { Badge, Card } from "@zircon-labs/primitives";
    import { Drawer } from "@zircon-labs/primitives/drawer";
    import { Textarea } from "@zircon-labs/primitives/textarea";
    import { FileUpload } from "@zircon-labs/primitives/file-upload";
    import "@zircon-labs/primitives/styles.css";
    createRoot(document.getElementById("root")).render(createElement(Card, null,
      createElement(Badge, null, "Ready"), createElement(Textarea, { label: "Notes" }),
      createElement(FileUpload, { files: [], onFilesChange() {}, ariaLabel: "Files", dropLabel: "Drop", selectLabel: "Select", loadingLabel: "Loading" }),
      createElement(Drawer, { open: false, onOpenChange() {}, title: "Details", closeLabel: "Close", children: "Body" })
    ));
  `, "utf8");
  const consumerBuild = join(temporaryRoot, "consumer-build");
  const viteConfig = join(temporaryRoot, "consumer-vite.config.mjs");
  writeFileSync(viteConfig, `export default { root: ${JSON.stringify(consumer)}, build: { outDir: ${JSON.stringify(consumerBuild)} } };\n`, "utf8");
  run(process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--config", viteConfig], {
    cwd: consumer,
    env: isolatedEnv,
  });
  const assets = readdirSync(join(consumerBuild, "assets"));
  assert.ok(assets.some((name) => name.endsWith(".css")), "Consumer build must emit package CSS");
  assert.ok(assets.some((name) => name.endsWith(".js")), "Consumer build must emit package JS");
} catch (error) {
  verificationError = error;
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

const finalStatus = gitStatus();
if (finalStatus !== initialStatus) {
  const statusError = new Error(
    `Package verification changed the working tree:\nBefore:\n${initialStatus}\nAfter:\n${finalStatus}`,
  );
  verificationError = verificationError
    ? new AggregateError([verificationError, statusError])
    : statusError;
}

if (verificationError) {
  throw verificationError;
}

console.log("Package verification passed.");
