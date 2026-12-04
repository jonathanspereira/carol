import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// Brazilian CNPJ format (numbers, dots, slash, dash) — validated for shape; checksum in service.
const CNPJ_REGEX = /^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/;

export class RegisterCompanyDto {
  @ApiProperty({ example: 'Padaria Aurora' })
  @IsString() @IsNotEmpty() @MaxLength(160)
  businessName!: string;

  @ApiProperty({ example: '00.000.000/0001-00' })
  @IsString() @Matches(CNPJ_REGEX, { message: 'CNPJ inválido' })
  cnpj!: string;

  @ApiProperty({ example: 'contato@padariaaurora.com.br' })
  @IsEmail() email!: string;

  @ApiProperty({ example: 'SenhaForte123!', minLength: 8 })
  @IsString() @MinLength(8) @MaxLength(128)
  password!: string;

  @ApiProperty({ example: 'SenhaForte123!' })
  @IsString()
  passwordConfirmation!: string;

  @ApiProperty({ example: 'Dono da empresa' })
  @IsString() @IsNotEmpty() @MaxLength(160)
  ownerName!: string;
}
