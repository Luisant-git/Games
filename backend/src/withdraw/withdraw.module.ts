import { Module } from '@nestjs/common';
import { WithdrawService } from './withdraw.service';
import { WithdrawController } from './withdraw.controller';
import { SettingsService } from '../settings/settings.service';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [EmailModule],
  controllers: [WithdrawController],
  providers: [WithdrawService, SettingsService],
  exports: [WithdrawService],
})
export class WithdrawModule {}