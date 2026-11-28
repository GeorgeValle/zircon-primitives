// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { useId, type ReactNode } from "react";

function hasContent(value: ReactNode) {
  return value !== undefined && value !== null && value !== false && value !== "";
}

export function useFieldMessages(id: string | undefined, label: ReactNode, hint: ReactNode, error: ReactNode, ariaDescribedBy: string | undefined) {
  const hasLabel = hasContent(label);
  const hasHint = hasContent(hint);
  const hasError = hasContent(error);
  const generatedId = useId();
  const resolvedId = id ?? (hasLabel || hasHint || hasError ? generatedId : undefined);
  const hintId = hasHint && resolvedId !== undefined ? `${resolvedId}-hint` : undefined;
  const errorId = hasError && resolvedId !== undefined ? `${resolvedId}-error` : undefined;
  const describedBy = [
    ...(ariaDescribedBy?.split(/\s+/).filter(Boolean) ?? []),
    hintId,
    errorId,
  ]
    .filter(
      (value, index, values): value is string =>
        Boolean(value) && values.indexOf(value) === index,
    )
    .join(" ") || undefined;

  return { hasLabel, hasHint, hasError, resolvedId, hintId, errorId, describedBy };
}
