import { Injectable } from "@nestjs/common";
import { QueryFailedError, Repository } from "typeorm";

import { UserAlreadyExistsError } from "@modules/users/domain/errors/user-already-exists.error";
import { User } from "@modules/users/domain/models/user.aggregate";
import { UserRepository } from "@modules/users/domain/ports/user.repository";
import { Email } from "@modules/users/domain/value-objects/email.vo";
import { TypeOrmTransactionRunner } from "@shared/infrastructure/database/typeorm-transaction-runner.adapter";
import { PaginationParams } from "@shared/kernel/pagination";

import { UserMapper } from "./user.mapper";
import { UserOrmEntity } from "./user.orm-entity";

/** SQLSTATE of PostgreSQL */
const UNIQUE_VIOLATION = "23505";

@Injectable()
export class UserTypeOrmRepository implements UserRepository {
  constructor(private readonly transactionRunner: TypeOrmTransactionRunner) {}

  private get repo(): Repository<UserOrmEntity> {
    return this.transactionRunner.manager.getRepository(UserOrmEntity);
  }

  async save(user: User): Promise<void> {
    try {
      await this.repo.save(UserMapper.toOrm(user));
    } catch (error) {
      if (this.isEmailTaken(error)) {
        throw new UserAlreadyExistsError(user.userEmail.toString());
      }
      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const found = await this.repo.findOne({ where: { id } });
    return found ? UserMapper.toDomain(found) : null;
  }

  async findByEmail(email: Email): Promise<User | null> {
    const found = await this.repo.findOne({ where: { email: email.toString() } });
    return found ? UserMapper.toDomain(found) : null;
  }

  async findAll(params: PaginationParams): Promise<{ users: User[]; total: number }> {
    const [rows, total] = await this.repo.findAndCount({
      skip: params.skip,
      take: params.limit,
      order: { createdAt: "DESC" },
    });

    return { users: rows.map((row) => UserMapper.toDomain(row)), total };
  }

  private isEmailTaken(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const { code, constraint } = error.driverError as { code?: string; constraint?: string };
    const emailConstraint = this.repo.metadata.uniques.find(({ columns }) =>
      columns.some(({ propertyName }) => propertyName === "email"),
    );

    return code === UNIQUE_VIOLATION && constraint === emailConstraint?.name;
  }
}
