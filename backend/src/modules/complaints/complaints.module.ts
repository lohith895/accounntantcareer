import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '@modules/audit/audit.module';
import { Complaint, ComplaintSchema } from './schemas/complaint.schema';
import { ComplaintsController } from './complaints.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Complaint.name, schema: ComplaintSchema }]),
    AuditModule,
  ],
  controllers: [ComplaintsController],
})
export class ComplaintsModule {}
