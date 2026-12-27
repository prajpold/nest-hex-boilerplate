import { describe, expect, it } from "vitest";

import { validateEnv } from "./env.validation";

describe("validateEnv", () => {
  const required = {
    DB_HOST: "localhost",
    DB_USERNAME: "postgres",
    DB_PASSWORD: "postgres",
    DB_NAME: "test",
    REDIS_HOST: "localhost",
    JWT_SECRET: "a-secret-that-has-at-least-32-characters",
  };

  it("uses the default token lifetimes", () => {
    expect(validateEnv(required)).toMatchObject({
      JWT_ACCESS_EXPIRES_IN: "15m",
      JWT_REFRESH_EXPIRES_IN: "7d",
    });
  });

  it("uses the default log level", () => {
    expect(validateEnv(required)).toMatchObject({ LOG_LEVEL: "info" });
  });

  it("uses the default HTTP protection", () => {
    expect(validateEnv(required)).toMatchObject({
      CORS_ORIGINS: "",
      THROTTLE_TTL_SECONDS: 60,
      THROTTLE_LIMIT: 100,
      TRUST_PROXY_HOPS: 0,
    });
  });

  it("uses the default Redis port and no password", () => {
    expect(validateEnv(required)).toMatchObject({ REDIS_PORT: 6379, REDIS_PASSWORD: "" });
  });

  it("rejects a missing REDIS_HOST", () => {
    expect(() => validateEnv({ ...required, REDIS_HOST: undefined })).toThrow("REDIS_HOST");
  });

  it("accepts a list of origins", () => {
    const CORS_ORIGINS = "https://app.example.com, http://localhost:5173";

    expect(validateEnv({ ...required, CORS_ORIGINS })).toMatchObject({ CORS_ORIGINS });
  });

  it.each([
    ["REDIS_HOST", ""],
    ["REDIS_PORT", "0"],
    ["REDIS_PORT", "65536"],
    ["REDIS_PORT", "6379.5"],
    ["CORS_ORIGINS", "*"],
    ["CORS_ORIGINS", "https://app.example.com/"],
    ["THROTTLE_TTL_SECONDS", "0"],
    ["THROTTLE_LIMIT", "many"],
    ["TRUST_PROXY_HOPS", "-1"],
    ["LOG_LEVEL", "verbose"],
  ])("rejects %s=%s", (name, value) => {
    expect(() => validateEnv({ ...required, [name]: value })).toThrow(name);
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
