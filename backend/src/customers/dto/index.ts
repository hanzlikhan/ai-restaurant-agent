import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class CreateCustomerDto {
  @ApiProperty({ example: 'Ahmed Khan' })
  @IsString()
  name: string;

  @ApiProperty({ example: '03001234567' })
  @IsString()
  phone: string;

  @ApiPropertyOptional({ example: 'House 5, Street 10, Gulberg, Lahore' })
  @IsOptional()
  @IsString()
  address?: string;
}

export class UpdateCustomerDto {
  @ApiPropertyOptional({ example: 'Ahmed Khan' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: '03001234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'House 5, Street 10, Gulberg, Lahore' })
  @IsOptional()
  @IsString()
  address?: string;
}
