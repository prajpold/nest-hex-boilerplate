import { describe, expect, it } from "vitest";

import { validateEnv } from "./env.validation";

describe("validateEnv", () => {
  const required = {
    DB_HOST: "localhost",
    DB_USERNAME: "postgres",
    DB_PASSWORD: "postgres",
    DB_NAME: "test",
    JWT_SECRET: "a-secret-that-has-at-least-32-characters",
  };

  it("uses the default token lifetimes", () => {
    expect(validateEnv(required)).toMatchObject({
      JWT_ACCESS_EXPIRES_IN: "15m",
      JWT_REFRESH_EXPIRES_IN: "7d",
    });
  });

  describe.each(["JWT_ACCESS_EXPIRES_IN", "JWT_REFRESH_EXPIRES_IN"])("%s", (name) => {
    it.each(["30s", "12h", "2 days"])("accepts %s", (value) => {
      expect(validateEnv({ ...required, [name]: value })).toMatchObject({ [name]: value });
    });

    it.each(["", "soon", "7 fortnights", "0", "-1d"])('rejects "%s"', (value) => {
      expect(() => validateEnv({ ...required, [name]: value })).toThrow(name);
    });
  });
});
