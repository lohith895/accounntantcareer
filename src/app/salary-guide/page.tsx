'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { 
  Calculator, 
  ArrowRight,
  ShieldCheck,
  FileSpreadsheet,
  Briefcase,
  UserCheck
} from 'lucide-react';

interface SalaryRole {
  role: string;
  qualification: string;
  fresherRange: string;
  midRange: string;
  seniorRange: string;
  topIndustries: string[];
  keyTools: string[];
  jobFilterQuery: string;
}

const SALARY_DATA: SalaryRole[] = [
  {
    role: 'Junior Accountant / Accounts Assistant',
    qualification: 'B.Com / Diploma in Accounting / Tally Certified',
    fresherRange: '₹2.2 - 3.0 LPA',
    midRange: '₹3.0 - 4.2 LPA',
    seniorRange: '₹4.2 - 5.5 LPA',
    topIndustries: ['Retail Stores', 'Trading Firms', 'Logistics', 'Manufacturing SMEs'],
    keyTools: ['Tally Prime', 'Voucher Entry', 'Cash/Bank Book', 'Basic Excel'],
    jobFilterQuery: 'category=Junior+Accountant'
  },
  {
    role: 'Senior Accountant & Ledger Finalization',
    qualification: 'B.Com / M.Com / Inter CA',
    fresherRange: '₹3.6 - 4.8 LPA',
    midRange: '₹5.0 - 7.5 LPA',
    seniorRange: '₹7.5 - 11 LPA',
    topIndustries: ['Manufacturing MIDCs', 'Export Houses', 'Wholesale Distributors'],
    keyTools: ['Tally Prime', 'Balance Sheet Finalization', 'GSTR-3B', 'BRS', 'Trial Balance'],
    jobFilterQuery: 'category=Senior+Accountant'
  },
  {
    role: 'Accounts Payable (AP) Executive',
    qualification: 'B.Com / BBA Finance',
    fresherRange: '₹2.8 - 3.6 LPA',
    midRange: '₹3.8 - 5.5 LPA',
    seniorRange: '₹5.5 - 8 LPA',
    topIndustries: ['E-commerce', 'Supply Chain & Transporters', 'Corporate MNCs'],
    keyTools: ['3-Way Matching', 'TDS Section 194C/194Q', 'SAP FICO End User', 'Vendor Aging'],
    jobFilterQuery: 'category=Accounts+Payable+(AP)+Specialist'
  },
  {
    role: 'Accounts Receivable (AR) & Billing Executive',
    qualification: 'B.Com / Diploma in Financial Accounting',
    fresherRange: '₹2.5 - 3.4 LPA',
    midRange: '₹3.5 - 5.2 LPA',
    seniorRange: '₹5.2 - 7.5 LPA',
    topIndustries: ['FMCG Distribution', 'Automobile Dealerships', 'IT Services'],
    keyTools: ['GST E-Invoicing', 'E-Way Bills', 'Debtor Reconciliation', 'Zoho Books'],
    jobFilterQuery: 'category=Accounts+Receivable+(AR)+%26+Billing'
  },
  {
    role: 'GST & TDS Return Filing Accountant',
    qualification: 'B.Com / M.Com / Tally Specialist',
    fresherRange: '₹3.0 - 4.0 LPA',
    midRange: '₹4.5 - 6.5 LPA',
    seniorRange: '₹6.5 - 9.5 LPA',
    topIndustries: ['Trading Agencies', 'Commercial Builders', 'Pharmaceuticals'],
    keyTools: ['GSTR-1 / 3B', 'GSTR-2B ITC Matching', '26Q TDS', 'Traces Portal'],
    jobFilterQuery: 'category=GST+%26+TDS+Filing+Accountant'
  },
  {
    role: 'Assistant Accounts Manager / Team Lead',
    qualification: 'M.Com / MBA Finance / Senior Accountant',
    fresherRange: '₹5.5 - 7.0 LPA',
    midRange: '₹7.5 - 10.5 LPA',
    seniorRange: '₹10.5 - 15 LPA',
    topIndustries: ['Medium Engineering', 'Consumer Brands', 'Textile Mills'],
    keyTools: ['Team Supervision', 'MIS Reporting', 'Cash Flow Budgeting', 'Audit Coordination'],
    jobFilterQuery: 'category=Assistant+Accounts+Manager'
  }
];

