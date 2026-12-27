import { Injectable } from "@nestjs/common";

import { RoleAssignerPort } from "@modules/permissions/domain/ports/role-assigner.port";
import { RoleOrmEntity } from "@modules/permissions/infrastructure/persistence/typeorm/role.orm-entity";
import { TypeOrmTransactionRunner } from "@shared/infrastructure/database/typeorm-transaction-runner.adapter";

const DEFAULT_ROLE_NAME = "user";

@Injectable()
export class TypeOrmRoleAssigner implements RoleAssignerPort {
  constructor(private readonly transactionRunner: TypeOrmTransactionRunner) {}

  async assignDefaultRole(userId: string): Promise<void> {
    const { manager } = this.transactionRunner;
    const defaultRole = await manager.findOneBy(RoleOrmEntity, { name: DEFAULT_ROLE_NAME });

    if (!defaultRole) {
      throw new Error(`Default role "${DEFAULT_ROLE_NAME}" not found — did you run seeds?`);
    }

    await manager
      .createQueryBuilder()
      .insert()
      .into("user_roles")
      .values({ user_id: userId, role_id: defaultRole.id })
      .execute();
  }
}
