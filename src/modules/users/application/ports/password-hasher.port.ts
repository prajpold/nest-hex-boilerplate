export interface PasswordHasherPort {
  hash(plainPassword: string): Promise<string>;
  /** Without a hash the result is false, but it takes as long as for a real hash. */
  compare(plainPassword: string, hashedPassword: string | null): Promise<boolean>;
}