export default function SalaryGuidePage() {
  const [selectedCity, setSelectedCity] = useState('Metro (Mumbai / NCR / Bengaluru)');

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Hero */}
      <div className="bg-slate-900 text-white py-12 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-6xl mx-auto text-center space-y-4">
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 uppercase tracking-wider">
            2026 Accountants Industry Compensation
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Accountant Salary Benchmark in India
          </h1>
          <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto">
            Practical salary benchmarks for Junior Accountants, Senior Accountants, Tally Operators, and AP/AR Executives based on hiring trends across India.
          </p>
        </div>
      </div>

      {/* Main Body */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full space-y-8">
        
        {/* City Factor Notice */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">City Salary Variances</h3>
            <p className="text-xs text-slate-500">
              Metro cities (Mumbai, Bengaluru, Delhi NCR) typically offer 15-20% higher pay packets due to living costs compared to Tier-2 industrial clusters.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Region:</span>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
            >
              <option value="Metro (Mumbai / NCR / Bengaluru)">Tier 1 Metro (Mumbai, Delhi NCR, Bengaluru)</option>
              <option value="Industrial Hubs (Pune / Chennai / Hyderabad)">Industrial Hubs (Pune, Chennai, Hyderabad)</option>
              <option value="Tier 2 (Ahmedabad / Indore / Jaipur / Surat)">Tier 2 (Ahmedabad, Surat, Indore, Jaipur)</option>
            </select>
          </div>
        </div>

        {/* Salary Benchmark Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SALARY_DATA.map((item) => (
            <div
              key={item.role}
              className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <div>
                  <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {item.qualification}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-2">
                    {item.role}
                  </h3>
                </div>

                {/* Salary Bands */}
                <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">0 - 2 Yrs (Junior / Fresher)</span>
                    <strong className="text-slate-900">{item.fresherRange}</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">3 - 5 Yrs (Experienced)</span>
                    <strong className="text-emerald-700 font-bold">{item.midRange}</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">6+ Yrs (Senior / Lead)</span>
                    <strong className="text-indigo-700 font-bold">{item.seniorRange}</strong>
                  </div>
                </div>

                {/* Tools & Domains */}
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Key Practical Skills Handled
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {item.keyTools.map((tool) => (
                      <span key={tool} className="text-xs bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded">
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* View Openings Link */}
              <Link
                href={`/jobs?${item.jobFilterQuery}`}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors"
              >
                View Relevant Jobs
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>

        {/* Practical Accounting Career Growth */}
        <div className="bg-gradient-to-tr from-slate-900 to-emerald-950 text-white rounded-3xl p-8 sm:p-10 space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-emerald-400" />
            <h2 className="text-xl font-bold">Career Growth for Practical Commerce Accountants</h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
            Starting as a <strong>Junior Accountant</strong> handling basic voucher entry and petty cash, commerce graduates who master <strong>Tally Prime</strong>, <strong>GST 3B filing</strong>, and <strong>bank reconciliations</strong> regularly double their compensation within 3 to 4 years to become <strong>Senior Accountants</strong> and <strong>Assistant Accounts Managers</strong>.
          </p>
          <div className="pt-2">
            <Link
              href="/jobs?category=Junior+Accountant"
              className="inline-flex items-center gap-2 px-6 py-3 text-xs font-bold text-slate-900 bg-white hover:bg-emerald-50 rounded-xl transition-colors shadow"
            >
              Browse Junior Accountant Openings
              <ArrowRight className="w-4 h-4 text-emerald-600" />
            </Link>
          </div>
        </div>

      </div>

      <Footer />
    </div>
  );
}
