import { ApiProperty } from "@nestjs/swagger";

import { PaginationMeta } from "@shared/kernel/api-response";

export class PaginationMetaResponseDto implements PaginationMeta {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 1 })
  totalItems!: number;

  @ApiProperty({ example: 1 })
  totalPages!: number;
}
