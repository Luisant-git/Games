import { Module } from '@nestjs/common';
import { SummaryReportController } from './summary-report.controller';
import { SummaryReportService } from './summary-report.service';
@Module({
  controllers: [SummaryReportController],
  providers: [SummaryReportService],
})
export class SummaryReportModule {}
