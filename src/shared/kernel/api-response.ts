/** The body of every successful JSON response. */
export interface ApiResponse<D> {
  data: D;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedApiResponse<D> extends ApiResponse<D[]> {
  meta: PaginationMeta;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
}

/** The body of every failed request. */
export interface ApiErrorResponse {
  error: ProblemDetails;
}
