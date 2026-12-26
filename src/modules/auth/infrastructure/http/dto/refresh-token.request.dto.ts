import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString } from "class-validator";

export class RefreshTokenRequestDto {
  @ApiProperty({ example: "Zk3vS0m1Yt8qWc5Rj2xL7uHn4bPd9eGfAaQoTiVy6wE" })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
