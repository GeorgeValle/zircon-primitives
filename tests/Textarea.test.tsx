// @vitest-environment jsdom
// SPDX-FileCopyrightText: 2026 Jorge Guillermo Valle
// SPDX-License-Identifier: Apache-2.0

import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Textarea } from "../src/textarea.js";

afterEach(cleanup);

it("server-renders linked label, hint and caller description", () => {
  const html = renderToStaticMarkup(<Textarea label="Notes" hint="Optional" id="notes" aria-describedby="external" rows={4} />);
  expect(html).toContain('for="notes"');
  expect(html).toContain('aria-describedby="external notes-hint"');
  expect(html).toContain('id="notes-hint"');
  expect(html).toContain('rows="4"');
});

it("focuses the textarea with a React 19 ref and exposes error instead of hint", () => {
  const ref = createRef<HTMLTextAreaElement>();
  render(<Textarea label="Notes" hint="Optional" error="Required" fullWidth ref={ref} />);
  const control = screen.getByRole("textbox", { name: "Notes" });
  expect(ref.current).toBe(control);
  expect(control.getAttribute("aria-invalid")).toBe("true");
  const description = control.getAttribute("aria-describedby");
  expect(description).toBeTruthy();
  expect(document.getElementById(description!)?.textContent).toBe("Required");
  expect(screen.queryByText("Optional")).toBeNull();
});
