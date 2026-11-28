// @vitest-environment jsdom
// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileUpload } from "../src/file-upload.js";

const baseProps = {
  files: [] as File[], onFilesChange: () => undefined, ariaLabel: "Files",
  dropLabel: "Drop files", selectLabel: "Select files", loadingLabel: "Loading files",
};
const makeFile = (name: string, type: string) => new File(["contents"], name, { type, lastModified: 1 });
const drag = (files: File[] = [], types = ["Files"]) => ({ dataTransfer: { files, types, dropEffect: "" } });

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("FileUpload", () => {
  it("opens its native input, accepts repeated selections, filters rejected files and keeps a controlled list", () => {
    const onFilesChange = vi.fn();
    const onRejectedFiles = vi.fn();
    const current = makeFile("current.pdf", "application/pdf");
    render(<FileUpload {...baseProps} files={[current]} accept=".pdf" onFilesChange={onFilesChange} onRejectedFiles={onRejectedFiles} />);
    const input = screen.getByLabelText("Select files") as HTMLInputElement;
    const picker = vi.spyOn(input, "click").mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Select files" }));
    expect(picker).toHaveBeenCalledOnce();
    expect(input.tabIndex).toBe(-1);
    const pdf = makeFile("ok.PDF", "application/pdf");
    const txt = makeFile("bad.txt", "text/plain");
    fireEvent.change(input, { target: { files: [txt, pdf] } });
    fireEvent.change(input, { target: { files: [pdf] } });
    expect(onFilesChange).toHaveBeenNthCalledWith(1, [pdf]);
    expect(onFilesChange).toHaveBeenNthCalledWith(2, [pdf]);
    expect(onRejectedFiles).toHaveBeenCalledWith([txt]);
    expect(input.value).toBe("");
    expect(screen.getByText("current.pdf")).toBeTruthy();
    expect(screen.queryByText("ok.PDF")).toBeNull();
  });

  it("emits only the first accepted file from a single-file drop", () => {
    const onFilesChange = vi.fn();
    render(<FileUpload {...baseProps} accept=".pdf" onFilesChange={onFilesChange} />);
    const first = makeFile("first.pdf", "application/pdf");
    const second = makeFile("second.pdf", "application/pdf");
    fireEvent.drop(screen.getByRole("group").firstElementChild as HTMLElement, drag([makeFile("bad.txt", "text/plain"), first, second]));
    expect(onFilesChange).toHaveBeenCalledExactlyOnceWith([first]);
  });

  it.each(["picker", "drop"] as const)("matches the entire compound extension on %s", (method) => {
    const onFilesChange = vi.fn();
    const onRejectedFiles = vi.fn();
    render(<FileUpload {...baseProps} accept=".tar.gz" multiple onFilesChange={onFilesChange} onRejectedFiles={onRejectedFiles} />);
    const archive = makeFile("archivo.TAR.GZ", "application/gzip");
    const other = makeFile("archivo.gz", "application/gzip");
    if (method === "picker") {
      fireEvent.change(screen.getByLabelText("Select files"), { target: { files: [archive, other] } });
    } else {
      fireEvent.drop(screen.getByRole("group").firstElementChild as HTMLElement, drag([archive, other]));
    }
    expect(onFilesChange).toHaveBeenCalledExactlyOnceWith([archive]);
    expect(onRejectedFiles).toHaveBeenCalledExactlyOnceWith([other]);
  });

  it("shares MIME filtering between picker and drop and preserves nested drag state", () => {
    const onFilesChange = vi.fn();
    const onRejectedFiles = vi.fn();
    render(<FileUpload {...baseProps} multiple accept="image/*,application/pdf" onFilesChange={onFilesChange} onRejectedFiles={onRejectedFiles} />);
    const group = screen.getByRole("group", { name: "Files" });
    const dropzone = group.firstElementChild as HTMLElement;
    const jpg = makeFile("ok.jpg", "image/jpeg");
    const pdf = makeFile("ok.pdf", "application/pdf");
    const txt = makeFile("bad.txt", "text/plain");
    fireEvent.dragEnter(dropzone, drag());
    fireEvent.dragEnter(dropzone, drag());
    fireEvent.dragLeave(dropzone, drag());
    expect(group.className).toContain("isDragging");
    const over = drag();
    expect(fireEvent.dragOver(dropzone, over)).toBe(false);
    expect(over.dataTransfer.dropEffect).toBe("copy");
    fireEvent.drop(dropzone, drag([jpg, pdf, txt]));
    expect(group.className).not.toContain("isDragging");
    expect(onFilesChange).toHaveBeenCalledWith([jpg, pdf]);
    expect(onRejectedFiles).toHaveBeenCalledWith([txt]);
  });

  it("disables interaction while loading, exposes an indeterminate labeled progressbar, and preserves file names", () => {
    const onFilesChange = vi.fn();
    const current = makeFile("current.pdf", "application/pdf");
    const { rerender } = render(<FileUpload {...baseProps} files={[current]} onFilesChange={onFilesChange} />);
    const group = screen.getByRole("group", { name: "Files" });
    fireEvent.dragEnter(group.firstElementChild as HTMLElement, drag());
    rerender(<FileUpload {...baseProps} files={[current]} onFilesChange={onFilesChange} status="loading" />);
    expect(group.className).not.toContain("isDragging");
    expect(group.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("button", { name: "Select files" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByLabelText("Select files").hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("progressbar", { name: "Loading files" }).hasAttribute("aria-valuenow")).toBe(false);
    expect(screen.getByText("current.pdf")).toBeTruthy();
    const over = drag();
    fireEvent.dragOver(group.firstElementChild as HTMLElement, over);
    expect(over.dataTransfer.dropEffect).toBe("none");
    fireEvent.drop(group.firstElementChild as HTMLElement, drag([makeFile("next.pdf", "application/pdf")]));
    expect(onFilesChange).not.toHaveBeenCalled();
    rerender(<FileUpload {...baseProps} disabled onFilesChange={onFilesChange} />);
    fireEvent.drop(group.firstElementChild as HTMLElement, drag([makeFile("next.pdf", "application/pdf")]));
    expect(onFilesChange).not.toHaveBeenCalled();
  });
});
