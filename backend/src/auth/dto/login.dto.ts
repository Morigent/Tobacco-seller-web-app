import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: 'Email, ID Sales, atau No. HP wajib diisi.' })
  identifier: string;

  @IsString()
  @IsNotEmpty({ message: 'Kata sandi wajib diisi.' })
  password: string;

  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
