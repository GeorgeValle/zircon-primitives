// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Button } from "./Button.js";
import { Progress } from "./Progress.js";
import styles from "./FileUpload.module.css";
import { cx } from "../internal/cx.js";

export type FileUploadSize = "sm" | "md" | "lg";
export type FileUploadStatus = "idle" | "loading";

export interface FileUploadProps {
  files: readonly File[];
  onFilesChange: (files: File[]) => void;
  onRejectedFiles?: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  status?: FileUploadStatus;
  disabled?: boolean;
  size?: FileUploadSize;
  ariaLabel: string;
  dropLabel: string;
  selectLabel: string;
  loadingLabel: string;
  className?: string;
  "aria-describedby"?: string;
}

const sizeClasses: Record<FileUploadSize, string> = { sm: styles.sizeSm, md: styles.sizeMd, lg: styles.sizeLg };

function hasFileDrag(dataTransfer: DataTransfer): boolean { return Array.from(dataTransfer.types).includes("Files"); }
function getExtension(fileName: string): string { const index = fileName.lastIndexOf("."); return index >= 0 ? fileName.slice(index).toLowerCase() : ""; }

function acceptsFile(file: File, accept?: string): boolean {
  const tokens = accept?.split(",").map((token) => token.trim().toLowerCase()).filter(Boolean) ?? [];
  if (tokens.length === 0) return true;
  const fileType = file.type.toLowerCase();
  const fileExtension = getExtension(file.name);
  return tokens.some((token) => {
    if (token.startsWith(".")) return fileExtension === token;
    if (token.endsWith("/*")) return fileType.startsWith(token.slice(0, -1));
    return fileType === token;
  });
}

function partitionFiles(files: File[], accept?: string): { acceptedFiles: File[]; rejectedFiles: File[] } {
  return files.reduce<{ acceptedFiles: File[]; rejectedFiles: File[] }>((result, file) => {
    if (acceptsFile(file, accept)) result.acceptedFiles.push(file);
    else result.rejectedFiles.push(file);
    return result;
  }, { acceptedFiles: [], rejectedFiles: [] });
}

export function FileUpload({ files, onFilesChange, onRejectedFiles, accept, multiple = false, status = "idle", disabled = false, size = "md", ariaLabel, dropLabel, selectLabel, loadingLabel, className, "aria-describedby": ariaDescribedBy }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const isInteractionDisabled = disabled || status === "loading";

  const processSelectedFiles = useCallback((selectedFiles: File[]) => {
    const { acceptedFiles, rejectedFiles } = partitionFiles(selectedFiles, accept);
    if (rejectedFiles.length > 0) onRejectedFiles?.(rejectedFiles);
    const nextFiles = multiple ? acceptedFiles : acceptedFiles.slice(0, 1);
    if (nextFiles.length > 0) onFilesChange(nextFiles);
  }, [accept, multiple, onFilesChange, onRejectedFiles]);

  useEffect(() => {
    if (!isInteractionDisabled) return;
    dragDepthRef.current = 0;
    setIsDragging(false);
  }, [isInteractionDisabled]);

  const openFilePicker = () => { inputRef.current?.click(); };
  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (!isInteractionDisabled) processSelectedFiles(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = "";
  };
  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFileDrag(event.dataTransfer) || isInteractionDisabled) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  };
  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFileDrag(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = isInteractionDisabled ? "none" : "copy";
  };
  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFileDrag(event.dataTransfer)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  };
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFileDrag(event.dataTransfer)) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (isInteractionDisabled) return;
    processSelectedFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <div aria-busy={status === "loading" ? true : undefined} aria-describedby={ariaDescribedBy} aria-label={ariaLabel} className={cx(styles.root, sizeClasses[size], isDragging && styles.isDragging, disabled && styles.isDisabled, status === "loading" && styles.isLoading, className)} role="group">
      <div className={styles.dropzone} onDragEnter={handleDragEnter} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
        <p className={styles.dropLabel}>{dropLabel}</p>
        <div className={styles.actions}>
          <Button className={styles.selectButton} type="button" size={size} disabled={isInteractionDisabled} onClick={openFilePicker}>{selectLabel}</Button>
        </div>
        <input ref={inputRef} aria-label={selectLabel} tabIndex={-1} className={styles.input} type="file" accept={accept} multiple={multiple} disabled={isInteractionDisabled} onChange={handleInputChange} />
      </div>
      {status === "loading" ? <Progress fullWidth label={loadingLabel} /> : null}
      {files.length > 0 ? <ul className={styles.list}>{files.map((file, index) => <li className={styles.item} key={`${file.name}-${file.size}-${file.lastModified}-${index}`}>{file.name}</li>)}</ul> : null}
    </div>
  );
}
