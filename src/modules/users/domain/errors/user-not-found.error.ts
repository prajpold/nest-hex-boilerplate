import { DomainError } from "@shared/domain/domain-error.base";

export class UserNotFoundError extends DomainError {
  override readonly kind = "not_found";

  constructor(userId: string) {
    super(`User with id "${userId}" not found`);
  }
}
