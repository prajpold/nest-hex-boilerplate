import { Inject } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";

import { TokenPair } from "@modules/auth/application/ports/token-generator.port";
import { TokenIssuer } from "@modules/auth/application/services/token-issuer.service";
import { InvalidCredentialsError } from "@modules/auth/domain/errors/invalid-credentials.error";
import { type PasswordHasherPort } from "@modules/users/application/ports/password-hasher.port";
import { type UserRepository } from "@modules/users/domain/ports/user.repository";
import { Email } from "@modules/users/domain/value-objects/email.vo";
import { PASSWORD_HASHER, USER_REPOSITORY } from "@modules/users/users.tokens";

import { LoginCommand } from "./login.command";

@CommandHandler(LoginCommand)
export class LoginHandler implements ICommandHandler<LoginCommand> {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasherPort,
    private readonly tokenIssuer: TokenIssuer,
  ) {}

  async execute(command: LoginCommand): Promise<TokenPair> {
    const email = Email.create(command.email);
    const user = await this.userRepository.findByEmail(email);

    if (!user) {
      throw new InvalidCredentialsError();
    }

    const isValid = await this.passwordHasher.compare(
      command.plainPassword,
      user.hashedPassword.toString(),
    );

    // The same error for an inactive user, so the answer does not reveal the state of the account.
    if (!isValid || !user.active) {
      throw new InvalidCredentialsError();
    }

    return this.tokenIssuer.issue(user.userId.toString());
  }
}
