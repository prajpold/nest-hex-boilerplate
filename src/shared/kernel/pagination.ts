import { PaginationMeta } from "./api-response";

export class PaginationParams {
  constructor(
    public readonly page: number = 1,
    public readonly limit: number = 20,
  ) {}

  get skip(): number {
    return (this.page - 1) * this.limit;
  }
}

/** A page of items. The response envelope recognizes this class, not the names of its fields. */
export class PaginatedResult<T> {
  constructor(
    public readonly items: T[],
    public readonly meta: PaginationMeta,
  ) {}
}

export function buildPaginatedResult<T>(
  items: T[],
  totalItems: number,
  params: PaginationParams,
): PaginatedResult<T> {
  return new PaginatedResult(items, {
    page: params.page,
    limit: params.limit,
    totalItems,
    totalPages: Math.ceil(totalItems / params.limit),
  });
}
