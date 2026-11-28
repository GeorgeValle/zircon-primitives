// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import type { ComponentPropsWithRef } from "react";

import { cx } from "../internal/cx.js";
import styles from "./Card.module.css";

export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends ComponentPropsWithRef<"div"> {
  bordered?: boolean;
  padding?: CardPadding;
}

export function Card({ bordered = true, className, padding = "md", ...props }: CardProps) {
  return (
    <div
      {...props}
      className={cx(styles.card, className)}
      data-bordered={bordered ? "true" : undefined}
      data-padding={padding}
    />
  );
}
