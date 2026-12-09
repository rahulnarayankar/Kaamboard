import { describe, expect, it } from "vitest";
import { workflowCategories } from "@/lib/statuses";
import { isFigmaLink, updateProjectSchema } from "@/lib/validation";

describe("project workflow", () => {
  it("accepts a Figma design link and rejects other addresses", () => {
    expect(isFigmaLink("https://www.figma.com/design/abc/Website")).toBe(true);
    expect(isFigmaLink("https://figma.com/file/abc")).toBe(true);
    expect(isFigmaLink("http://www.figma.com/design/abc")).toBe(false);
    expect(isFigmaLink("https://example.com")).toBe(false);
    expect(updateProjectSchema.safeParse({ figmaUrl: "" }).success).toBe(true);
  });

  it("requires a start status and a finished status", () => {
    expect(workflowCategories(["TODO", "DONE"])).toEqual({ hasTodo: true, hasDone: true });
    expect(workflowCategories(["IN_PROGRESS"])).toEqual({ hasTodo: false, hasDone: false });
  });
});
