import { HttpStatus, Type, applyDecorators } from "@nestjs/common";
import { ApiExtraModels, ApiResponse, ApiResponseSchemaHost, getSchemaPath } from "@nestjs/swagger";

import { PaginationMetaResponseDto } from "@shared/infrastructure/http/dto/pagination-meta.response.dto";
import { ProblemDetailsResponseDto } from "@shared/infrastructure/http/dto/problem-details.response.dto";

type Schema = ApiResponseSchemaHost["schema"];

interface DataResponseOptions {
  description: string;
  status?: HttpStatus;
}

/** Documents `{ data }` with one result, described by a DTO class or by a schema. */
export const ApiDataResponse = (
  result: Type<unknown> | Schema,
  { description, status = HttpStatus.OK }: DataResponseOptions,
) => {
  const isModel = typeof result === "function";

  return applyDecorators(
    ...(isModel ? [ApiExtraModels(result)] : []),
    ApiResponse({
      status,
      description,
      schema: {
        type: "object",
        required: ["data"],
        properties: { data: isModel ? { $ref: getSchemaPath(result) } : result },
      },
    }),
  );
};

/** Documents `{ data, meta }` with a page of results. */
export const ApiPaginatedResponse = (
  model: Type<unknown>,
  { description }: Pick<DataResponseOptions, "description">,
) =>
  applyDecorators(
    ApiExtraModels(model, PaginationMetaResponseDto),
    ApiResponse({
      status: HttpStatus.OK,
      description,
      schema: {
        type: "object",
        required: ["data", "meta"],
        properties: {
          data: { type: "array", items: { $ref: getSchemaPath(model) } },
          meta: { $ref: getSchemaPath(PaginationMetaResponseDto) },
        },
      },
    }),
  );

/** Documents `{ error }` for one status. */
export const ApiErrorResponse = (status: HttpStatus, description: string) =>
  applyDecorators(
    ApiExtraModels(ProblemDetailsResponseDto),
    ApiResponse({
      status,
      description,
      schema: {
        type: "object",
        required: ["error"],
        properties: { error: { $ref: getSchemaPath(ProblemDetailsResponseDto) } },
      },
    }),
  );
