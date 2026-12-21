import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { UpiDetailsController } from './upi-details.controller';
import { UpiDetailsService } from './upi-details.service';

@Module({
  imports: [PrismaModule],
  controllers: [UpiDetailsController],
  providers: [UpiDetailsService],
})
export class UpiDetailsModule {}
