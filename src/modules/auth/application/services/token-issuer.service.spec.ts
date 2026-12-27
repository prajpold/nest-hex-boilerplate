import { describe, expect, it, vi } from "vitest";

import { RefreshTokenRepository } from "@modules/auth/domain/ports/refresh-token.repository";

import { TokenIssuer, hashRefreshToken } from "./token-issuer.service";

describe("TokenIssuer", () => {
  it("stores only the hash with the expiry of the generator and returns the pair", async () => {
    const refreshTokenExpiresAt = new Date("2026-01-08T00:00:00.000Z");
    const store = vi.fn<RefreshTokenRepository["store"]>().mockResolvedValue(undefined);
    const issuer = new TokenIssuer(
      {
        generateTokenPair: () => ({
          accessToken: "access",
          refreshToken: "refresh",
          refreshTokenExpiresAt,
        }),
      },
      { store } as unknown as RefreshTokenRepository,
    );

    const tokens = await issuer.issue("user-1");

    expect(tokens).toEqual({ accessToken: "access", refreshToken: "refresh" });
    expect(store).toHaveBeenCalledExactlyOnceWith(
      "user-1",
      hashRefreshToken("refresh"),
      refreshTokenExpiresAt,
    );
    expect(hashRefreshToken("refresh")).not.toContain("refresh");
  });
});
