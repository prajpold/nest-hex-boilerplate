import { DataSource, In } from "typeorm";

import { PermissionOrmEntity } from "@modules/permissions/infrastructure/persistence/typeorm/permission.orm-entity";
import { RoleOrmEntity } from "@modules/permissions/infrastructure/persistence/typeorm/role.orm-entity";
import { Seeder } from "@shared/infrastructure/database/seeds/seeder.interface";

const PERMISSIONS = ["users:read", "users:create", "users:update", "users:delete"];

const ROLES: Record<string, string[]> = {
  admin: PERMISSIONS,
  viewer: ["users:read"],
  user: [],
};

export class RolesPermissionsSeeder implements Seeder {
  async run(dataSource: DataSource): Promise<void> {
    const roleNames = Object.keys(ROLES);

    await dataSource.transaction(async (manager) => {
      const permissionRepo = manager.getRepository(PermissionOrmEntity);
      const roleRepo = manager.getRepository(RoleOrmEntity);

      await permissionRepo.upsert(
        PERMISSIONS.map((name) => ({ name })),
        ["name"],
      );
      await roleRepo.upsert(
        roleNames.map((name) => ({ name })),
        ["name"],
      );

      const permissions = await permissionRepo.findBy({ name: In(PERMISSIONS) });
      const roles = await roleRepo.findBy({ name: In(roleNames) });

      for (const role of roles) {
        role.permissions = permissions.filter(({ name }) => ROLES[role.name].includes(name));
      }

      // Saving the relation adds the missing permissions and removes the additional ones.
      await roleRepo.save(roles);
    });

    console.log(`    seeded ${PERMISSIONS.length} permissions, ${roleNames.length} roles`);
  }
}
