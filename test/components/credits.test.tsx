// @vitest-environment happy-dom
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import Credits from "../../src/pages/credits";
import { credits } from "../../src/components/scene/credits";

afterEach(cleanup);

it("links to the credits page under Sources and lists each source with its licence", () => {
  render(<Credits />);

  const nav = within(screen.getByRole("navigation", { name: "Main" }));
  const link = nav.getByRole("link", { name: "Sources" });

  expect(link.getAttribute("href")).toBe("/credits");

  const main = within(screen.getByRole("main"));

  expect(main.getByRole("link", { name: "Metlink" }).getAttribute("href")).toBe(
    "https://opendata.metlink.org.nz"
  );

  for (const { entries } of credits) {
    for (const { what, who, licence } of entries) {
      const row = main.getByText(what).parentElement!;

      expect(Array.from(row.querySelectorAll("a"), (a) => a.href)).toEqual(
        [...who, ...(licence ? [licence] : [])].map(
          ({ href }) => new URL(href).href
        )
      );
    }
  }
});
