import { ApiProperty } from "@nestjs/swagger";

import { TokenPair } from "@modules/auth/application/ports/token-generator.port";

export class TokenPairResponseDto implements TokenPair {
  @ApiProperty({ example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." })
  accessToken!: string;

  @ApiProperty({ example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." })
  refreshToken!: string;
}
