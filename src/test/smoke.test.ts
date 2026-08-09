import { describe, expect, it } from "vitest";

import { modules } from "@/modules/registry";

describe("test foundation", () => {
  it("runs TypeScript tests with the project path alias", () => {
    expect(Array.isArray(modules)).toBe(true);
  });
});
