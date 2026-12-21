import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdateUpiDetailDto {
  @ApiPropertyOptional({ example: 'Primary GPay' })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiPropertyOptional({ example: 'gpay-12193926399@okbizaxis' })
  @IsOptional()
  @IsString()
  upiId?: string;

  @ApiPropertyOptional({ example: '/uploads/qr-code.png' })
  @IsOptional()
  @IsString()
  qrCode?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
