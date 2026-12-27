import { DomainError } from "@shared/domain/domain-error.base";

export class InvalidRefreshTokenError extends DomainError {
  override readonly kind = "unauthorized";

  constructor() {
    super("Refresh token is invalid or expired");
  }
}
