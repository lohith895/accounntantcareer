import React from 'react';
import Link from 'next/link';
import { Calculator, Award, ShieldCheck, FileSpreadsheet } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 pt-16 pb-12 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 pb-12 border-b border-slate-800">
          
          {/* Brand info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-slate-950 font-bold">
                <Calculator className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white flex items-center">
                Accountants<span className="text-emerald-400">Career</span>
                <span className="text-xs text-emerald-400 font-bold">.com</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
              India&apos;s dedicated career portal designed exclusively for the **Accountants Industry**. Connecting Junior Accountants, Senior Accountants, Tally Operators, AP/AR Executives, and Bookkeepers with verified companies and growing businesses nationwide.
            </p>
            <div className="flex items-center gap-4 text-xs text-slate-400 pt-2">
              <span className="flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> Tally & ERP Focused
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> 100% Direct Company Hiring
              </span>
            </div>
          </div>

          {/* Column 1: By Accounting Roles */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Accounting Roles
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link href="/jobs?category=Junior+Accountant" className="hover:text-emerald-400 transition-colors">
                  Junior Accountant
                </Link>
              </li>
              <li>
                <Link href="/jobs?category=Senior+Accountant" className="hover:text-emerald-400 transition-colors">
                  Senior Accountant
                </Link>
              </li>
              <li>
                <Link href="/jobs?category=Accounts+Payable+(AP)+Specialist" className="hover:text-emerald-400 transition-colors">
                  Accounts Payable (AP)
                </Link>
              </li>
              <li>
                <Link href="/jobs?category=Accounts+Receivable+(AR)+%26+Billing" className="hover:text-emerald-400 transition-colors">
                  Accounts Receivable (AR)
                </Link>
              </li>
              <li>
                <Link href="/jobs?category=GST+%26+TDS+Filing+Accountant" className="hover:text-emerald-400 transition-colors">
                  GST & TDS Return Filing
                </Link>
              </li>
              <li>
                <Link href="/jobs?category=Bookkeeper+(Zoho+%2F+QuickBooks)" className="hover:text-emerald-400 transition-colors">
                  Bookkeeping (QuickBooks/Zoho)
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: By Software Skill */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              By Software Skill
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link href="/jobs?software=Tally+Prime" className="hover:text-emerald-400 transition-colors">
                  Tally Prime Accountants
                </Link>
              </li>
              <li>
                <Link href="/jobs?software=Tally+ERP+9" className="hover:text-emerald-400 transition-colors">
                  Tally ERP 9 Operators
                </Link>
              </li>
              <li>
                <Link href="/jobs?software=Zoho+Books" className="hover:text-emerald-400 transition-colors">
                  Zoho Books Specialists
                </Link>
              </li>
              <li>
                <Link href="/jobs?software=Busy+Accounting" className="hover:text-emerald-400 transition-colors">
                  Busy Accounting Jobs
                </Link>
              </li>
              <li>
                <Link href="/jobs?software=QuickBooks+Online" className="hover:text-emerald-400 transition-colors">
                  QuickBooks Bookkeepers
                </Link>
              </li>
              <li>
                <Link href="/jobs?software=Advanced+MS+Excel+(VLOOKUP,+Pivot,+BRS)" className="hover:text-emerald-400 transition-colors">
                  Excel & BRS Accountants
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Top Indian Hubs */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Top Locations
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link href="/jobs?city=Mumbai" className="hover:text-emerald-400 transition-colors">
                  Mumbai & Navi Mumbai
                </Link>
              </li>
              <li>
                <Link href="/jobs?city=Delhi+NCR" className="hover:text-emerald-400 transition-colors">
                  Delhi NCR & Gurugram
                </Link>
              </li>
              <li>
                <Link href="/jobs?city=Bengaluru" className="hover:text-emerald-400 transition-colors">
                  Bengaluru (Tech/Retail)
                </Link>
              </li>
              <li>
                <Link href="/jobs?city=Pune" className="hover:text-emerald-400 transition-colors">
                  Pune (MIDC & Industrial)
                </Link>
              </li>
              <li>
                <Link href="/jobs?city=Hyderabad" className="hover:text-emerald-400 transition-colors">
                  Hyderabad (Trading & Tech)
                </Link>
              </li>
              <li>
                <Link href="/jobs?workMode=Remote" className="hover:text-emerald-400 transition-colors font-semibold text-emerald-400">
                  Work From Home / Remote
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© 2026 AccountantsCareer.com. The Dedicated Employment Portal for the Accountants Industry.</p>
          <div className="flex items-center gap-6">
            <Link href="/salary-guide" className="hover:text-slate-400">Accountant Salary Guide</Link>
            <Link href="/post-job" className="hover:text-slate-400">Employer Hiring Guide</Link>
            <Link href="/jobs" className="hover:text-slate-400">All Job Openings</Link>
          </div>
        </div>

      </div>
    </footer>
  );
}
