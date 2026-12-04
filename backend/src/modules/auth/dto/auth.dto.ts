import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength, Matches } from 'class-validator'; import { ApiProperty } from '@nestjs/swagger';
const CNPJ_REGEX = /^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/;
export class RegisterCompanyDto { @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(160) businessName!: string; @ApiProperty() @IsString() @Matches(CNPJ_REGEX, { message: 'CNPJ inválido' }) cnpj!: string; @ApiProperty() @IsEmail() email!: string; @ApiProperty({ minLength: 8 }) @IsString() @MinLength(8) @MaxLength(128) password!: string; @ApiProperty() @IsString() passwordConfirmation!: string; @ApiProperty() @IsString() @IsNotEmpty() ownerName!: string; }
export class LoginDto { @ApiProperty() @IsEmail() email!: string; @ApiProperty() @IsString() @IsNotEmpty() password!: string; }
export class ForgotPasswordDto { @ApiProperty() @IsEmail() email!: string; }
export class ResetPasswordDto { @ApiProperty() @IsString() token!: string; @ApiProperty({ minLength: 8 }) @IsString() @MinLength(8) password!: string; @ApiProperty() @IsString() passwordConfirmation!: string; }
