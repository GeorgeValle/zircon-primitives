// @vitest-environment jsdom

// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { FileUpload } from "../src/file-upload.js";

afterEach(cleanup);

function getPicker() {
  return screen.getByLabelText<HTMLInputElement>("Choose files");
}

it("exposes a native labeled picker and emits repeated selections", () => {
  const onFilesSelect = vi.fn();
  render(<FileUpload accept=".png" dropLabel="Or drop files here" selectLabel="Choose files" onFilesSelect={onFilesSelect} />);
  const input = getPicker();
  const file = new File(["image"], "photo.PNG");

  expect(input.type).toBe("file");
  expect(input.accept).toBe(".png");
  expect(input.getAttribute("aria-describedby")).toBe(screen.getByText("Or drop files here").id);
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.change(input, { target: { files: [file] } });

  expect(onFilesSelect.mock.calls).toEqual([[[file]], [[file]]]);
});

it("uses the first matching file in single mode and reports invalid and surplus files", () => {
  const onFilesSelect = vi.fn();
  const onRejectedFiles = vi.fn();
  const { container } = render(
    <FileUpload accept="image/*, .webp" selectLabel="Choose files" onFilesSelect={onFilesSelect} onRejectedFiles={onRejectedFiles} />,
  );
  const zone = container.firstElementChild!;
  const wrong = new File(["text"], "notes.txt", { type: "text/plain" });
  const image = new File(["image"], "photo.jpg", { type: "image/jpeg" });
  const surplus = new File(["image"], "photo.webp");
  const dataTransfer = { types: ["Files"], files: [wrong, image, surplus] };

  fireEvent.dragEnter(zone, { dataTransfer });
  fireEvent.dragEnter(getPicker(), { dataTransfer });
  fireEvent.dragLeave(getPicker(), { dataTransfer });
  expect(zone.getAttribute("data-dragging")).toBe("true");
  const drop = createEvent.drop(zone, { dataTransfer });
  fireEvent(zone, drop);

  expect(drop.defaultPrevented).toBe(true);
  expect(zone.hasAttribute("data-dragging")).toBe(false);
  expect(onFilesSelect).toHaveBeenCalledExactlyOnceWith([image]);
  expect(onRejectedFiles).toHaveBeenCalledExactlyOnceWith([wrong, surplus]);
});

it("accepts multiple files together and leaves non-file drops alone", () => {
  const onFilesSelect = vi.fn();
  const { container } = render(<FileUpload multiple selectLabel="Choose files" onFilesSelect={onFilesSelect} />);
  const zone = container.firstElementChild!;
  const textDrop = createEvent.drop(zone, { dataTransfer: { types: ["text/plain"], files: [] } });
  fireEvent(zone, textDrop);
  expect(textDrop.defaultPrevented).toBe(false);
  expect(onFilesSelect).not.toHaveBeenCalled();

  const files = [new File([], "a.png"), new File([], "b.jpg")];
  expect(getPicker().multiple).toBe(true);
  fireEvent.drop(zone, { dataTransfer: { types: ["Files"], files } });
  expect(onFilesSelect).toHaveBeenCalledExactlyOnceWith(files);
});

it("ignores file selection inside a disabled fieldset and cancels default file drops", () => {
  const onFilesSelect = vi.fn();
  const { container } = render(
    <fieldset disabled><FileUpload selectLabel="Choose files" onFilesSelect={onFilesSelect} /></fieldset>,
  );
  const zone = container.firstElementChild!.firstElementChild!;
  const files = [new File([], "photo.png")];
  fireEvent.change(getPicker(), { target: { files } });
  const drop = createEvent.drop(zone, { dataTransfer: { types: ["Files"], files } });
  fireEvent(zone, drop);

  expect(drop.defaultPrevented).toBe(true);
  expect(onFilesSelect).not.toHaveBeenCalled();
});
