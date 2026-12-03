'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ApplyModal from '@/components/ApplyModal';
import { Job } from '@/types/job';
import { 
  Building2, 
  MapPin, 
  Briefcase, 
  Clock, 
  Award, 
  FileSpreadsheet, 
  CheckCircle2, 
  ShieldCheck, 
  Share2, 
  ArrowLeft,
  Mail,
  Calendar,
  Sparkles,
  UserCheck
} from 'lucide-react';

interface Props {
  job: Job;
  similarJobs: Job[];
}

export default function JobDetailsClient({ job, similarJobs }: Props) {
  const searchParams = useSearchParams();
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const shouldAutoApply =
      searchParams.get('apply') === 'true' ||
      (typeof window !== 'undefined' && window.location.hash === '#apply');
    if (shouldAutoApply) {
      setApplyModalOpen(true);
    }
  }, [searchParams]);

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Breadcrumb Bar */}
      <div className="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to All Accountant Jobs
          </Link>

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 px-3 py-1.5 rounded-lg transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            {copied ? 'Link Copied!' : 'Share Opening'}
          </button>
        </div>
      </div>

      {/* Hero Header */}
      <div className="bg-white border-b border-slate-200 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            
            <div className="space-y-3 max-w-3xl">
              {/* Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {job.companyType}
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                  {job.category}
                </span>
                <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                  {job.workMode}
                </span>
                {job.isFresherFriendly && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
                    <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                    Fresher Friendly
                  </span>
                )}
                {job.urgentHiring && (
                  <span className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                    Immediate Joining
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {job.title}
              </h1>

              {/* Company & Location */}
              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-slate-400" />
                  {job.company}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  {job.location}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                <span className="flex items-center gap-1 text-slate-500 text-xs">
                  <Clock className="w-3.5 h-3.5" />
                  Posted {new Date(job.postedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
            </div>

            {/* Compensation & CTA */}
            <div className="shrink-0 flex flex-col sm:items-end gap-3 p-5 rounded-2xl bg-emerald-50/60 border border-emerald-100">
              <div>
                <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                  Offered Salary
                </p>
                <p className="text-2xl sm:text-3xl font-black text-emerald-800 tracking-tight">
                  {job.salaryLabel}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Experience: {job.experienceMin === 0 ? 'Fresher friendly' : `${job.experienceMin} - ${job.experienceMax} Years`}
                </p>
              </div>

              <button
                onClick={() => setApplyModalOpen(true)}
                className="w-full sm:w-auto px-8 py-3 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md hover:shadow-lg transition-all text-center"
              >
                Apply for this Role
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* Main Body Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Job Description & Details */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Overview */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 pb-2 border-b border-slate-100">
                Job Overview
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {job.description}
              </p>
            </div>

            {/* Responsibilities */}
            {job.responsibilities && job.responsibilities.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 pb-2 border-b border-slate-100">
                  Key Daily Responsibilities
                </h2>
                <ul className="space-y-3">
                  {job.responsibilities.map((resp, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{resp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Requirements */}
            {job.requirements && job.requirements.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 pb-2 border-b border-slate-100">
                  Candidate Qualifications & Skills
                </h2>
                <ul className="space-y-3">
                  {job.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                      <Award className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Benefits */}
            {job.benefits && job.benefits.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 pb-2 border-b border-slate-100">
                  Perks & Benefits
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {job.benefits.map((ben, i) => (
                    <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs sm:text-sm font-medium text-slate-700 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{ben}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Apply Banner */}
            <div className="p-8 rounded-3xl bg-gradient-to-r from-emerald-800 to-teal-900 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <h3 className="text-xl font-bold">Interested in joining {job.company}?</h3>
                <p className="text-xs text-emerald-200 mt-1 max-w-md">
                  Submit your application and Tally / accounting experience directly to the employer.
                </p>
              </div>
              <button
                onClick={() => setApplyModalOpen(true)}
                className="px-6 py-3 text-sm font-bold text-emerald-950 bg-white hover:bg-emerald-50 rounded-xl shadow-lg transition-all shrink-0"
              >
                Apply Now
              </button>
            </div>

          </div>

          {/* Right Column: Key Summary & Similar Jobs */}
          <div className="space-y-6">
            
            {/* Quick Summary Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100">
                Accounting Profile Summary
              </h3>

              <div className="space-y-3.5 text-xs sm:text-sm">
                <div>
                  <span className="text-slate-400 block text-xs">Required Education</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {job.qualifications.map((q) => (
                      <span key={q} className="bg-blue-50 text-blue-800 font-semibold px-2 py-0.5 rounded">
                        {q}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 block text-xs">Software Required</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {job.software.map((s) => (
                      <span key={s} className="bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 block text-xs">Accountant Role</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{job.category}</p>
                </div>

                <div>
                  <span className="text-slate-400 block text-xs">Employer Contact</span>
                  <p className="font-medium text-slate-800 mt-0.5 flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {job.contactEmail}
                  </p>
                </div>

                {job.deadline && (
                  <div>
                    <span className="text-slate-400 block text-xs">Application Deadline</span>
                    <p className="font-medium text-rose-700 mt-0.5 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-rose-500" />
                      {job.deadline}
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>100% verified employer for accounting professionals.</span>
                </div>
              </div>
            </div>

            {/* Similar Jobs */}
            {similarJobs.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100">
                  Related Accountant Roles
                </h3>
                <div className="space-y-4">
                  {similarJobs.map((simJob) => (
                    <Link
                      key={simJob.id}
                      href={`/jobs/${simJob.id}`}
                      className="block group p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all"
                    >
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-emerald-700 line-clamp-1">
                        {simJob.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">{simJob.company} • {simJob.city}</p>
                      <p className="text-xs font-semibold text-emerald-700 mt-1">{simJob.salaryLabel}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

          </div>

        </div>
      </div>

      <ApplyModal
        job={job}
        isOpen={applyModalOpen}
        onClose={() => setApplyModalOpen(false)}
        onSuccess={() => {}}
      />

      <Footer />
    </div>
  );
}
