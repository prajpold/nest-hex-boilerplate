import { Inject, Injectable } from "@nestjs/common";
import { createHash } from "crypto";

import {
  type TokenGeneratorPort,
  TokenPair,
} from "@modules/auth/application/ports/token-generator.port";
import { REFRESH_TOKEN_REPOSITORY, TOKEN_GENERATOR } from "@modules/auth/auth.tokens";
import { type RefreshTokenRepository } from "@modules/auth/domain/ports/refresh-token.repository";

/** Only the hash is stored, so a leaked database does not contain usable refresh tokens. */
export const hashRefreshToken = (refreshToken: string): string =>
  createHash("sha256").update(refreshToken).digest("hex");

@Injectable()
export class TokenIssuer {
  constructor(
    @Inject(TOKEN_GENERATOR) private readonly tokenGenerator: TokenGeneratorPort,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
  ) {}

  /** Creates a pair of tokens for the user and stores the hash of the refresh token. */
  async issue(userId: string): Promise<TokenPair> {
    const { accessToken, refreshToken, refreshTokenExpiresAt } =
      this.tokenGenerator.generateTokenPair(userId);

    await this.refreshTokenRepository.store(
      userId,
      hashRefreshToken(refreshToken),
      refreshTokenExpiresAt,
    );

    return { accessToken, refreshToken };
  }
}
