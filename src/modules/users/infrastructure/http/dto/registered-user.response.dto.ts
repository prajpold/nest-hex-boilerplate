import { ApiProperty } from "@nestjs/swagger";

export class RegisteredUserResponseDto {
  @ApiProperty({ format: "uuid", example: "0198a7d7-51c9-7000-8000-000000000000" })
  id!: string;
}
