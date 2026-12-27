export const CACHE = Symbol("CACHE");

/**
 * A cache that all instances of the application share. It never fails an operation: when it is not
 * available, it behaves like an empty cache.
 */
export interface Cache {
  /**
   * Returns undefined when there is no value, so a cached null stays distinguishable. Values are
   * stored as JSON, so for example a Date comes back as a string.
   */
  get<T>(key: string): Promise<T | undefined>;
  /** The lifetime is a positive whole number of seconds. */
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}
