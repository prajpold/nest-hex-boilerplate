import { DomainError } from "@shared/domain/domain-error.base";

export class UserAlreadyExistsError extends DomainError {
  override readonly kind = "conflict";

  constructor(email: string) {
    super(`User with email "${email}" already exists`);
  }
}
