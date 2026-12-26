import { ApiProperty } from "@nestjs/swagger";

import { TokenPair } from "@modules/auth/application/ports/token-generator.port";

export class TokenPairResponseDto implements TokenPair {
  @ApiProperty({ example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." })
  accessToken!: string;

  @ApiProperty({ example: "Zk3vS0m1Yt8qWc5Rj2xL7uHn4bPd9eGfAaQoTiVy6wE" })
  refreshToken!: string;
}
