// AccountantsCareer.com — Database Seeder
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting AccountantsCareer.com database seeding...");

  // Clear existing records
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.hRCommissionLedger.deleteMany();
  await prisma.placementRecord.deleteMany();
  await prisma.interviewSchedule.deleteMany();
  await prisma.assessmentSubmission.deleteMany();
  await prisma.applicationStatusLog.deleteMany();
  await prisma.application.deleteMany();
  await prisma.vacancyAllocation.deleteMany();
  await prisma.vacancy.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.skillPassport.deleteMany();
  await prisma.applicant.deleteMany();
  await prisma.employer.deleteMany();
  await prisma.hRRecruiter.deleteMany();
  await prisma.systemConfig.deleteMany();
  await prisma.user.deleteMany();

  const defaultPasswordHash = await bcrypt.hash("Password@123", 10);

  // 1. Seed System Configurations
  await prisma.systemConfig.createMany({
    data: [
      { key: "APPLICANT_FEE_INR", value: "299", description: "One-time platform fee for unlimited job applications" },
      { key: "HR_COMMISSION_DEFAULT_INR", value: "500", description: "Default commission paid to HR on verified placement" },
      { key: "COOLING_PERIOD_DAYS", value: "7", description: "Days required after joining before commission payout" },
      { key: "COMMISSION_FUNDING_SOURCE", value: "PLATFORM_SUBSIDY", description: "Funding source: PLATFORM_SUBSIDY | APPLICANT_POOL | EMPLOYER_FEE" },
      { key: "HR_MAX_ACTIVE_VACANCIES", value: "5", description: "Max concurrent active vacancies an HR can hold" },
      { key: "HR_ROLLING_COOLDOWN_HOURS", value: "24", description: "Hours before HR can accept another vacancy" },
    ],
  });

  // 2. Admin User
  const adminUser = await prisma.user.create({
    data: {
      fullName: "Platform Administrator",
      email: "admin@accountantscareer.com",
      phone: "9848012345",
      passwordHash: defaultPasswordHash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  // 3. Employer: Sri Krishna Agro & Food Products (Guntur, AP)
  const employerUser1 = await prisma.user.create({
    data: {
      fullName: "Srinivasa Rao",
      email: "hr@srikrishnamfg.com",
      phone: "9848022222",
      passwordHash: defaultPasswordHash,
      role: "EMPLOYER",
      status: "ACTIVE",
    },
  });

  const employer1 = await prisma.employer.create({
    data: {
      userId: employerUser1.id,
      organizationName: "Sri Krishna Agro & Food Products Pvt Ltd",
      tradeName: "Sri Krishna Agro",
      industry: "Agro-Trading & Food Processing",
      businessType: "Private Limited",
      state: "Andhra Pradesh",
      district: "Guntur",
      cityArea: "Autonagar Industrial Area",
      officeAddress: "Plot No. 45, Autonagar, Guntur - 522001",
      contactPerson: "Srinivasa Rao",
      contactPhone: "9848022222",
      contactEmail: "hr@srikrishnamfg.com",
      gstNumber: "37AABCS1429B1Z8",
      isVerified: true,
      verificationStatus: "VERIFIED",
    },
  });

  // Employer 2: Deccan Logistics & Warehousing (Hyderabad, TS)
  const employerUser2 = await prisma.user.create({
    data: {
      fullName: "Venkat Reddy",
      email: "accounts@deccanlogistics.com",
      phone: "9848033333",
      passwordHash: defaultPasswordHash,
      role: "EMPLOYER",
      status: "ACTIVE",
    },
  });

  const employer2 = await prisma.employer.create({
    data: {
      userId: employerUser2.id,
      organizationName: "Deccan Logistics & Supply Chain LLP",
      tradeName: "Deccan Logistics",
      industry: "Logistics, Transport & Warehousing",
      businessType: "LLP",
      state: "Telangana",
      district: "Hyderabad",
      cityArea: "Madhapur",
      officeAddress: "Floor 4, Cyber Towers, Madhapur, Hyderabad - 500081",
      contactPerson: "Venkat Reddy",
      contactPhone: "9848033333",
      contactEmail: "accounts@deccanlogistics.com",
      gstNumber: "36AABCD9876E1Z2",
      isVerified: true,
      verificationStatus: "VERIFIED",
    },
  });

  // 4. Freelance HR Recruiter: Ramesh Kumar (Active & Approved)
  const hrUser1 = await prisma.user.create({
    data: {
      fullName: "Ramesh Kumar K",
      email: "ramesh.recruiter@gmail.com",
      phone: "9848044444",
      passwordHash: defaultPasswordHash,
      role: "HR_RECRUITER",
      status: "ACTIVE",
    },
  });

  const hr1 = await prisma.hRRecruiter.create({
    data: {
      userId: hrUser1.id,
      fullName: "Ramesh Kumar K",
      mobileNumber: "9848044444",
      email: "ramesh.recruiter@gmail.com",
      totalRecruitmentExpYears: 5.5,
      accountingHiringExpYears: 4.0,
      currentEmploymentStatus: "FREELANCE",
      workingHoursAvailability: "FULL_TIME",
      languagesSpoken: "Telugu, English, Hindi",
      bankAccountName: "Ramesh Kumar K",
      bankAccountNumber: "50100234567890",
      bankIfsc: "HDFC0001234",
      panNumber: "ABCDE1234F",
      approvalStatus: "APPROVED",
      approvedAt: new Date(),
      rating: 4.9,
    },
  });

  // Freelance HR Recruiter: Priya Sharma (Pending Approval)
  const hrUser2 = await prisma.user.create({
    data: {
      fullName: "Priya Sharma",
      email: "priya.hr@gmail.com",
      phone: "9848055555",
      passwordHash: defaultPasswordHash,
      role: "HR_RECRUITER",
      status: "PENDING_VERIFICATION",
    },
  });

  await prisma.hRRecruiter.create({
    data: {
      userId: hrUser2.id,
      fullName: "Priya Sharma",
      mobileNumber: "9848055555",
      email: "priya.hr@gmail.com",
      totalRecruitmentExpYears: 2.0,
      accountingHiringExpYears: 1.5,
      currentEmploymentStatus: "WORKING_PROFESSIONAL",
      workingHoursAvailability: "PART_TIME_EVENING",
      languagesSpoken: "Telugu, English",
      approvalStatus: "PENDING",
    },
  });

  // 5. Applicants (Accountants)
  // Applicant 1: Anil Varma (Paid Entitlement Active)
  const applicantUser1 = await prisma.user.create({
    data: {
      fullName: "Anil Varma",
      email: "anil.accountant@gmail.com",
      phone: "9848066666",
      passwordHash: defaultPasswordHash,
      role: "APPLICANT",
      status: "ACTIVE",
    },
  });

  const applicant1 = await prisma.applicant.create({
    data: {
      userId: applicantUser1.id,
      fullName: "Anil Varma",
      mobileNumber: "9848066666",
      email: "anil.accountant@gmail.com",
      currentState: "Andhra Pradesh",
      currentDistrict: "Guntur",
      currentCity: "Guntur",
      preferredDistricts: JSON.stringify(["Guntur", "NTR (Vijayawada)", "Hyderabad"]),
      preferredJobType: "FULL_TIME",
      totalExperienceYears: 3.5,
      currentSalary: 3.2,
      expectedSalary: 4.2,
      highestQualification: "B.Com (Computers)",
      graduationYear: 2021,
      collegeUniversity: "Acharya Nagarjuna University",
      tallyPrimeLevel: "EXPERT",
      gstKnowledgeLevel: "INTERMEDIATE",
      tdsKnowledgeLevel: "INTERMEDIATE",
      incomeTaxLevel: "BEGINNER",
      excelLevel: "EXPERT",
      finalisationLevel: "INTERMEDIATE",
      erpMisLevel: "TALLY_PRIME",
      isEntitled: true,
      entitlementPaidAt: new Date(),
    },
  });

  // Add Skill Passport for Anil
  await prisma.skillPassport.create({
    data: {
      applicantId: applicant1.id,
      verifiedScoresJson: JSON.stringify({
        "Journal & Ledger": 88,
        "Tally Prime Operations": 92,
        "GST Compliance (GSTR-1, 3B, 2B)": 78,
        "TDS Deductions": 74,
        "MS Excel & Pivot Tables": 90,
      }),
      practicalBadgesJson: JSON.stringify([
        "Tally Prime Certified",
        "GST Practitioner",
        "Excel Specialist",
      ]),
      lastAssessedAt: new Date(),
    },
  });

  // Applicant 2: Bhavani Prasad (Fresh B.Com Graduate, Free)
  const applicantUser2 = await prisma.user.create({
    data: {
      fullName: "Bhavani Prasad M",
      email: "bhavani.prasad@gmail.com",
      phone: "9848077777",
      passwordHash: defaultPasswordHash,
      role: "APPLICANT",
      status: "ACTIVE",
    },
  });

  await prisma.applicant.create({
    data: {
      userId: applicantUser2.id,
      fullName: "Bhavani Prasad M",
      mobileNumber: "9848077777",
      email: "bhavani.prasad@gmail.com",
      currentState: "Telangana",
      currentDistrict: "Hyderabad",
      currentCity: "Kukatpally",
      preferredDistricts: JSON.stringify(["Hyderabad", "Ranga Reddy", "Medchal-Malkajgiri"]),
      preferredJobType: "FULL_TIME",
      totalExperienceYears: 0.5,
      currentSalary: 1.8,
      expectedSalary: 2.4,
      highestQualification: "B.Com (General)",
      graduationYear: 2024,
      collegeUniversity: "Osmania University",
      tallyPrimeLevel: "INTERMEDIATE",
      gstKnowledgeLevel: "BEGINNER",
      tdsKnowledgeLevel: "BEGINNER",
      incomeTaxLevel: "NONE",
      excelLevel: "INTERMEDIATE",
      finalisationLevel: "BEGINNER",
      erpMisLevel: "NONE",
      isEntitled: false,
    },
  });

  // 6. Vacancies
  // Vacancy 1: Senior GST & Accounts Specialist in Guntur
  const vacancy1 = await prisma.vacancy.create({
    data: {
      publicRef: "AC-VAC-2026-0001",
      employerId: employer1.id,
      jobTitle: "Senior GST & Accounts Specialist",
      category: "Senior Accountant",
      state: "Andhra Pradesh",
      district: "Guntur",
      cityArea: "Autonagar",
      vacanciesCount: 1,
      salaryMinLPA: 3.6,
      salaryMaxLPA: 4.8,
      salaryPeriod: "ANNUAL",
      minExperienceYears: 3,
      maxExperienceYears: 6,
      requiredQualification: "B.Com / M.Com / Inter CA",
      accountingSkills: JSON.stringify([
        "GSTR-1 & 3B Monthly Filing",
        "2B ITC Reconciliation",
        "Tally Prime Voucher Entry",
        "BRS Reconciliation",
        "Ledger Scrutiny",
      ]),
      softwareRequirements: JSON.stringify(["Tally Prime", "Advanced MS Excel", "GST Portal"]),
      rawDescription: "Need experienced senior accountant for food processing unit in Guntur. Must handle daily sales invoices, purchases, bank reconciliation and monthly GST returns without errors.",
      enhancedAiDescription: "We are seeking a diligent Senior GST & Accounts Specialist to oversee daily financial operations and statutory compliance. The candidate will manage ledger scrutiny, bank reconciliations, and timely GST/TDS filings.",
      responsibilities: "• Reconcile monthly GSTR-2B with purchase ledgers to maximize ITC claims\n• Prepare and file GSTR-1 and GSTR-3B by statutory deadlines\n• Oversee accounts payable, receivable, and daily cash transactions\n• Coordinate with external auditors for financial year-end finalisation",
      workingHours: "9:30 AM - 6:30 PM",
      weeklyHolidays: "Sunday",
      employmentType: "FULL_TIME",
      joiningRequirement: "IMMEDIATE",
      status: "PUBLISHED",
      isAnonymousPublic: true,
      publishedAt: new Date(),
    },
  });

  // Vacancy 2: Junior Billing & Accounts Executive in Hyderabad
  const vacancy2 = await prisma.vacancy.create({
    data: {
      publicRef: "AC-VAC-2026-0002",
      employerId: employer2.id,
      jobTitle: "Junior Billing & Accounts Executive",
      category: "Junior Accountant",
      state: "Telangana",
      district: "Hyderabad",
      cityArea: "Madhapur",
      vacanciesCount: 2,
      salaryMinLPA: 2.2,
      salaryMaxLPA: 3.0,
      salaryPeriod: "ANNUAL",
      minExperienceYears: 1,
      maxExperienceYears: 3,
      requiredQualification: "B.Com / BBA Finance",
      accountingSkills: JSON.stringify([
        "Sales Invoicing & E-Way Bills",
        "Purchase Ledger Entry",
        "Bank Reconciliation",
        "Basic Excel Formulas",
      ]),
      softwareRequirements: JSON.stringify(["Tally Prime", "MS Excel"]),
      rawDescription: "Looking for 2 junior accountants to handle logistics billing, freight invoicing, and vendor payment tracking.",
      enhancedAiDescription: "Looking for dynamic Junior Billing & Accounts Executives to manage logistics freight invoicing, E-Way bills generation, and vendor voucher entries in Tally Prime.",
      responsibilities: "• Generate client invoices and ensure matching E-Way bills\n• Update vendor payments and verify freight expense receipts\n• Maintain physical voucher files and support senior finance team",
      workingHours: "10:00 AM - 7:00 PM",
      weeklyHolidays: "Sunday",
      employmentType: "FULL_TIME",
      joiningRequirement: "15_DAYS",
      status: "PUBLISHED",
      isAnonymousPublic: true,
      publishedAt: new Date(),
    },
  });

  // 7. Vacancy Allocation (HR Ramesh accepted Vacancy 1)
  await prisma.vacancyAllocation.create({
    data: {
      vacancyId: vacancy1.id,
      hrId: hr1.id,
      status: "ACTIVE",
      allocationType: "FIRST_ACCEPT",
      acceptedAt: new Date(Date.now() - 36 * 60 * 60 * 1000), // 36 hours ago (cooldown expired)
      lastActivityAt: new Date(),
      slaEmployerContacted: true,
      slaRequirementsConfirmed: true,
      slaScreeningInitiated: true,
    },
  });

  // Update HR last vacancy accepted and active count
  await prisma.hRRecruiter.update({
    where: { id: hr1.id },
    data: {
      activeVacanciesCount: 1,
      lastVacancyAcceptedAt: new Date(Date.now() - 36 * 60 * 60 * 1000),
    },
  });

  // 8. Application: Anil applied to Vacancy 1
  const application1 = await prisma.application.create({
    data: {
      applicationNumber: "APP-2026-00001",
      vacancyId: vacancy1.id,
      applicantId: applicant1.id,
      currentStatus: "HR_SCREENING",
      hrNotes: "Candidate has strong practical experience with GSTR-2B ITC matching in food industry. Verified Tally Prime proficiency.",
      appliedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    },
  });

  // Status Log for Application
  await prisma.applicationStatusLog.create({
    data: {
      applicationId: application1.id,
      fromStatus: "APPLIED",
      toStatus: "HR_SCREENING",
      changedByUserId: hrUser1.id,
      reason: "Screened profile and scheduled practical accounting round.",
    },
  });

  // Assessment Submission for Anil
  await prisma.assessmentSubmission.create({
    data: {
      applicantId: applicant1.id,
      applicationId: application1.id,
      category: "GST_CALCULATIONS",
      score: 85,
      maxScore: 100,
      percentage: 85,
      passed: true,
      answersJson: JSON.stringify({
        q1: "Correct (Taxable Turnover computed)",
        q2: "Correct (ITC on capital goods eligible)",
        q3: "Correct (Reverse charge under Sec 9(3) applied)",
      }),
      aiEvaluationNotes: "Solid conceptual clarity on GST input tax credit reconciliation under Sec 16(2)(aa).",
    },
  });

  console.log("✅ AccountantsCareer.com database successfully seeded!");
  console.log("Accounts created:");
  console.log("1. Admin: admin@accountantscareer.com (Password@123)");
  console.log("2. Employer: hr@srikrishnamfg.com (Password@123)");
  console.log("3. Recruiter: ramesh.recruiter@gmail.com (Password@123)");
  console.log("4. Applicant (Paid): anil.accountant@gmail.com (Password@123)");
  console.log("5. Applicant (Fresh): bhavani.prasad@gmail.com (Password@123)");
}

main()
  .catch((e) => {
    console.error("Error during seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
