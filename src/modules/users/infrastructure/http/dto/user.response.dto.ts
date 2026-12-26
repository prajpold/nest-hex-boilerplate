import { ApiProperty } from "@nestjs/swagger";

import { UserDto } from "@modules/users/application/dto/user.dto";

/** Documents UserDto in Swagger, so that the application layer does not depend on it. */
export class UserResponseDto implements UserDto {
  @ApiProperty({ format: "uuid", example: "0198a7d7-51c9-7000-8000-000000000000" })
  id!: string;

  @ApiProperty({ example: "user@example.com" })
  email!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;
}
