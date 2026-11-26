import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ALL_ADMIN_PERMISSIONS, AuthenticatedUser, Role } from '@common/constants/roles';
import { AllocationService } from '@modules/allocation/allocation.service';
import { ApplicationsService } from '@modules/applications/applications.service';
import {
  Application,
  ApplicationDocument,
  ApplicationStatus,
} from '@modules/applications/schemas/application.schema';
import { InterviewsService } from '@modules/interviews/interviews.service';
import {
  Interview,
  InterviewDocument,
} from '@modules/interviews/schemas/interview.schema';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import { UsersService } from '@modules/users/users.service';
import {
  Vacancy,
  VacancyDocument,
  VacancyStatus,
} from '@modules/vacancies/schemas/vacancy.schema';
import { VacanciesService } from '@modules/vacancies/vacancies.service';
import { AppModule } from './app.module';

async function seedDemoInterview(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed:demo-interview in NODE_ENV=production');
  }

  const logger = new Logger('SeedDemoInterview');
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const usersService = app.get(UsersService);
    const vacanciesService = app.get(VacanciesService);
    const allocationService = app.get(AllocationService);
    const applicationsService = app.get(ApplicationsService);
    const interviewsService = app.get(InterviewsService);

    const hrModel = app.get<Model<HrProfileDocument>>(getModelToken(HrProfile.name));
    const applicantModel = app.get<Model<ApplicantProfileDocument>>(
      getModelToken(ApplicantProfile.name),
    );
    const employerModel = app.get<Model<EmployerDocument>>(getModelToken(Employer.name));
    const vacancyModel = app.get<Model<VacancyDocument>>(getModelToken(Vacancy.name));
    const appModel = app.get<Model<ApplicationDocument>>(getModelToken(Application.name));
    const interviewModel = app.get<Model<InterviewDocument>>(
      getModelToken(Interview.name),
    );

    const adminEmail = process.env.ADMIN_SEED_EMAIL || 'admin@example.com';
    const [adminUser, hrUser, applicantUser, employerUser] = await Promise.all([
      usersService.findByEmail(adminEmail),
      usersService.findByEmail('ramesh.hr@example.com'),
      usersService.findByEmail('anil.applicant@example.com'),
      usersService.findByEmail('srinivas.employer@example.com'),
    ]);

    if (!adminUser || !hrUser || !applicantUser || !employerUser) {
      throw new Error('Run `npm run seed` first to create the @example.com demo accounts.');
    }

    const [hrProfile, applicantProfile, employerProfile] = await Promise.all([
      hrModel
        .findOneAndUpdate(
          { userId: hrUser._id },
          { $set: { approvalStatus: 'APPROVED', isAvailableNow: true } },
          { new: true },
        )
        .exec(),
      applicantModel
        .findOneAndUpdate(
          { userId: applicantUser._id },
          { $set: { isEntitled: true } },
          { new: true },
        )
        .exec(),
      employerModel.findOne({ userId: employerUser._id }).exec(),
    ]);

    if (!hrProfile || !applicantProfile || !employerProfile) {
      throw new Error('Demo profiles not found.');
    }

    const adminActor: AuthenticatedUser = {
      userId: String(adminUser._id),
      email: adminUser.email,
      role: Role.ADMIN,
      fullName: adminUser.fullName,
      permissions: ['*', ...ALL_ADMIN_PERMISSIONS],
    };
    const employerActor: AuthenticatedUser = {
      userId: String(employerUser._id),
      email: employerUser.email,
      role: Role.EMPLOYER,
      fullName: employerUser.fullName,
      associatedId: String(employerProfile._id),
      permissions: [],
    };
    const hrActor: AuthenticatedUser = {
      userId: String(hrUser._id),
      email: hrUser.email,
      role: Role.HR_RECRUITER,
      fullName: hrUser.fullName,
      associatedId: String(hrProfile._id),
      permissions: [],
    };
    const applicantActor: AuthenticatedUser = {
      userId: String(applicantUser._id),
      email: applicantUser.email,
      role: Role.APPLICANT,
      fullName: applicantUser.fullName,
      associatedId: String(applicantProfile._id),
      permissions: [],
    };

    // 1. Ensure demo vacancy exists & is PUBLISHED -> ASSIGNED to Ramesh
    let vacancy = await vacancyModel
      .findOne({
        employerId: employerProfile._id,
        jobTitle: 'Demo Senior GST Accountant (LiveKit Call)',
      })
      .exec();

    if (!vacancy) {
      const created = await vacanciesService.createDraft(
        {
          jobTitle: 'Demo Senior GST Accountant (LiveKit Call)',
          category: 'Senior Accountant',
          state: 'Andhra Pradesh',
          district: 'Vijayawada',
          cityArea: 'Benz Circle',
          vacanciesCount: 1,
          salaryMinLPA: 4.0,
          salaryMaxLPA: 5.5,
          requiredQualification: 'CA Inter / B.Com',
          accountingSkills: ['GST Returns', 'Tally Prime', 'TDS'],
          softwareRequirements: ['Tally Prime', 'MS Excel'],
          rawDescription:
            'Handle monthly GSTR-1/3B filings, Tally Prime voucher audits, and TDS compliance.',
        },
        employerActor,
      );
      const vId = String(created.id);
      await vacanciesService.submitByOwner(vId, employerActor, 'Demo submit');
      await vacanciesService.adminTransition(vId, VacancyStatus.UNDER_REVIEW, adminActor, 'Demo review');
      await vacanciesService.adminTransition(vId, VacancyStatus.APPROVED, adminActor, 'Demo approve');
      await vacanciesService.adminTransition(vId, VacancyStatus.PUBLISHED, adminActor, 'Demo publish');
      await allocationService.acceptVacancy(vId, hrActor);
      vacancy = await vacancyModel.findById(vId).exec();
    }

    const vacancyId = String(vacancy!._id);

    // 2. Ensure application from Anil exists & is INTERVIEW_SCHEDULED
    let application = await appModel
      .findOne({ vacancyId: vacancy!._id, applicantId: applicantProfile._id })
      .exec();

    if (!application) {
      const applied = await applicationsService.apply({ vacancyId }, applicantActor);
      const appObj = applied.application as Record<string, unknown>;
      const appId = String(appObj.id);
      await applicationsService.transition(
        appId,
        { to: ApplicationStatus.HR_SCREENING, comment: 'Demo HR screening' },
        hrActor,
      );
      await applicationsService.transition(
        appId,
        { to: ApplicationStatus.INTERVIEW_SCHEDULED, comment: 'Demo interview' },
        hrActor,
      );
      application = await appModel.findById(appId).exec();
    }

    const applicationId = String(application!._id);

    // 3. Ensure interview exists starting now + 5 min, 30 min long
    let interview = await interviewModel
      .findOne({ applicationId: application!._id })
      .exec();

    if (!interview) {
      const scheduledAt = new Date(Date.now() + 5 * 60_000).toISOString();
      const createdInt = await interviewsService.schedule(
        {
          applicationId,
          roundType: 'HR_SCREENING',
          scheduledAt,
          notes: 'Demo LiveKit video interview between Ramesh (HR) and Anil (Applicant)',
        },
        hrActor,
      );
      interview = await interviewModel.findById(String(createdInt.id)).exec();
    }

    const interviewId = String(interview!._id);
    const url = `http://localhost:3000/interviews/${interviewId}`;
    logger.log(`Demo interview ready: id=${interviewId}`);
    logger.log(`Interview URL: ${url}`);
    console.log(`\nDemo Interview ID: ${interviewId}`);
    console.log(`Interview URL:     ${url}\n`);
  } finally {
    await app.close();
  }
}

void seedDemoInterview();
