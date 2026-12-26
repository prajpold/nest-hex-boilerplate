import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";

import { TRANSACTION_RUNNER } from "@shared/application/ports/transaction-runner.port";

import { TypeOrmTransactionRunner } from "./typeorm-transaction-runner.adapter";
import { buildTypeOrmOptions } from "./typeorm.config";

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => buildTypeOrmOptions(configService),
    }),
  ],
  providers: [
    TypeOrmTransactionRunner,
    { provide: TRANSACTION_RUNNER, useExisting: TypeOrmTransactionRunner },
  ],
  exports: [TypeOrmTransactionRunner, TRANSACTION_RUNNER],
})
export class DatabaseModule {}
