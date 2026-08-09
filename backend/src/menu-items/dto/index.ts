import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateMenuItemDto {
  @ApiProperty({ example: 'Chicken Biryani' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'چکن بریانی' })
  @IsOptional()
  @IsString()
  nameUrdu?: string;

  @ApiPropertyOptional({ example: 'Aromatic basmati rice with chicken' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 350 })
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  price: number;

  @ApiProperty({ example: 'cat-pakistani' })
  @IsString()
  categoryId: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    example:
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;
}

export class UpdateMenuItemDto {
  @ApiPropertyOptional({ example: 'Chicken Biryani' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 'چکن بریانی' })
  @IsOptional()
  @IsString()
  nameUrdu?: string;

  @ApiPropertyOptional({ example: 'Aromatic basmati rice with chicken' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 350 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  price?: number;

  @ApiPropertyOptional({ example: 'cat-pakistani' })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    example:
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;
}

export class ToggleAvailabilityDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isAvailable: boolean;
}
