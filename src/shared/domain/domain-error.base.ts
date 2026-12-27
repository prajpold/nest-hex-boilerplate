/** Says what went wrong without naming a transport. The HTTP filter maps it to a status. */
export type DomainErrorKind = "validation" | "unauthorized" | "not_found" | "conflict";

export abstract class DomainError extends Error {
  readonly kind: DomainErrorKind = "validation";

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
  }
}
