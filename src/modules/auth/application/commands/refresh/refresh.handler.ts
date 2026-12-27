import { Inject } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";

import { TokenPair } from "@modules/auth/application/ports/token-generator.port";
import {
  TokenIssuer,
  hashRefreshToken,
} from "@modules/auth/application/services/token-issuer.service";
import { REFRESH_TOKEN_REPOSITORY } from "@modules/auth/auth.tokens";
import { InvalidRefreshTokenError } from "@modules/auth/domain/errors/invalid-refresh-token.error";
import { type RefreshTokenRepository } from "@modules/auth/domain/ports/refresh-token.repository";
import { type UserRepository } from "@modules/users/domain/ports/user.repository";
import { USER_REPOSITORY } from "@modules/users/users.tokens";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "@shared/application/ports/transaction-runner.port";

import { RefreshCommand } from "./refresh.command";

@CommandHandler(RefreshCommand)
export class RefreshHandler implements ICommandHandler<RefreshCommand> {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
    @Inject(TRANSACTION_RUNNER) private readonly transactionRunner: TransactionRunner,
    private readonly tokenIssuer: TokenIssuer,
  ) {}

  execute({ refreshToken }: RefreshCommand): Promise<TokenPair> {
    return this.transactionRunner.run(async () => {
      const consumed = await this.refreshTokenRepository.consume(hashRefreshToken(refreshToken));
      const user = consumed && (await this.userRepository.findById(consumed.userId));

      if (!user?.active) {
        throw new InvalidRefreshTokenError();
      }

      return this.tokenIssuer.issue(user.userId.toString());
    });
  }
}
