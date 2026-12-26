export interface RefreshTokenRepository {
  store(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  /**
   * Revokes a valid token and returns the id of its user, or null when the token is unknown,
   * expired or already revoked. It is one atomic step, so parallel calls cannot both succeed.
   */
  consume(tokenHash: string): Promise<{ userId: string } | null>;
  revoke(tokenHash: string): Promise<void>;
}
