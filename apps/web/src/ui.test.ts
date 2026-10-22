import { beforeEach, describe, expect, it } from "vitest";
import { useUi } from "./ui";

describe("ui store", () => {
  beforeEach(() => useUi.setState({ tags: { names: true, bubbles: true, zones: true }, collapsed: {} }));

  it("toggles each tag independently", () => {
    useUi.getState().toggleTag("bubbles");
    expect(useUi.getState().tags).toEqual({ names: true, bubbles: false, zones: true });
    useUi.getState().toggleTag("bubbles");
    expect(useUi.getState().tags.bubbles).toBe(true);
  });
  it("collapses and expands panels by id, works without localStorage", () => {
    useUi.getState().toggleCollapsed("deliverables");
    expect(useUi.getState().collapsed).toEqual({ deliverables: true });
    useUi.getState().toggleCollapsed("deliverables");
    expect(useUi.getState().collapsed.deliverables).toBe(false);
  });
});
