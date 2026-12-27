export const TRANSACTION_RUNNER = Symbol("TRANSACTION_RUNNER");

export interface TransactionRunner {
  /**
   * Runs the work in one database transaction: it commits when the work resolves and rolls back
   * when it rejects. A nested call joins the outer transaction.
   */
  run<T>(work: () => Promise<T>): Promise<T>;
}
