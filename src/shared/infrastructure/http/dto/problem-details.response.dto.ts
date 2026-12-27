import { ApiProperty } from "@nestjs/swagger";

import { ProblemDetails } from "@shared/kernel/api-response";

export class ProblemDetailsResponseDto implements ProblemDetails {
  @ApiProperty({ example: "about:blank" })
  type!: string;

  @ApiProperty({ example: "BadRequestException" })
  title!: string;

  @ApiProperty({ example: 400 })
  status!: number;

  @ApiProperty({ example: "email must be an email" })
  detail!: string;

  @ApiProperty({ example: "/api/users" })
  instance!: string;
}
