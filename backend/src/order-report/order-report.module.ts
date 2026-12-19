import { Module } from '@nestjs/common';
import { OrderReportController } from './order-report.controller';
import { OrderReportService } from './order-report.service';
@Module({
  controllers: [OrderReportController],
  providers: [OrderReportService],
})
export class OrderReportModule {}
