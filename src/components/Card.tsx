// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import type { HTMLAttributes, Ref } from "react";
import styles from "./Card.module.css";
import { cx } from "../internal/cx.js";

export type CardPadding = "none" | "sm" | "md" | "lg";
export type CardTone = "default" | "muted";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  bordered?: boolean;
  padding?: CardPadding;
  tone?: CardTone;
  ref?: Ref<HTMLDivElement>;
}

const paddings: Record<CardPadding, string> = { none: styles.paddingNone, sm: styles.paddingSm, md: styles.paddingMd, lg: styles.paddingLg };
const tones: Record<CardTone, string> = { default: styles.toneDefault, muted: styles.toneMuted };

export function Card({ bordered = true, className, padding = "md", tone = "default", ref, ...props }: CardProps) {
  return <div ref={ref} className={cx(styles.root, tones[tone], paddings[padding], bordered && styles.isBordered, className)} {...props} />;
}
