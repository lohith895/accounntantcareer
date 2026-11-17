export type AccountantQualification = 
  | 'B.Com (Bachelor of Commerce)'
  | 'M.Com (Master of Commerce)'
  | 'BBA (Finance / Accounts)'
  | 'Diploma in Financial Accounting (DFA)'
  | 'Tally Certified Professional'
  | 'Certified Bookkeeper'
  | 'MBA Finance'
  | 'Inter CA / Semi-Qualified'
  | 'Any Graduate with Accounting Diploma';

export type AccountingSoftware = 
  | 'Tally Prime' 
  | 'Tally ERP 9' 
  | 'Zoho Books' 
  | 'Busy Accounting' 
  | 'QuickBooks Online' 
  | 'Marg ERP 9+' 
  | 'SAP FICO (End User)' 
  | 'Winman / Computax' 
  | 'Advanced MS Excel (VLOOKUP, Pivot, BRS)';

export type AccountantRoleCategory = 
  | 'Junior Accountant' 
  | 'Senior Accountant' 
  | 'Accounts Executive' 
  | 'Accounts Payable (AP) Specialist' 
  | 'Accounts Receivable (AR) & Billing' 
  | 'GST & TDS Filing Accountant' 
  | 'Bookkeeper (Zoho / QuickBooks)' 
  | 'Payroll & Statutory Compliance (PF/ESIC)' 
  | 'Inventory & Store Accountant' 
  | 'Assistant Accounts Manager';

export type WorkMode = 'On-site' | 'Hybrid' | 'Remote';

export type JobType = 'Full-Time' | 'Part-Time' | 'Contract' | 'Trainee / Fresher';

export type CompanyType = 'Corporate MNC' | 'Manufacturing SME' | 'Trading & Distribution' | 'Retail & E-commerce' | 'Accounting KPO / BPO' | 'Proprietorship / Small Business';

export interface Job {
  id: string;
  title: string;
  company: string;
  companyType: CompanyType;
  logoUrl?: string;
  location: string;
  city: string;
  workMode: WorkMode;
  jobType: JobType;
  category: AccountantRoleCategory;
  qualifications: AccountantQualification[];
  software: AccountingSoftware[];
  experienceMin: number; // in years (0 for freshers)
  experienceMax: number;
  salaryMinLPA: number; // in LPA
  salaryMaxLPA: number;
  salaryLabel: string; // e.g. "₹3.5 - 5.5 LPA" or "₹20,000 - 30,000/month"
  isFresherFriendly?: boolean;
  featured?: boolean;
  urgentHiring?: boolean;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  contactEmail: string;
  postedAt: string;
  deadline?: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  candidateName: string;
  email: string;
  phone: string;
  city: string;
  qualification: AccountantQualification;
  tallyExperience: string; // e.g., "3+ years hands-on in Tally Prime"
  experienceYears: number;
  currentEmployer?: string;
  currentSalary?: string;
  expectedSalary?: string;
  noticePeriodDays: number;
  softwareProficiency: string[];
  resumeUrl?: string;
  coverNote?: string;
  appliedAt: string;
  status: 'Pending' | 'Shortlisted' | 'Interview Scheduled' | 'Rejected';
}
