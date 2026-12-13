// @vitest-environment happy-dom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Progress lives in a module, so each test imports it afresh with React.
async function load() {
  vi.resetModules();

  return {
    ...(await import("@testing-library/react")),
    ...(await import("../../src/components/Intro")),
    ...(await import("../../src/components/scene/loading")),
  };
}

const HEADING = "Te Whanganui-a-Tara/Wellington Loading 0%";

afterEach(async () => {
  (await import("@testing-library/react")).cleanup();
});

describe("the intro", () => {
  it("reads as the whole heading from the start", async () => {
    const l = await load();

    const { container } = l.render(<l.Intro hidden={false} />);

    const heading = l.screen.getByRole("heading", { level: 1 });

    expect(heading.textContent).toBe(HEADING);
    // The name's kept whole; the slash can end a line.
    expect(container.querySelector(".hero__name")?.textContent).toBe(
      "Te Whanganui-a-Tara"
    );
    expect(
      container.querySelector("wbr")?.previousElementSibling?.textContent
    ).toBe("/");
  });

  it("counts the scene's first view loading", async () => {
    const l = await load();

    l.render(<l.Intro hidden={false} />);

    const heading = l.screen.getByRole("heading", { level: 1 });

    const progress = l.screen.getByRole("progressbar", {
      name: "Loading the scene",
    });

    expect(progress.getAttribute("aria-valuenow")).toBe("0");

    l.act(() => l.setFirstViewProgress(0.42));
    expect(progress.getAttribute("aria-valuenow")).toBe("42");
    expect(heading.textContent).toBe(
      "Te Whanganui-a-Tara/Wellington Loading 42%"
    );

    l.act(() => l.setFirstViewProgress(1));
    expect(heading.textContent).toMatch(/Loading 100%$/);
    expect(progress.getAttribute("aria-valuenow")).toBe("100");
  });

  it("fades out when hidden", async () => {
    const l = await load();

    const { container, rerender } = l.render(<l.Intro hidden={false} />);

    expect(container.firstElementChild?.className).not.toContain(
      "hero__intro--hidden"
    );
    rerender(<l.Intro hidden />);
    expect(l.screen.queryByRole("progressbar")).toBeNull();
    expect(container.firstElementChild?.className).toContain(
      "hero__intro--hidden"
    );
  });
});
