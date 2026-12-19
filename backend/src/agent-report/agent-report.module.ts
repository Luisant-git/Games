import { Module } from '@nestjs/common';
import { AgentReportController } from './agent-report.controller';
import { AgentReportService } from './agent-report.service';
@Module({
  controllers: [AgentReportController],
  providers: [AgentReportService],
})
export class AgentReportModule {}
