export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface GeneratedTokens extends TokenPair {
  refreshTokenExpiresAt: Date;
}

export interface TokenGeneratorPort {
  generateTokenPair(userId: string): GeneratedTokens;
}
