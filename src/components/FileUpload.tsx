// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { useId, useRef, useState, type ChangeEvent, type DragEvent } from "react";

import styles from "./FileUpload.module.css";

export interface FileUploadProps {
  accept?: string;
  className?: string;
  disabled?: boolean;
  dropLabel?: string;
  multiple?: boolean;
  onFilesSelect: (files: File[]) => void;
  onRejectedFiles?: (files: File[]) => void;
  selectLabel: string;
  "aria-describedby"?: string;
}

function matchesAccept(file: File, criteria: string[]) {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return criteria.length === 0 || criteria.some((criterion) => {
    if (criterion.startsWith(".")) return name.endsWith(criterion);
    if (criterion.endsWith("/*")) return type.startsWith(criterion.slice(0, -1));
    return type === criterion;
  });
}

export function FileUpload({
  accept,
  "aria-describedby": ariaDescribedBy,
  className,
  disabled = false,
  dropLabel,
  multiple = false,
  onFilesSelect,
  onRejectedFiles,
  selectLabel,
}: FileUploadProps) {
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const describedBy = [ariaDescribedBy, dropLabel ? hintId : undefined].filter(Boolean).join(" ") || undefined;

  function selectFiles(files: File[]) {
    if (inputRef.current?.matches(":disabled")) return;
    const criteria = (accept ?? "").toLowerCase().split(",").map((value) => value.trim()).filter(Boolean);
    const selected: File[] = [];
    const rejected: File[] = [];

    for (const file of files) {
      if ((multiple || selected.length === 0) && matchesAccept(file, criteria)) {
        selected.push(file);
      } else {
        rejected.push(file);
      }
    }

    if (selected.length) onFilesSelect(selected);
    if (rejected.length) onRejectedFiles?.(rejected);
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    selectFiles(files);
  }

  function onDragEnter(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = inputRef.current?.matches(":disabled") ? "none" : "copy";
  }

  function onDragLeave() {
    if (dragDepth.current === 0) return;
    dragDepth.current -= 1;
    if (dragDepth.current === 0) setDragging(false);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    const { files, types } = event.dataTransfer;
    if (!files.length && !types.includes("Files")) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    selectFiles(Array.from(files));
  }

  return (
    <div
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-dragging={dragging ? "true" : undefined}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <label className={styles.picker}>
        <input
          accept={accept}
          aria-describedby={describedBy}
          className={styles.input}
          disabled={disabled}
          multiple={multiple}
          onChange={onChange}
          ref={inputRef}
          type="file"
        />
        <span className={styles.label}>{selectLabel}</span>
      </label>
      {dropLabel ? <span className={styles.hint} id={hintId}>{dropLabel}</span> : null}
    </div>
  );
}
