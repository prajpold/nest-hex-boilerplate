import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUniqueRefreshTokenHash1798328829084 implements MigrationInterface {
  name = "AddUniqueRefreshTokenHash1798328829084";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Identical tokens may exist and no endpoint could use them so far. down() cannot restore them.
    await queryRunner.query(`DELETE FROM "refresh_tokens"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_c25bc63d248ca90e8dcc1d92d0" ON "refresh_tokens"  ("tokenHash") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_c25bc63d248ca90e8dcc1d92d0"`);
  }
}
