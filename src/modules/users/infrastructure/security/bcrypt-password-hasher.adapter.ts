import { Injectable } from "@nestjs/common";
import { compare, hash } from "bcrypt";

import { PasswordHasherPort } from "@modules/users/application/ports/password-hasher.port";

@Injectable()
export class BcryptPasswordHasher implements PasswordHasherPort {
  private readonly saltRounds = 12;
  /** A well-formed hash with the same cost as the real ones, which no known password matches. */
  private readonly dummyHash = `$2b$${this.saltRounds}$${".".repeat(53)}`;

  hash(plainPassword: string): Promise<string> {
    return hash(plainPassword, this.saltRounds);
  }

  async compare(plainPassword: string, hashedPassword: string | null): Promise<boolean> {
    const matches = await compare(plainPassword, hashedPassword ?? this.dummyHash);
    return matches && hashedPassword !== null;
  }
}
