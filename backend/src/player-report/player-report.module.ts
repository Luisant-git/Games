import { Module } from '@nestjs/common';
import { PlayerReportController } from './player-report.controller';
import { PlayerReportService } from './player-report.service';
@Module({
  controllers: [PlayerReportController],
  providers: [PlayerReportService],
})
export class PlayerReportModule {}
