import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import type { JwtSignOptions } from "@nestjs/jwt";
import { randomBytes } from "crypto";

import {
  GeneratedTokens,
  TokenGeneratorPort,
} from "@modules/auth/application/ports/token-generator.port";
import { parseLifetime } from "@shared/config/lifetime";

const REFRESH_TOKEN_BYTES = 32;

@Injectable()
export class JwtTokenGenerator implements TokenGeneratorPort {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  generateTokenPair(userId: string): GeneratedTokens {
    const accessToken = this.jwtService.sign(
      { sub: userId },
      {
        expiresIn:
          this.configService.getOrThrow<JwtSignOptions["expiresIn"]>("auth.jwtAccessExpiresIn"),
      },
    );

    // Not a JWT, so it can never pass as an access token.
    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString("base64url");

    return { accessToken, refreshToken, refreshTokenExpiresAt: this.refreshTokenExpiry() };
  }

  private refreshTokenExpiry(): Date {
    const value = this.configService.getOrThrow<string>("auth.jwtRefreshExpiresIn");
    const lifetime = parseLifetime(value);

    if (lifetime === null) {
      throw new Error(`Invalid refresh token lifetime: "${value}"`);
    }

    return new Date(Date.now() + lifetime);
  }
}
