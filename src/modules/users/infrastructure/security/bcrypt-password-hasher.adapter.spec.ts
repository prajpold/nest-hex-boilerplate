import * as bcrypt from "bcrypt";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BcryptPasswordHasher } from "./bcrypt-password-hasher.adapter";

vi.mock("bcrypt", async (importOriginal) => {
  const original = await importOriginal<typeof bcrypt>();
  return { ...original, compare: vi.fn(original.compare) };
});

describe("BcryptPasswordHasher", () => {
  const hasher = new BcryptPasswordHasher();

  beforeEach(() => {
    vi.mocked(bcrypt.compare).mockClear();
  });

  it("matches only the hashed password", async () => {
    const hashed = await hasher.hash("password123");

    expect(await hasher.compare("password123", hashed)).toBe(true);
    expect(await hasher.compare("wrong-password", hashed)).toBe(false);
  });

  it("compares with a hash of the same cost when there is no hash", async () => {
    const hashed = await hasher.hash("password123");

    expect(await hasher.compare("password123", null)).toBe(false);

    const [, usedHash] = vi.mocked(bcrypt.compare).mock.calls[0];
    expect(usedHash).toHaveLength(hashed.length);
    expect(bcrypt.getRounds(usedHash)).toBe(bcrypt.getRounds(hashed));
  });
});
