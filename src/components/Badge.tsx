// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import type { HTMLAttributes } from "react";
import styles from "./Badge.module.css";
import { cx } from "../internal/cx.js";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";
export type BadgeSize = "sm" | "md";
export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> { size?: BadgeSize; tone?: BadgeTone; }
const tones: Record<BadgeTone, string> = { neutral: styles.toneNeutral, info: styles.toneInfo, success: styles.toneSuccess, warning: styles.toneWarning, danger: styles.toneDanger };
const sizes: Record<BadgeSize, string> = { sm: styles.sizeSm, md: styles.sizeMd };
export function Badge({ className, size = "md", tone = "neutral", ...props }: BadgeProps) { return <span className={cx(styles.root, tones[tone], sizes[size], className)} {...props} />; }
