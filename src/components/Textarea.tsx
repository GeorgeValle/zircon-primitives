// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import type { ComponentPropsWithRef, ReactNode } from "react";

import { cx } from "../internal/cx.js";
import { useFieldMessages } from "../internal/useFieldMessages.js";
import styles from "./Input.module.css";

export interface TextareaProps extends Omit<ComponentPropsWithRef<"textarea">, "children"> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

export function Textarea(incomingProps: TextareaProps) {
  const {
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    children: _children,
    className,
    error,
    hint,
    id,
    label,
    ...props
  } = incomingProps as TextareaProps & { children?: ReactNode };
  const { hasLabel, hasHint, hasError, resolvedId, hintId, errorId, describedBy } =
    useFieldMessages(id, label, hint, error, ariaDescribedBy);

  return (
    <div className={styles.field}>
      {hasLabel ? <label className={styles.label} htmlFor={resolvedId}>{label}</label> : null}
      <textarea
        {...props}
        aria-describedby={describedBy}
        aria-invalid={hasError ? true : ariaInvalid}
        className={cx(styles.multiline, className)}
        id={resolvedId}
      />
      {hasHint ? <span className={styles.hint} id={hintId}>{hint}</span> : null}
      {hasError ? <span className={styles.error} id={errorId}>{error}</span> : null}
    </div>
  );
}
