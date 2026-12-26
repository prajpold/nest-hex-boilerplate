import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JwtTokenGenerator } from "./jwt-token-generator.adapter";

describe("JwtTokenGenerator", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");
  const jwtService = new JwtService({ secret: "a-secret-that-has-at-least-32-characters" });

  const createGenerator = (jwtRefreshExpiresIn: string) =>
    new JwtTokenGenerator(
      jwtService,
      new ConfigService({ auth: { jwtAccessExpiresIn: "15m", jwtRefreshExpiresIn } }),
    );

  beforeEach(() => {
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("issues an access token for the user with the configured lifetime", () => {
    const { accessToken } = createGenerator("7d").generateTokenPair("user-1");
    const payload = jwtService.verify<{ sub: string; iat: number; exp: number }>(accessToken);

    expect(payload.sub).toBe("user-1");
    expect(payload.exp - payload.iat).toBe(15 * 60);
  });

  it("issues a different opaque refresh token of 32 bytes every time", () => {
    const generator = createGenerator("7d");
    const first = generator.generateTokenPair("user-1").refreshToken;
    const second = generator.generateTokenPair("user-1").refreshToken;

    expect(Buffer.from(first, "base64url")).toHaveLength(32);
    expect(first).not.toBe(second);
    expect(() => jwtService.verify(first)).toThrow();
  });

  it.each([
    ["7d", "2026-01-08T00:00:00.000Z"],
    ["12h", "2026-01-01T12:00:00.000Z"],
  ])("computes the refresh expiry from the lifetime %s", (lifetime, expected) => {
    const { refreshTokenExpiresAt } = createGenerator(lifetime).generateTokenPair("user-1");

    expect(refreshTokenExpiresAt.toISOString()).toBe(expected);
  });
});
