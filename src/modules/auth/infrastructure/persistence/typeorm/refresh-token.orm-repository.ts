import { Injectable } from "@nestjs/common";
import { MoreThan, Repository } from "typeorm";

import { RefreshTokenRepository } from "@modules/auth/domain/ports/refresh-token.repository";
import { TypeOrmTransactionRunner } from "@shared/infrastructure/database/typeorm-transaction-runner.adapter";

import { RefreshTokenOrmEntity } from "./refresh-token.orm-entity";

@Injectable()
export class RefreshTokenTypeOrmRepository implements RefreshTokenRepository {
  constructor(private readonly transactionRunner: TypeOrmTransactionRunner) {}

  private get repo(): Repository<RefreshTokenOrmEntity> {
    return this.transactionRunner.manager.getRepository(RefreshTokenOrmEntity);
  }

  async store(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.repo.save({ userId, tokenHash, expiresAt, revoked: false });
  }

  async consume(tokenHash: string): Promise<{ userId: string } | null> {
    const result = await this.repo
      .createQueryBuilder()
      .update()
      .set({ revoked: true })
      .where({ tokenHash, revoked: false, expiresAt: MoreThan(new Date()) })
      .returning(["userId"])
      .execute();
    const [consumed] = result.raw as { userId: string }[];

    return consumed ? { userId: consumed.userId } : null;
  }

  async revoke(tokenHash: string): Promise<void> {
    await this.repo.update({ tokenHash }, { revoked: true });
  }
}
