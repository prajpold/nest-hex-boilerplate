import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "async_hooks";
import { DataSource, EntityManager } from "typeorm";

import { TransactionRunner } from "@shared/application/ports/transaction-runner.port";

@Injectable()
export class TypeOrmTransactionRunner implements TransactionRunner {
  private readonly context = new AsyncLocalStorage<EntityManager>();

  constructor(private readonly dataSource: DataSource) {}

  /** The manager of the current transaction, or the default one outside of a transaction. */
  get manager(): EntityManager {
    return this.context.getStore() ?? this.dataSource.manager;
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    if (this.context.getStore()) {
      return work();
    }

    return this.dataSource.transaction((manager) => this.context.run(manager, work));
  }
}
