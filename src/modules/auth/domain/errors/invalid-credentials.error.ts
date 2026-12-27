import { DomainError } from "@shared/domain/domain-error.base";

export class InvalidCredentialsError extends DomainError {
  override readonly kind = "unauthorized";

  constructor() {
    super("Invalid email or password");
  }
}
