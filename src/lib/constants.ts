// AccountantsCareer.com — Platform Domain Constants & Localizations

export const AP_DISTRICTS = [
  "Alluri Sitharama Raju",
  "Anakapalli",
  "Ananthapuramu",
  "Annamayya",
  "Bapatla",
  "Chittoor",
  "Dr. B.R. Ambedkar Konaseema",
  "East Godavari",
  "Eluru",
  "Guntur",
  "Kakinada",
  "Krishna",
  "Kurnool",
  "Nandyal",
  "NTR (Vijayawada)",
  "Palnadu",
  "Parvathipuram Manyam",
  "Prakasam",
  "Sri Potti Sriramulu Nellore",
  "Sri Sathya Sai",
  "Srikakulam",
  "Tirupati",
  "Visakhapatnam",
  "Vizianagaram",
  "West Godavari",
  "YSR Kadapa",
] as const;

export const TELANGANA_DISTRICTS = [
  "Adilabad",
  "Bhadradri Kothagudem",
  "Hanamkonda",
  "Hyderabad",
  "Jagtial",
  "Jangaon",
  "Jayashankar Bhupalpally",
  "Jogulamba Gadwal",
  "Kamareddy",
  "Karimnagar",
  "Khammam",
  "Komaram Bheem Asifabad",
  "Mahabubabad",
  "Mahabubnagar",
  "Mancherial",
  "Medak",
  "Medchal-Malkajgiri",
  "Mulugu",
  "Nagarkurnool",
  "Nalgonda",
  "Narayanpet",
  "Nirmal",
  "Nizamabad",
  "Peddapalli",
  "Rajanna Sircilla",
  "Ranga Reddy",
  "Sangareddy",
  "Siddipet",
  "Suryapet",
  "Vikarabad",
  "Wanaparthy",
  "Warangal",
  "Yadadri Bhuvanagiri",
] as const;

export const ALL_TARGET_LOCATIONS = [
  ...AP_DISTRICTS.map((d) => `${d}, Andhra Pradesh`),
  ...TELANGANA_DISTRICTS.map((d) => `${d}, Telangana`),
];

export const ACCOUNTANT_JOB_CATEGORIES = [
  "Junior Accountant",
  "Senior Accountant",
  "Accounts Executive",
  "Accounts Payable / Receivable (AP/AR) Specialist",
  "GST & TDS Compliance Specialist",
  "Bookkeeper",
  "Internal Audit Assistant",
  "Billing & Inventory Accountant",
  "Cost & Management Accounting Assistant",
  "Finance & Accounts Manager",
] as const;

export const ACCOUNTING_QUALIFICATIONS = [
  "B.Com (General / Regular)",
  "B.Com (Computers)",
  "B.Com (Taxation)",
  "M.Com (Master of Commerce)",
  "MBA (Finance)",
  "BBA (Finance)",
  "CA Intermediate (Semi-Qualified)",
  "CMA Intermediate",
  "Diploma in Accounting & Taxation",
] as const;

export const ACCOUNTING_SOFTWARES = [
  "Tally Prime",
  "Tally ERP 9",
  "Zoho Books",
  "Advanced MS Excel",
  "Busy Accounting Software",
  "SAP FICO / SAP Business One",
  "QuickBooks",
  "Winman GST / TDS",
  "Marg ERP 9+",
  "Focus ERP",
] as const;

export const SKILL_COMPETENCIES = [
  "Journal Entries & Ledger Finalisation",
  "Trial Balance & Financial Statements",
  "Bank Reconciliation Statement (BRS)",
  "GSTR-1, GSTR-3B & 2B Reconciliation",
  "TDS Deductions (194C, 194J, 194Q) & Form 26Q",
  "EPF, ESI & Professional Tax (AP/TS)",
  "MS Excel (VLOOKUP, XLOOKUP, Pivot Tables)",
  "Inventory & E-Way Bill Generation",
  "Cash Flow & Fund Flow Reporting",
] as const;

export const INDUSTRIES = [
  "Manufacturing & Production",
  "Agro-Trading & Food Processing",
  "Wholesale, Distribution & Retail",
  "Textiles, Apparel & Handlooms",
  "Real Estate, Construction & Infrastructure",
  "Healthcare, Hospitals & Pharma",
  "Automobile Dealerships & Service",
  "Information Technology & ITES",
  "Hotels, Restaurants & Hospitality",
  "Logistics, Transport & Warehousing",
  "Education & Institutional",
] as const;

export const USER_ROLES = {
  APPLICANT: "APPLICANT",
  EMPLOYER: "EMPLOYER",
  HR_RECRUITER: "HR_RECRUITER",
  ADMIN: "ADMIN",
} as const;

export const APPLICATION_STATUSES = {
  APPLIED: "Applied",
  HR_SCREENING: "HR Screening",
  ASSESSMENT_PENDING: "Assessment Pending",
  INTERVIEW_SCHEDULED: "Interview Scheduled",
  INTERVIEW_COMPLETED: "Interview Completed",
  EMPLOYER_SHORTLISTED: "Employer Shortlisted",
  FINAL_INTERVIEW: "Final Interview",
  SELECTED: "Selected",
  OFFER_RELEASED: "Offer Released",
  JOINED: "Joined",
  NOT_SELECTED: "Not Selected",
  WITHDRAWN: "Withdrawn",
} as const;

export const APPLICANT_FEE_INR = 299;
export const HR_COMMISSION_DEFAULT_INR = 500;
export const COOLING_PERIOD_DAYS = 7;

