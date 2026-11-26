import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { Model, Types } from 'mongoose';
import {
  ALL_ADMIN_PERMISSIONS,
  AdminPermission,
  Role,
} from '@common/constants/roles';
import { encryptField } from '@common/utils/encryption.util';
import { SettingsService } from '@modules/settings/settings.service';
import { UsersService } from '@modules/users/users.service';
import { CalendarService } from '@modules/calendar/calendar.service';
import { AssessmentsService } from '@modules/assessments/assessments.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import {
  ApplicantEntitlement,
  ApplicantEntitlementDocument,
} from '@modules/payments/schemas/applicant-entitlement.schema';
import {
  PaymentOrder,
  PaymentOrderDocument,
} from '@modules/payments/schemas/payment-order.schema';
import { AppModule } from './app.module';

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed in NODE_ENV=production');
  }

  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const configService = app.get(ConfigService);
    const settingsService = app.get(SettingsService);
    const usersService = app.get(UsersService);
    const calendarService = app.get(CalendarService);
    const assessmentsService = app.get(AssessmentsService);
    const notificationsService = app.get(NotificationsService);

    const applicantModel = app.get<Model<ApplicantProfileDocument>>(
      getModelToken(ApplicantProfile.name),
    );
    const employerModel = app.get<Model<EmployerDocument>>(
      getModelToken(Employer.name),
    );
    const hrModel = app.get<Model<HrProfileDocument>>(
      getModelToken(HrProfile.name),
    );
    const entitlementModel = app.get<Model<ApplicantEntitlementDocument>>(
      getModelToken(ApplicantEntitlement.name),
    );
    const paymentOrderModel = app.get<Model<PaymentOrderDocument>>(
      getModelToken(PaymentOrder.name),
    );

    await settingsService.seedDefaults();
    await calendarService.seed2026To2027();
    await assessmentsService.seedCategories();
    await notificationsService.seedTemplates();

    const aesKey = configService.getOrThrow<string>('AES_ENCRYPTION_KEY');
    const adminEmail =
      process.env.ADMIN_SEED_EMAIL || 'admin@example.com';
    const adminPassword =
      process.env.ADMIN_SEED_PASSWORD || 'Password@123';
    const adminHash = await argon2.hash(adminPassword);
    const demoHash = await argon2.hash('Password@123');

    const summary: Array<{ email: string; role: string; state: string }> = [];

    // 1. Super Admin
    let superAdmin = await usersService.findByEmail(adminEmail);
    if (!superAdmin) {
      const created = await usersService.createUserWithProfile({
        email: adminEmail,
        passwordHash: adminHash,
        role: Role.ADMIN,
        fullName: 'Super Administrator',
        phone: '9000000401',
        permissions: ['*', ...ALL_ADMIN_PERMISSIONS],
        status: 'ACTIVE',
      });
      superAdmin = created.user;
    }
    summary.push({
      email: superAdmin.email,
      role: Role.ADMIN,
      state: 'ACTIVE (ALL_ADMIN_PERMISSIONS)',
    });

    // 2. Finance Admin
    const financeEmail = 'finance.admin@example.com';
    if (!(await usersService.findByEmail(financeEmail))) {
      await usersService.createUserWithProfile({
        email: financeEmail,
        passwordHash: demoHash,
        role: Role.ADMIN,
        fullName: 'Kiran Finance',
        phone: '9000000402',
        permissions: [
          AdminPermission.FINANCE_APPROVE,
          AdminPermission.FINANCE_REFUND,
          AdminPermission.AUDIT_READ,
        ],
        status: 'ACTIVE',
      });
    }
    summary.push({
      email: financeEmail,
      role: Role.ADMIN,
      state: 'ACTIVE (finance.approve, finance.refund, audit.read)',
    });

    // 3. Applicant 1 — Anil Varma (Entitled)
    const anilEmail = 'anil.applicant@example.com';
    let anilUser = await usersService.findByEmail(anilEmail);
    if (!anilUser) {
      const created = await usersService.createUserWithProfile({
        email: anilEmail,
        passwordHash: demoHash,
        role: Role.APPLICANT,
        fullName: 'Anil Varma',
        phone: '9000000101',
        status: 'ACTIVE',
      });
      anilUser = created.user;
    }
    const anilProfile = await applicantModel
      .findOneAndUpdate(
        { userId: anilUser._id },
        {
          $set: {
            isEntitled: true,
            entitlementPaidAt: new Date(),
            entitlementValidUntil: new Date(Date.now() + 180 * 86400_000),
            highestQualification: 'CA Inter',
            totalExperienceYears: 3,
            currentDistrict: 'Vijayawada',
            currentCity: 'Vijayawada',
          },
        },
        { new: true },
      )
      .exec();
    if (anilProfile) {
      const existingEnt = await entitlementModel
        .findOne({ applicantId: anilProfile._id, status: 'ACTIVE' })
        .exec();
      if (!existingEnt) {
        const order = await paymentOrderModel.create({
          applicantId: anilProfile._id,
          orderId: `seed_order_${String(anilProfile._id)}`,
          amountPaise: 29900,
          currency: 'INR',
          receipt: `seed_rcpt_${String(anilProfile._id)}`,
          status: 'PAID',
        });
        await entitlementModel.create({
          applicantId: anilProfile._id,
          paymentOrderId: order._id,
          validFrom: new Date(),
          validUntil: new Date(Date.now() + 180 * 86400_000),
          status: 'ACTIVE',
        });
      }
    }
    summary.push({
      email: anilEmail,
      role: Role.APPLICANT,
      state: 'ENTITLED (CA Inter, 3 yrs, Vijayawada)',
    });

    // 4. Applicant 2 — Sravani Reddy (Not Entitled)
    const sravaniEmail = 'sravani.applicant@example.com';
    let sravaniUser = await usersService.findByEmail(sravaniEmail);
    if (!sravaniUser) {
      const created = await usersService.createUserWithProfile({
        email: sravaniEmail,
        passwordHash: demoHash,
        role: Role.APPLICANT,
        fullName: 'Sravani Reddy',
        phone: '9000000102',
        status: 'ACTIVE',
      });
      sravaniUser = created.user;
    }
    await applicantModel
      .updateOne(
        { userId: sravaniUser._id },
        {
          $set: {
            isEntitled: false,
            highestQualification: 'B.Com',
            totalExperienceYears: 0,
            currentDistrict: 'Guntur',
            currentCity: 'Guntur',
          },
        },
      )
      .exec();
    summary.push({
      email: sravaniEmail,
      role: Role.APPLICANT,
      state: 'UNPAID (B.Com, 0 yrs, Guntur)',
    });

    // 5. Employer 1 — Srinivasa Rao (Sri Krishna Manufacturing)
    const srinivasEmail = 'srinivas.employer@example.com';
    let srinivasUser = await usersService.findByEmail(srinivasEmail);
    if (!srinivasUser) {
      const created = await usersService.createUserWithProfile({
        email: srinivasEmail,
        passwordHash: demoHash,
        role: Role.EMPLOYER,
        fullName: 'Srinivasa Rao',
        phone: '9000000201',
        status: 'ACTIVE',
      });
      srinivasUser = created.user;
    }
    await employerModel
      .updateOne(
        { userId: srinivasUser._id },
        {
          $set: {
            organizationName: 'Sri Krishna Manufacturing',
            tradeName: 'Sri Krishna Manufacturing',
            gstNumber: '37AABCS1429B1Z1',
            isVerified: true,
            verificationStatus: 'VERIFIED',
          },
        },
      )
      .exec();
    summary.push({
      email: srinivasEmail,
      role: Role.EMPLOYER,
      state: 'VERIFIED (Sri Krishna Manufacturing)',
    });

    // 6. Employer 2 — Lakshmi Prasad (Prasad Textiles)
    const lakshmiEmail = 'lakshmi.employer@example.com';
    let lakshmiUser = await usersService.findByEmail(lakshmiEmail);
    if (!lakshmiUser) {
      const created = await usersService.createUserWithProfile({
        email: lakshmiEmail,
        passwordHash: demoHash,
        role: Role.EMPLOYER,
        fullName: 'Lakshmi Prasad',
        phone: '9000000202',
        status: 'ACTIVE',
      });
      lakshmiUser = created.user;
    }
    await employerModel
      .updateOne(
        { userId: lakshmiUser._id },
        {
          $set: {
            organizationName: 'Prasad Textiles',
            tradeName: 'Prasad Textiles',
            gstNumber: '37AAACP9876K1Z2',
            isVerified: true,
            verificationStatus: 'VERIFIED',
          },
        },
      )
      .exec();
    summary.push({
      email: lakshmiEmail,
      role: Role.EMPLOYER,
      state: 'VERIFIED (Prasad Textiles)',
    });

    // 7. HR 1 — Ramesh Kumar K (APPROVED, encrypted bank & PAN)
    const rameshEmail = 'ramesh.hr@example.com';
    let rameshUser = await usersService.findByEmail(rameshEmail);
    if (!rameshUser) {
      const created = await usersService.createUserWithProfile({
        email: rameshEmail,
        passwordHash: demoHash,
        role: Role.HR_RECRUITER,
        fullName: 'Ramesh Kumar K',
        phone: '9000000301',
        status: 'ACTIVE',
      });
      rameshUser = created.user;
    }
    await hrModel
      .updateOne(
        { userId: rameshUser._id },
        {
          $set: {
            approvalStatus: 'APPROVED',
            approvedAt: new Date(),
            isAvailableNow: true,
            bankAccountName: 'Ramesh Kumar K',
            bankAccountNumberEnc: encryptField('000000000001', aesKey),
            bankAccountNumberLast4: '0001',
            bankIfsc: 'TEST0000001',
            panNumberEnc: encryptField('ABCDE1234F', aesKey),
            panNumberLast4: '234F',
          },
        },
      )
      .exec();
    summary.push({
      email: rameshEmail,
      role: Role.HR_RECRUITER,
      state: 'APPROVED (available, bank/PAN encrypted)',
    });

    // 8. HR 2 — Divya Teja (PENDING)
    const divyaEmail = 'divya.hr@example.com';
    let divyaUser = await usersService.findByEmail(divyaEmail);
    if (!divyaUser) {
      const created = await usersService.createUserWithProfile({
        email: divyaEmail,
        passwordHash: demoHash,
        role: Role.HR_RECRUITER,
        fullName: 'Divya Teja',
        phone: '9000000302',
        status: 'ACTIVE',
      });
      divyaUser = created.user;
    }
    await hrModel
      .updateOne(
        { userId: divyaUser._id },
        {
          $set: {
            approvalStatus: 'PENDING',
            isAvailableNow: true,
          },
        },
      )
      .exec();
    summary.push({
      email: divyaEmail,
      role: Role.HR_RECRUITER,
      state: 'PENDING approval',
    });

    logger.log(`Seeded ${summary.length} accounts (Types=${Boolean(Types)})`);
    console.table(summary);
  } finally {
    await app.close();
  }
}

void seed();
