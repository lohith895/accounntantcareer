'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import JobCard from '@/components/JobCard';
import ApplyModal from '@/components/ApplyModal';
import { Job } from '@/types/job';
import { apiFetch } from '@/lib/api';
import { BackendVacancy, mapVacancyToJob } from '@/lib/vacancy-mapper';
import { 
  Calculator, 
  Search, 
  MapPin, 
  Award, 
  Briefcase, 
  FileSpreadsheet, 
  ArrowRight,
  Sparkles,
  Building2,
  CheckCircle2,
  Users,
  UserCheck
} from 'lucide-react';

const CATEGORIES = [
  {
    title: 'Junior Accountant',
    query: 'category=Junior+Accountant',
    count: 'Fresher Friendly',
    icon: UserCheck,
    color: 'from-emerald-500 to-teal-600',
  },
  {
    title: 'Senior Accountant',
    query: 'category=Senior+Accountant',
    count: 'Balance Sheet Finalization',
    icon: Briefcase,
    color: 'from-blue-600 to-indigo-600',
  },
  {
    title: 'Tally Prime & ERP Operators',
    query: 'software=Tally+Prime',
    count: 'High Demand',
    icon: FileSpreadsheet,
    color: 'from-amber-500 to-orange-600',
  },
  {
    title: 'Accounts Payable (AP)',
    query: 'category=Accounts+Payable+(AP)+Specialist',
    count: 'Vendor Reconciliations',
    icon: Calculator,
    color: 'from-purple-600 to-violet-600',
  },
  {
    title: 'Accounts Receivable & Billing',
    query: 'category=Accounts+Receivable+(AR)+%26+Billing',
    count: 'E-Invoicing & Debtors',
    icon: Building2,
    color: 'from-cyan-600 to-blue-600',
  },
  {
    title: 'GST & TDS Return Filing',
    query: 'category=GST+%26+TDS+Filing+Accountant',
    count: 'GSTR-1, 3B, 26Q',
    icon: Award,
    color: 'from-rose-500 to-red-600',
  },
];

