import { Inject } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";

import { hashRefreshToken } from "@modules/auth/application/services/token-issuer.service";
import { REFRESH_TOKEN_REPOSITORY } from "@modules/auth/auth.tokens";
import { type RefreshTokenRepository } from "@modules/auth/domain/ports/refresh-token.repository";

import { LogoutCommand } from "./logout.command";

@CommandHandler(LogoutCommand)
export class LogoutHandler implements ICommandHandler<LogoutCommand> {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
  ) {}

  /** Does not report an unknown token, so the answer does not reveal whether it existed. */
  async execute({ refreshToken }: LogoutCommand): Promise<void> {
    await this.refreshTokenRepository.revoke(hashRefreshToken(refreshToken));
  }
}
