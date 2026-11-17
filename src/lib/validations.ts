// AccountantsCareer.com — Zod Schema Validations
import { z } from "zod";

export const RegisterSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Please enter a valid 10-digit Indian mobile number"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["APPLICANT", "EMPLOYER", "HR_RECRUITER"]),
});

export const LoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const ApplicantProfileSchema = z.object({
  fullName: z.string().min(2),
  mobileNumber: z.string().regex(/^[6-9]\d{9}$/),
  email: z.string().email(),
  currentState: z.string().min(1),
  currentDistrict: z.string().min(1),
  currentCity: z.string().min(1),
  preferredDistricts: z.array(z.string()).min(1, "Select at least 1 preferred district"),
  preferredJobType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT"]),
  totalExperienceYears: z.number().min(0).max(40),
  currentSalary: z.number().optional(),
  expectedSalary: z.number().min(0.5, "Expected salary required"),
  highestQualification: z.string().min(1),
  graduationYear: z.number().min(1980).max(2026).optional(),
  collegeUniversity: z.string().optional(),
  resumeUrl: z.string().optional(),
  
  // Accounting skills
  tallyPrimeLevel: z.enum(["NONE", "BEGINNER", "INTERMEDIATE", "EXPERT"]),
  gstKnowledgeLevel: z.enum(["NONE", "BEGINNER", "INTERMEDIATE", "EXPERT"]),
  tdsKnowledgeLevel: z.enum(["NONE", "BEGINNER", "INTERMEDIATE", "EXPERT"]),
  incomeTaxLevel: z.enum(["NONE", "BEGINNER", "INTERMEDIATE", "EXPERT"]),
  excelLevel: z.enum(["NONE", "BEGINNER", "INTERMEDIATE", "EXPERT"]),
  finalisationLevel: z.enum(["NONE", "BEGINNER", "INTERMEDIATE", "EXPERT"]),
  erpMisLevel: z.string().default("NONE"),
});

export const VacancyCreateSchema = z.object({
  jobTitle: z.string().min(3, "Job title is required"),
  category: z.string().min(2, "Accounting category is required"),
  state: z.string().min(2, "State is required"),
  district: z.string().min(2, "District is required"),
  cityArea: z.string().min(2, "City or area is required"),
  vacanciesCount: z.number().int().min(1, "At least 1 vacancy count"),
  salaryMinLPA: z.number().min(0.5, "Minimum salary required"),
  salaryMaxLPA: z.number().min(0.5, "Maximum salary required"),
  salaryPeriod: z.enum(["ANNUAL", "MONTHLY"]).default("ANNUAL"),
  minExperienceYears: z.number().min(0).default(0),
  maxExperienceYears: z.number().min(0).default(10),
  requiredQualification: z.string().min(2, "Required qualification is required"),
  accountingSkills: z.array(z.string()).min(1, "Specify at least one accounting skill"),
  softwareRequirements: z.array(z.string()).min(1, "Specify at least one software requirement"),
  rawDescription: z.string().min(20, "Detailed description must be at least 20 characters"),
  workingHours: z.string().default("9:30 AM - 6:30 PM"),
  weeklyHolidays: z.string().default("Sunday"),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT"]).default("FULL_TIME"),
  joiningRequirement: z.enum(["IMMEDIATE", "15_DAYS", "30_DAYS"]).default("IMMEDIATE"),
});

export const HRProfileSchema = z.object({
  fullName: z.string().min(2),
  mobileNumber: z.string().regex(/^[6-9]\d{9}$/),
  email: z.string().email(),
  totalRecruitmentExpYears: z.number().min(0),
  accountingHiringExpYears: z.number().min(0),
  currentEmploymentStatus: z.string(),
  workingHoursAvailability: z.string(),
  languagesSpoken: z.string(),
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankIfsc: z.string().optional(),
  panNumber: z.string().optional(),
});

