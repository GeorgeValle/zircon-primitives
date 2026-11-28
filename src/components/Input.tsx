// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import type { InputHTMLAttributes, ReactNode, Ref } from "react";

import styles from "./Input.module.css";
import { cx } from "../internal/cx.js";
import { useFieldMessages } from "../internal/useFieldMessages.js";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "children"> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function Input(incomingProps: InputProps) {
  const {
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    children: _children,
    className,
    error,
    hint,
    id,
    label,
    ref,
    style,
    ...props
  } = incomingProps as InputProps & { children?: ReactNode };
  const { hasLabel, hasHint, hasError, resolvedId, hintId, errorId, describedBy } =
    useFieldMessages(id, label, hint, error, ariaDescribedBy);

  return (
    <div className={styles.field}>
      {hasLabel ? (
        <label className={styles.label} htmlFor={resolvedId}>
          {label}
        </label>
      ) : null}
      <input
        {...props}
        aria-describedby={describedBy}
        aria-invalid={hasError ? true : ariaInvalid}
        className={cx(styles.control, className)}
        id={resolvedId}
        ref={ref}
        style={style}
      />
      {hasHint ? (
        <span className={styles.hint} id={hintId}>
          {hint}
        </span>
      ) : null}
      {hasError ? (
        <span className={styles.error} id={errorId}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
