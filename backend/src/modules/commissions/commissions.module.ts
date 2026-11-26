import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '@modules/audit/audit.module';
import { SettingsModule } from '@modules/settings/settings.module';
import { HrProfile, HrProfileSchema } from '@modules/users/schemas/hr-profile.schema';
import { HrCommission, HrCommissionSchema } from './schemas/hr-commission.schema';
import {
  CommissionTransaction,
  CommissionTransactionSchema,
} from './schemas/commission-transaction.schema';
import { PayoutBatch, PayoutBatchSchema } from './schemas/payout-batch.schema';
import { LedgerEntry, LedgerEntrySchema } from './schemas/ledger-entry.schema';
import { CommissionsService } from './commissions.service';
import { CommissionsController } from './commissions.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HrCommission.name, schema: HrCommissionSchema },
      { name: CommissionTransaction.name, schema: CommissionTransactionSchema },
      { name: PayoutBatch.name, schema: PayoutBatchSchema },
      { name: LedgerEntry.name, schema: LedgerEntrySchema },
      { name: HrProfile.name, schema: HrProfileSchema },
    ]),
    SettingsModule,
    AuditModule,
  ],
  controllers: [CommissionsController],
  providers: [CommissionsService],
  exports: [CommissionsService],
})
export class CommissionsModule {}
