import {
  AccountantQualification,
  AccountantRoleCategory,
  AccountingSoftware,
  CompanyType,
  Job,
} from "@/types/job";

export interface BackendVacancy {
  id: string;
  publicRef: string;
  jobTitle: string;
  category: string;
  state: string;
  district: string;
  cityArea: string;
  vacanciesCount?: number;
  salaryMinLPA: number;
  salaryMaxLPA: number;
  salaryPeriod?: string;
  minExperienceYears: number;
  maxExperienceYears: number;
  requiredQualification: string;
  accountingSkills?: string[];
  softwareRequirements?: string[];
  rawDescription: string;
  enhancedAiDescription?: string | null;
  responsibilities?: string[];
  workingHours?: string;
  weeklyHolidays?: string;
  employmentType?: string;
  joiningRequirement?: string;
  status: string;
  isConfidentialShieldActive?: boolean;
  publishedAt?: string | null;
  createdAt?: string;
  employer?: {
    id: string;
    organizationName?: string;
    tradeName?: string;
    industry?: string;
    businessType?: string;
    state?: string;
    district?: string;
    cityArea?: string;
    isVerified?: boolean;
  } | null;
  employerContacts?: {
    officeAddress?: string;
    contactPerson?: string;
    contactPhone?: string;
    contactEmail?: string;
  } | null;
}

export const VACANCY_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted for Review",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  ASSIGNED: "Assigned to HR",
  FILLED: "Filled",
  CLOSED: "Closed",
  ON_HOLD: "On Hold",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
};

export function mapVacancyToJob(v: BackendVacancy): Job {
  const companyName =
    v.employer?.organizationName ||
    v.employer?.tradeName ||
    `${v.employer?.industry || "Verified"} Enterprise (${v.district})`;

  return {
    id: v.id,
    title: v.jobTitle,
    company: companyName,
    companyType: (v.employer?.businessType as CompanyType) || "Manufacturing SME",
    location: `${v.cityArea}, ${v.district}, ${v.state}`,
    city: v.district,
    workMode: "On-site",
    jobType:
      v.employmentType === "PART_TIME"
        ? "Part-Time"
        : v.employmentType === "CONTRACT"
          ? "Contract"
          : "Full-Time",
    category: (v.category as AccountantRoleCategory) || "Senior Accountant",
    qualifications: [
      (v.requiredQualification as AccountantQualification) ||
        "B.Com (Bachelor of Commerce)",
    ],
    software: ((v.softwareRequirements?.length
      ? v.softwareRequirements
      : ["Tally Prime"]) as AccountingSoftware[]),
    experienceMin: v.minExperienceYears ?? 0,
    experienceMax: v.maxExperienceYears ?? 5,
    salaryMinLPA: v.salaryMinLPA,
    salaryMaxLPA: v.salaryMaxLPA,
    salaryLabel: `₹${v.salaryMinLPA} - ${v.salaryMaxLPA} LPA`,
    isFresherFriendly: (v.minExperienceYears ?? 0) === 0,
    featured: true,
    urgentHiring: v.joiningRequirement === "IMMEDIATE",
    postedAt: v.publishedAt || v.createdAt || new Date().toISOString(),
    description: v.enhancedAiDescription || v.rawDescription,
    responsibilities: v.responsibilities ?? [],
    requirements: v.accountingSkills ?? [],
    benefits: [
      `Working Hours: ${v.workingHours || "9:30 AM - 6:30 PM"}`,
      `Weekly Off: ${v.weeklyHolidays || "Sunday"}`,
      `Ref: ${v.publicRef}`,
    ],
    contactEmail: v.employerContacts?.contactEmail || "Protected via AccountantsCareer",
  };
}
