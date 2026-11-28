// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

"use client";

import { useId, type ReactNode, type Ref, type TextareaHTMLAttributes } from "react";
import styles from "./Textarea.module.css";
import { cx } from "../internal/cx.js";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: ReactNode;
  fullWidth?: boolean;
  hint?: ReactNode;
  label?: ReactNode;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({ className, error, fullWidth = false, hint, id, label, ref, "aria-describedby": ariaDescribedBy, ...props }: TextareaProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const errorId = `${controlId}-error`;
  const hintId = `${controlId}-hint`;
  const internalDescribedBy = error ? errorId : hint ? hintId : undefined;
  const describedBy = [ariaDescribedBy, internalDescribedBy].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cx(styles.field, fullWidth && styles.fullWidth, className)}>
      {label ? <label className={styles.label} htmlFor={controlId}>{label}</label> : null}
      <textarea
        aria-describedby={describedBy}
        aria-invalid={Boolean(error) || undefined}
        className={cx(styles.control, Boolean(error) && styles.hasError)}
        id={controlId}
        ref={ref}
        {...props}
      />
      {error ? <span className={styles.error} id={errorId}>{error}</span> : hint ? <span className={styles.help} id={hintId}>{hint}</span> : null}
    </div>
  );
}
