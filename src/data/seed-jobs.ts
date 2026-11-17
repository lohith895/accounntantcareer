import { Job } from '../types/job';

export const SEED_JOBS: Job[] = [
  {
    id: 'acc-job-1',
    title: 'Senior Accountant - Tally Prime & GST Finalization',
    company: 'Apex Packaging Industries Pvt Ltd',
    companyType: 'Manufacturing SME',
    location: 'Andheri East, Mumbai',
    city: 'Mumbai',
    workMode: 'On-site',
    jobType: 'Full-Time',
    category: 'Senior Accountant',
    qualifications: ['B.Com (Bachelor of Commerce)', 'M.Com (Master of Commerce)'],
    software: ['Tally Prime', 'Busy Accounting', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 4,
    experienceMax: 7,
    salaryMinLPA: 5.5,
    salaryMaxLPA: 7.5,
    salaryLabel: '₹5.5 - 7.5 LPA',
    featured: true,
    urgentHiring: true,
    description: 'We are seeking an experienced Senior Accountant to take full charge of factory accounting, monthly balance sheet finalization, GST returns (GSTR-1, 3B), and vendor ledger reconciliations at our Andheri East plant.',
    responsibilities: [
      'Maintain day-to-day accounts in Tally Prime including purchase, sales, debit/credit notes, and cash/bank vouchers',
      'Prepare and file monthly GST returns: GSTR-1, GSTR-3B, and reconcile purchase register with GSTR-2B ITC reports',
      'Handle monthly TDS deductions (Sections 194C, 194J, 194Q) and generate Form 16A quarterly',
      'Prepare monthly Bank Reconciliation Statements (BRS) for 4 operational bank accounts',
      'Finalize trial balance, depreciation schedules, and assist statutory auditors during annual financial year audit'
    ],
    requirements: [
      'Degree in Commerce (B.Com or M.Com)',
      '4 to 7 years of solid practical accounting experience in a manufacturing or trading company',
      'Complete mastery over Tally Prime shortcuts, GST e-Way bills, and E-Invoicing portal',
      'Strong knowledge of MS Excel (VLOOKUP, XLOOKUP, Pivot tables, SUMIFS)'
    ],
    benefits: [
      'Yearly performance incentive and Diwali bonus',
      'Provident Fund (PF) and Gratuity as per statutory norms',
      'Health insurance cover for employee and spouse'
    ],
    contactEmail: 'accounts.careers@apexpackaging.in',
    postedAt: '2026-11-12T10:00:00Z',
    deadline: '2026-12-15'
  },
  {
    id: 'acc-job-2',
    title: 'Junior Accountant / Accounts Assistant (Fresher / 1 Yr)',
    company: 'FreshMart Supermarkets Chain',
    companyType: 'Retail & E-commerce',
    location: 'Koramangala, Bengaluru',
    city: 'Bengaluru',
    workMode: 'On-site',
    jobType: 'Full-Time',
    category: 'Junior Accountant',
    qualifications: ['B.Com (Bachelor of Commerce)', 'Diploma in Financial Accounting (DFA)', 'Tally Certified Professional'],
    software: ['Tally Prime', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 0,
    experienceMax: 2,
    salaryMinLPA: 2.4,
    salaryMaxLPA: 3.6,
    salaryLabel: '₹2.4 - 3.6 LPA (₹20,000 - 30,000/mo)',
    isFresherFriendly: true,
    featured: true,
    description: 'FreshMart is hiring enthusiastic Junior Accountants for our central accounts office in Koramangala. Ideal for fresh B.Com graduates or junior accounts executives eager to gain deep hands-on billing, voucher entry, and ledger scrutiny experience.',
    responsibilities: [
      'Enter daily purchase and sales invoices into Tally Prime with correct HSN/SAC codes and tax rates',
      'Verify cash collected from retail store counters against daily POS collection reports',
      'Assist the Senior Accountant in vendor ledger balancing and bank statement verification',
      'Maintain organized physical and digital records of petty cash bills, receipts, and delivery challans',
      'Check supplier invoices for pricing discrepancies before forwarding for payment approval'
    ],
    requirements: [
      'B.Com graduate or Diploma in Accounting / Tally Certification',
      'Freshers with good Tally knowledge or candidates with up to 1-2 years accounting experience',
      'Familiarity with basic debit/credit rules, contra entries, and journal postings',
      'Basic MS Excel knowledge (data sorting, simple formulas)'
    ],
    benefits: [
      'Structured on-the-job accounting training under experienced Senior Accountants',
      'Store employee shopping discounts',
      'PF, ESI medical benefits, and paid annual leaves'
    ],
    contactEmail: 'hr@freshmartstores.in',
    postedAt: '2026-11-13T09:00:00Z',
    deadline: '2026-12-20'
  },
  {
    id: 'acc-job-3',
    title: 'Accounts Payable (AP) Executive',
    company: 'Vistara Logistics & Supply Chain Pvt Ltd',
    companyType: 'Corporate MNC',
    location: 'Okhla Phase 3, New Delhi',
    city: 'Delhi NCR',
    workMode: 'Hybrid',
    jobType: 'Full-Time',
    category: 'Accounts Payable (AP) Specialist',
    qualifications: ['B.Com (Bachelor of Commerce)', 'BBA (Finance / Accounts)', 'M.Com (Master of Commerce)'],
    software: ['SAP FICO (End User)', 'Tally Prime', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 2,
    experienceMax: 5,
    salaryMinLPA: 3.8,
    salaryMaxLPA: 5.5,
    salaryLabel: '₹3.8 - 5.5 LPA',
    featured: false,
    urgentHiring: true,
    description: 'We are looking for an Accounts Payable (AP) Specialist to manage end-to-end procure-to-pay (P2P) cycles, vendor statement reconciliations, and weekly disbursement runs for over 350 active logistics vendors.',
    responsibilities: [
      'Execute 3-way matching (Purchase Order, Goods Receipt Note / GRN, and Vendor Invoice)',
      'Process high-volume transporter and vendor invoices in SAP / Tally with TDS deduction',
      'Resolve vendor payment queries, hold-ups, and balance confirmation discrepancies',
      'Prepare weekly and monthly AP aging schedules and cash outflow projections for management',
      'Ensure MSME vendor compliance payments within the 45-day statutory window under Section 43B(h)'
    ],
    requirements: [
      'Commerce graduate (B.Com / BBA) with 2+ years exclusive experience in Accounts Payable',
      'Hands-on knowledge of TDS on contract payments (194C) and purchase of goods (194Q)',
      'Strong analytical Excel abilities to handle large vendor ledger dumps'
    ],
    benefits: [
      'Hybrid work model (1 day WFH per week)',
      'Medical insurance coverage for self and dependants',
      'Quarterly performance bonuses'
    ],
    contactEmail: 'careers@vistaralogistics.co.in',
    postedAt: '2026-11-11T14:30:00Z',
    deadline: '2026-12-10'
  },
  {
    id: 'acc-job-4',
    title: 'Accounts Receivable (AR) & Invoicing Specialist',
    company: 'BlueDart Trans-Services Partner',
    companyType: 'Trading & Distribution',
    location: 'Guindy Industrial Estate, Chennai',
    city: 'Chennai',
    workMode: 'On-site',
    jobType: 'Full-Time',
    category: 'Accounts Receivable (AR) & Billing',
    qualifications: ['B.Com (Bachelor of Commerce)', 'Diploma in Financial Accounting (DFA)'],
    software: ['Tally Prime', 'Zoho Books', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 2,
    experienceMax: 4,
    salaryMinLPA: 3.2,
    salaryMaxLPA: 4.8,
    salaryLabel: '₹3.2 - 4.8 LPA',
    featured: false,
    description: 'Responsible for end-to-end customer billing, E-Invoicing QR generation, customer payment tracking, and ledger reconciliation across corporate and wholesale accounts.',
    responsibilities: [
      'Generate accurate GST tax invoices, credit notes, and E-Way bills in Tally Prime and Zoho Books',
      'Track outstanding debtor balances and send periodic ledger statements and payment reminders',
      'Reconcile daily customer NEFT/RTGS/UPI collections against pending invoice ledgers',
      'Coordinate with regional sales managers to resolve billing disputes and TDS certificate differences (Form 26AS / AIS)',
      'Prepare weekly Debtor Aging (30/60/90 days overdue) reports for Director review'
    ],
    requirements: [
      'B.Com graduate with 2-4 years experience in Billing, Credit Control, and Accounts Receivable',
      'Accurate numerical skills and thorough knowledge of GST rates and place-of-supply rules',
      'Professional telephone and email etiquette when coordinating with corporate clients'
    ],
    benefits: [
      'Annual appraisal and retention incentive',
      'Subsidized canteen and employee shuttle bus',
      'PF, ESIC, and Gratuity'
    ],
    contactEmail: 'billing.hr@bluedartpartner.in',
    postedAt: '2026-11-10T11:15:00Z',
    deadline: '2026-12-05'
  },
  {
    id: 'acc-job-5',
    title: 'Senior Bookkeeper - Zoho Books & QuickBooks',
    company: 'LedgerPro Global Accounting Solutions',
    companyType: 'Accounting KPO / BPO',
    location: 'Prahlad Nagar, Ahmedabad',
    city: 'Ahmedabad',
    workMode: 'Remote',
    jobType: 'Full-Time',
    category: 'Bookkeeper (Zoho / QuickBooks)',
    qualifications: ['B.Com (Bachelor of Commerce)', 'M.Com (Master of Commerce)', 'Certified Bookkeeper'],
    software: ['Zoho Books', 'QuickBooks Online', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 3,
    experienceMax: 6,
    salaryMinLPA: 4.8,
    salaryMaxLPA: 7.2,
    salaryLabel: '₹4.8 - 7.2 LPA',
    featured: true,
    description: 'Work permanently from home! LedgerPro is hiring Senior Bookkeepers proficient in cloud accounting platforms (Zoho Books, QuickBooks Online) to handle books of accounts for overseas and domestic SME businesses.',
    responsibilities: [
      'Categorize daily bank, credit card, and PayPal/Stripe transactions in Zoho Books and QuickBooks',
      'Perform monthly end-of-month bank reconciliations, prepaid expense amortizations, and accruals',
      'Prepare monthly profit & loss statements, balance sheets, and cash flow reports for business owners',
      'Set up new client charts of accounts, vendor contacts, and automated recurring invoices',
      'Communicate directly with clients via Slack and email to clarify uncategorized expenses'
    ],
    requirements: [
      '3+ years hands-on experience exclusively using QuickBooks Online or Zoho Books',
      'Zoho Books Certified Partner or QuickBooks ProAdvisor certification is a great plus',
      'Good written English communication skills for client correspondence',
      'Reliable home broadband connection'
    ],
    benefits: [
      '100% Work From Home (Remote within India)',
      'Monthly internet & power allowance',
      '5-day work week (Monday to Friday, fixed weekends off)'
    ],
    contactEmail: 'careers@ledgerpro.in',
    postedAt: '2026-11-12T16:00:00Z',
    deadline: '2026-12-31'
  },
  {
    id: 'acc-job-6',
    title: 'GST & TDS Return Filing Accountant',
    company: 'Mahalaxmi Wholesale Textiles Hub',
    companyType: 'Trading & Distribution',
    location: 'Begum Bazaar, Hyderabad',
    city: 'Hyderabad',
    workMode: 'On-site',
    jobType: 'Full-Time',
    category: 'GST & TDS Filing Accountant',
    qualifications: ['B.Com (Bachelor of Commerce)', 'Tally Certified Professional'],
    software: ['Tally Prime', 'Winman / Computax', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 3,
    experienceMax: 6,
    salaryMinLPA: 4.0,
    salaryMaxLPA: 6.0,
    salaryLabel: '₹4.0 - 6.0 LPA',
    featured: false,
    urgentHiring: true,
    description: 'Urgent requirement for a seasoned practical accountant to manage heavy-volume GST compliance, TDS calculation, GSTR-2B purchase input tax credit checking, and government portal filings for our multi-firm textile wholesale operations.',
    responsibilities: [
      'Compute monthly GST liability, generate challans, and file GSTR-1 & GSTR-3B accurately before due dates',
      'Perform monthly 2B vs Purchase register reconciliations and track defaulting suppliers for tax recovery',
      'Deduct TDS on contractor payments, professional fees, and commission, and file quarterly 26Q returns',
      'Generate E-way bills for interstate textile goods movement and verify transporter GST numbers',
      'Manage day-to-day cash book, bank book, and ledger postings in Tally Prime'
    ],
    requirements: [
      'B.Com degree with 3+ years handling practical GST & TDS filing for commercial trading businesses',
      'Thorough expertise with government GST portal (gst.gov.in) and Traces portal',
      'Speedy data entry and ledger balancing in Tally Prime'
    ],
    benefits: [
      'Competitive salary with timely month-end payout',
      'Festival bonuses and incentives on zero-penalty compliance records',
      'Supportive management team'
    ],
    contactEmail: 'mahalaxmitextiles.acc@gmail.com',
    postedAt: '2026-11-09T15:00:00Z',
    deadline: '2026-11-30'
  },
  {
    id: 'acc-job-7',
    title: 'Payroll & Statutory Compliance Accountant (PF / ESIC / Tally)',
    company: 'ProServe Facilities Management Services',
    companyType: 'Corporate MNC',
    location: 'Cyber City, Gurugram',
    city: 'Delhi NCR',
    workMode: 'On-site',
    jobType: 'Full-Time',
    category: 'Payroll & Statutory Compliance (PF/ESIC)',
    qualifications: ['B.Com (Bachelor of Commerce)', 'BBA (Finance / Accounts)', 'M.Com (Master of Commerce)'],
    software: ['Tally Prime', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 2,
    experienceMax: 5,
    salaryMinLPA: 3.6,
    salaryMaxLPA: 5.2,
    salaryLabel: '₹3.6 - 5.2 LPA',
    featured: false,
    description: 'Join our central payroll accounting team managing salaries, attendance, PF, ESIC, and PT deductions for over 1,200 deployed corporate support personnel across Delhi NCR.',
    responsibilities: [
      'Process monthly payroll, overtime, incentives, and salary disbursement sheets in Tally and Excel',
      'Generate monthly Provident Fund (EPFO ECR) and ESIC challans and submit payments on government portals',
      'Calculate professional tax (PT) and labour welfare fund (LWF) as per applicable state regulations',
      'Issue monthly salary slips and resolve employee queries regarding PF UAN, ESIC IP numbers, and deductions',
      'Prepare full & final (F&F) settlement calculations and gratuity statements for exiting employees'
    ],
    requirements: [
      'Commerce graduate with 2 to 5 years experience specifically in payroll accounting and statutory compliances',
      'Working knowledge of the EPFO Unified Portal, ESIC portal, and Shram Suvidha portal',
      'High proficiency in Excel (handling attendance sheets, complex salary lookup formulas)'
    ],
    benefits: [
      'Company subsidized food and transport facilities',
      'Medical insurance policy covering parents',
      'Regular yearly appraisals'
    ],
    contactEmail: 'payroll.hiring@proservefm.in',
    postedAt: '2026-11-11T12:00:00Z',
    deadline: '2026-12-15'
  },
  {
    id: 'acc-job-8',
    title: 'Assistant Accounts Manager',
    company: 'Kalyani Automotive Forgings Ltd',
    companyType: 'Manufacturing SME',
    location: 'Bhosari MIDC, Pune',
    city: 'Pune',
    workMode: 'On-site',
    jobType: 'Full-Time',
    category: 'Assistant Accounts Manager',
    qualifications: ['M.Com (Master of Commerce)', 'B.Com (Bachelor of Commerce)', 'Inter CA / Semi-Qualified'],
    software: ['Tally Prime', 'SAP FICO (End User)', 'Advanced MS Excel (VLOOKUP, Pivot, BRS)'],
    experienceMin: 6,
    experienceMax: 10,
    salaryMinLPA: 7.0,
    salaryMaxLPA: 10.5,
    salaryLabel: '₹7.0 - 10.5 LPA',
    featured: true,
    description: 'We are seeking an experienced Assistant Accounts Manager to supervise a team of 4 Junior and Senior Accountants at our Bhosari MIDC manufacturing plant. You will oversee general ledger accuracy, factory costing, cash flows, and monthly financial reporting.',
    responsibilities: [
      'Supervise day-to-day accounting transactions, AP/AR workflows, and banking operations',
      'Review monthly trial balance, raw material stock valuation, and factory overhead allocations',
      'Ensure 100% on-time compliance with GST, TDS, advance income tax, and corporate ROC filings',
      'Prepare monthly Management Information System (MIS) reports comparing actual spending vs plant budgets',
      'Coordinate with bank managers for working capital limits, letters of credit (LC), and bank guarantees (BG)'
    ],
    requirements: [
      'M.Com or B.Com graduate with 6+ years of strong leadership experience in an industrial accounting department',
      'Proven track record of managing and mentoring junior accountants',
      'Expertise in Tally Prime and advanced spreadsheet modeling',
      'Solid understanding of factory inventory valuation and vendor negotiations'
    ],
    benefits: [
      'Executive health cover including family',
      'Annual performance incentives and gratuity',
      'Subsidized transport from Pune city'
    ],
    contactEmail: 'leadership.jobs@kalyaniauto.in',
    postedAt: '2026-11-08T10:00:00Z',
    deadline: '2026-12-20'
  }
];
