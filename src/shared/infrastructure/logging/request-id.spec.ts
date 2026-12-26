import { validate as isUuid } from "uuid";
import { describe, expect, it } from "vitest";

import { resolveRequestId } from "./request-id";

describe("resolveRequestId", () => {
  it.each(["a", "7f3c.request_1-A", "x".repeat(128)])("reuses the valid id %s", (id) => {
    expect(resolveRequestId(id)).toBe(id);
  });

  it.each([
    ["a missing id", undefined],
    ["an empty id", ""],
    ["a too long id", "x".repeat(129)],
    ["an id with a space", "a b"],
    ["an id with a line break", "abc\n"],
    ["an id with other characters", 'a"{}'],
    ["several ids", ["a", "b"]],
  ])("replaces %s with a UUID", (_name, header) => {
    expect(isUuid(resolveRequestId(header))).toBe(true);
  });

  it("generates a different id every time", () => {
    expect(resolveRequestId(undefined)).not.toBe(resolveRequestId(undefined));
  });
});
