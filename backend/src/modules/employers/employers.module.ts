import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '@modules/audit/audit.module';
import { Employer, EmployerSchema } from '@modules/users/schemas/employer.schema';
import {
  EmployerContact,
  EmployerContactSchema,
} from './schemas/employer-contact.schema';
import { EmployersService } from './employers.service';
import { EmployersController } from './employers.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Employer.name, schema: EmployerSchema },
      { name: EmployerContact.name, schema: EmployerContactSchema },
    ]),
    AuditModule,
  ],
  controllers: [EmployersController],
  providers: [EmployersService],
  exports: [EmployersService],
})
export class EmployersModule {}
