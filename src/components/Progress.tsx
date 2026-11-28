// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import styles from "./Progress.module.css";
import { cx } from "../internal/cx.js";

export type ProgressSize = "sm" | "md" | "lg";

export interface ProgressProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "role" | "aria-valuenow" | "aria-valuemin" | "aria-valuemax"> {
  value?: number;
  label?: ReactNode;
  showValue?: boolean;
  valueLabel?: ReactNode;
  size?: ProgressSize;
  fullWidth?: boolean;
}

type ProgressStyle = CSSProperties & { "--_zircon-progress-value"?: string };
type ProgressRuntimeProps = ProgressProps & {
  children?: ReactNode;
  role?: React.AriaRole;
  "aria-valuenow"?: number;
  "aria-valuemin"?: number;
  "aria-valuemax"?: number;
};

const sizeClasses: Record<ProgressSize, string> = { sm: styles.sizeSm, md: styles.sizeMd, lg: styles.sizeLg };

function normalizeProgressValue(value?: number): { isDeterminate: false; value: undefined } | { isDeterminate: true; value: number } {
  if (value === undefined || !Number.isFinite(value)) return { isDeterminate: false, value: undefined };
  return { isDeterminate: true, value: Math.min(100, Math.max(0, value)) };
}

export function Progress(props: ProgressProps) {
  const {
    children: _children, className, style, value, label, showValue = false, valueLabel, size = "md", fullWidth = false,
    "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy,
    "aria-valuetext": ariaValueText, role: _role, "aria-valuenow": _ariaValueNow,
    "aria-valuemin": _ariaValueMin, "aria-valuemax": _ariaValueMax, ...rootProps
  } = props as ProgressRuntimeProps;
  const normalized = normalizeProgressValue(value);
  const fallbackLabel = typeof label === "string" && ariaLabel === undefined && ariaLabelledBy === undefined ? label : undefined;
  const visibleValue = valueLabel ?? (showValue && normalized.isDeterminate ? `${Math.round(normalized.value)}%` : undefined);
  const progressStyle: ProgressStyle = { ...style, ...(normalized.isDeterminate ? { "--_zircon-progress-value": `${normalized.value}%` } : null) };

  return (
    <div {...rootProps} className={cx(styles.root, sizeClasses[size], fullWidth && styles.fullWidth, normalized.isDeterminate ? styles.isDeterminate : styles.isIndeterminate, className)} data-determinate={normalized.isDeterminate ? "true" : undefined} data-indeterminate={normalized.isDeterminate ? undefined : "true"} data-size={size} style={progressStyle}>
      {(label !== undefined || visibleValue !== undefined) && <div className={styles.header}>
        {label !== undefined && <div className={styles.label}>{label}</div>}
        {visibleValue !== undefined && <div className={styles.value}>{visibleValue}</div>}
      </div>}
      <div aria-describedby={ariaDescribedBy} aria-label={ariaLabel ?? fallbackLabel} aria-labelledby={ariaLabelledBy} aria-valuemax={normalized.isDeterminate ? 100 : undefined} aria-valuemin={normalized.isDeterminate ? 0 : undefined} aria-valuenow={normalized.isDeterminate ? normalized.value : undefined} aria-valuetext={ariaValueText} className={styles.track} role="progressbar">
        <div className={styles.fill} />
      </div>
    </div>
  );
}