export default function HomePage() {
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [featuredJobs, setFeaturedJobs] = useState<Job[]>([]);
  const [activeJobForApply, setActiveJobForApply] = useState<Job | null>(null);

  useEffect(() => {
    apiFetch<{ data: BackendVacancy[] }>('/api/vacancies?limit=6')
      .then((res) => {
        setFeaturedJobs((res.data || []).slice(0, 6).map(mapVacancyToJob));
      })
      .catch((err) => console.error(err));
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword) params.append('q', keyword);
    if (category) params.append('category', category);
    if (city) params.append('city', city);
    window.location.href = `/jobs?${params.toString()}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-900 text-white pt-16 pb-24 px-4 sm:px-6 lg:px-8">
        
        {/* Subtle background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-emerald-500/10 blur-3xl pointer-events-none rounded-full"></div>

        <div className="relative max-w-5xl mx-auto text-center space-y-6">
          
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Exclusively for the Accountants Industry</span>
          </div>

          {/* Heading */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
            Find Your Next Job in <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              Accounting & Tally Operations
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Connecting <strong>Junior Accountants</strong>, <strong>Senior Accountants</strong>, <strong>Tally Specialists</strong>, and <strong>AP/AR Executives</strong> with verified manufacturers, trading companies, retail chains, and corporate businesses.
          </p>

          {/* Search Bar Container */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-8 bg-white/95 backdrop-blur rounded-3xl p-3 shadow-2xl border border-white/20 max-w-4xl mx-auto flex flex-col md:flex-row items-stretch gap-2 text-slate-800"
          >
            {/* Input 1: Keyword */}
            <div className="flex-1 flex items-center gap-2.5 px-3 py-2">
              <Search className="w-5 h-5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Job title, software (Tally, Busy, Zoho), or company..."
                className="w-full text-sm font-medium focus:outline-none placeholder-slate-400 text-slate-900 bg-transparent"
              />
            </div>

            <div className="h-8 w-px bg-slate-200 hidden md:block self-center"></div>

            {/* Input 2: Role Category */}
            <div className="flex items-center gap-2 px-3 py-2 md:w-56">
              <Briefcase className="w-5 h-5 text-slate-400 shrink-0" />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-sm font-medium focus:outline-none bg-transparent text-slate-700 cursor-pointer"
              >
                <option value="">All Accounting Roles</option>
                <option value="Junior Accountant">Junior Accountant</option>
                <option value="Senior Accountant">Senior Accountant</option>
                <option value="Accounts Payable (AP) Specialist">Accounts Payable (AP)</option>
                <option value="Accounts Receivable (AR) & Billing">Accounts Receivable (AR)</option>
                <option value="GST & TDS Filing Accountant">GST & TDS Filing</option>
                <option value="Bookkeeper (Zoho / QuickBooks)">Bookkeeper</option>
              </select>
            </div>

            <div className="h-8 w-px bg-slate-200 hidden md:block self-center"></div>

            {/* Input 3: City */}
            <div className="flex items-center gap-2 px-3 py-2 md:w-48">
              <MapPin className="w-5 h-5 text-slate-400 shrink-0" />
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-sm font-medium focus:outline-none bg-transparent text-slate-700 cursor-pointer"
              >
                <option value="">All Locations</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Delhi NCR">Delhi NCR</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Chennai">Chennai</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Pune">Pune</option>
                <option value="Ahmedabad">Ahmedabad</option>
                <option value="Remote">Remote</option>
              </select>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="px-8 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-2xl shadow-md hover:shadow-lg transition-all"
            >
              Search Jobs
            </button>
          </form>

          {/* Quick Pill Tags */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs text-slate-400">
            <span className="font-semibold text-slate-300">Popular:</span>
            <Link href="/jobs?category=Junior+Accountant" className="hover:text-emerald-300 underline underline-offset-2">Junior Accountant (Freshers)</Link>
            <span>•</span>
            <Link href="/jobs?category=Senior+Accountant" className="hover:text-emerald-300 underline underline-offset-2">Senior Accountant</Link>
            <span>•</span>
            <Link href="/jobs?software=Tally+Prime" className="hover:text-emerald-300 underline underline-offset-2">Tally Prime</Link>
            <span>•</span>
            <Link href="/jobs?category=Accounts+Payable+(AP)+Specialist" className="hover:text-emerald-300 underline underline-offset-2">Accounts Payable</Link>
            <span>•</span>
            <Link href="/jobs?workMode=Remote" className="hover:text-emerald-300 underline underline-offset-2">Work From Home</Link>
          </div>

        </div>

      </section>

      {/* Trust Stats Bar */}
      <section className="bg-white border-y border-slate-200 py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900">2,400+</p>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">Active Accountant Openings</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-black text-emerald-600">₹3.5 - 8.5 LPA</p>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">Average Salary Range</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900">100%</p>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">Verified Companies</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-black text-indigo-600">24 - 48 Hrs</p>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">Fast Employer Response</p>
          </div>
        </div>
      </section>

      {/* Practice Areas / Categories */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Accounting Categories</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
              Explore by Accounting Specialization
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Find positions matching your practical accounting experience and software knowledge.
            </p>
          </div>
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
          >
            View all categories
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.title}
                href={`/jobs?${cat.query}`}
                className="group p-6 bg-white rounded-3xl border border-slate-200 hover:border-emerald-300 hover:shadow-lg transition-all duration-200 flex items-start justify-between"
              >
                <div className="space-y-3">
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${cat.color} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-xs font-semibold text-emerald-700 mt-1">{cat.count}</p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Jobs Section */}
      <section className="bg-slate-100/70 py-16 px-4 sm:px-6 lg:px-8 border-y border-slate-200">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Latest Vacancies</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                Featured Accountant Jobs
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Open positions from verified manufacturing plants, trading firms, and corporate offices.
              </p>
            </div>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-white border border-slate-300 hover:border-slate-400 text-slate-800 font-semibold text-xs rounded-xl shadow-xs transition-colors"
            >
              View All Openings ({featuredJobs.length}+)
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {featuredJobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onApplyClick={(j) => setActiveJobForApply(j)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Why for Accountants */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
            Tailored for Practical Accountants
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Why Practical Accountants Love This Portal
          </h2>
          <p className="text-sm text-slate-600">
            No clutter with unrelated executive or consulting jobs. Everything is built around practical bookkeeping, Tally, GST, and ledger finalization.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <UserCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Dedicated Junior Accountant Track</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Fresh B.Com, M.Com, and DFA diploma graduates find transparent entry-level billing, cashier, and junior ledger positions with on-the-job mentoring.
            </p>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-200 space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Software-First Matching</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Search directly for roles requiring your exact toolset: Tally Prime, Busy Accounting, Zoho Books, Marg ERP, QuickBooks, or Excel BRS.
            </p>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-200 space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Direct Company Hiring</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Apply straight to company accounts heads, factory owners, and business directors with transparent salary ranges and timely joining dates.
            </p>
          </div>
        </div>
      </section>

      {/* Employer Banner */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-3xl p-8 sm:p-12 text-white flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
          <div className="space-y-3 max-w-xl">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider bg-emerald-900/60 px-3 py-1 rounded-full border border-emerald-700/50">
              For Businesses & Hiring Managers
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Looking to Hire Junior or Senior Accountants?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Post your vacancy and connect directly with experienced Tally Prime accountants, GST filing executives, and B.Com graduates across India.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
            <Link
              href="/employer/dashboard"
              className="px-6 py-3 rounded-xl border border-white/20 hover:bg-white/10 text-white font-semibold text-xs transition-colors"
            >
              ATS Dashboard
            </Link>
            <Link
              href="/post-job"
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs shadow-lg transition-colors"
            >
              Post an Accountant Job Free
            </Link>
          </div>
        </div>
      </section>

      {/* Apply Modal */}
      <ApplyModal
        job={activeJobForApply}
        isOpen={Boolean(activeJobForApply)}
        onClose={() => setActiveJobForApply(null)}
        onSuccess={() => {}}
      />

      <Footer />
    </div>
  );
}
