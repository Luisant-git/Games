import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateUpiDetailDto {
  @ApiPropertyOptional({ example: 'Primary GPay' })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiProperty({ example: 'gpay-12193926399@okbizaxis' })
  @IsString()
  @IsNotEmpty()
  upiId: string;

  @ApiPropertyOptional({ example: '/uploads/qr-code.png' })
  @IsOptional()
  @IsString()
  qrCode?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
