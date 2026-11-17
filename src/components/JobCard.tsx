'use client';

import React from 'react';
import Link from 'next/link';
import { Job } from '@/types/job';
import { 
  MapPin, 
  Briefcase, 
  Clock, 
  Award, 
  FileSpreadsheet, 
  Sparkles,
  ArrowRight,
  UserCheck
} from 'lucide-react';

interface JobCardProps {
  job: Job;
  onApplyClick?: (job: Job) => void;
}

export default function JobCard({ job, onApplyClick }: JobCardProps) {
  const getCompanyBadgeStyle = (type: Job['companyType']) => {
    switch (type) {
      case 'Manufacturing SME':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Retail & E-commerce':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Trading & Distribution':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Accounting KPO / BPO':
        return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'Corporate MNC':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const formattedDate = new Date(job.postedAt).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className={`group relative bg-white rounded-2xl border p-5 sm:p-6 transition-all duration-200 hover:shadow-lg hover:border-emerald-300 ${
      job.featured ? 'border-emerald-200 ring-1 ring-emerald-500/10' : 'border-slate-200'
    }`}>
      
      {/* Badges Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Company Type */}
          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${getCompanyBadgeStyle(job.companyType)}`}>
            {job.companyType}
          </span>

          {/* Role Category */}
          <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            {job.category}
          </span>

          {/* Work Mode */}
          <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
            {job.workMode}
          </span>

          {/* Fresher Friendly Tag */}
          {job.isFresherFriendly && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
              <UserCheck className="w-3 h-3 text-teal-600" />
              Fresher Friendly
            </span>
          )}

          {/* Urgent Hiring */}
          {job.urgentHiring && (
            <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
              Immediate Joining
            </span>
          )}
        </div>

        {/* Featured Tag */}
        {job.featured && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3 text-emerald-500" />
            Featured
          </span>
        )}
      </div>

      {/* Main Info */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <Link href={`/jobs/${job.id}`} className="group-hover:text-emerald-700 transition-colors">
            <h3 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 line-clamp-1">
              {job.title}
            </h3>
          </Link>
          <p className="text-sm font-medium text-slate-600 mt-0.5 flex items-center gap-2">
            <span>{job.company}</span>
            <span className="w-1 h-1 rounded-full bg-slate-300"></span>
            <span className="flex items-center gap-1 text-slate-500 text-xs">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {job.location}
            </span>
          </p>
        </div>

        {/* Salary */}
        <div className="shrink-0 text-left sm:text-right">
          <div className="inline-flex items-center gap-1 text-base font-extrabold text-emerald-700 bg-emerald-50/80 px-3 py-1 rounded-xl border border-emerald-100">
            <span>{job.salaryLabel}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center sm:justify-end gap-1">
            <Briefcase className="w-3 h-3" />
            {job.experienceMin === 0 && job.experienceMax <= 1
              ? 'Fresher / Trainee'
              : `${job.experienceMin} - ${job.experienceMax} yrs exp`}
          </div>
        </div>
      </div>

      {/* Short Description */}
      <p className="text-xs sm:text-sm text-slate-600 mt-3 line-clamp-2 leading-relaxed">
        {job.description}
      </p>

      {/* Qualifications & Software */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Qualifications */}
          {job.qualifications.map((q) => (
            <span
              key={q}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 bg-blue-50/80 border border-blue-100 px-2 py-0.5 rounded-md"
            >
              <Award className="w-3 h-3 text-blue-600" />
              {q}
            </span>
          ))}

          {/* Software */}
          {job.software.slice(0, 3).map((soft) => (
            <span
              key={soft}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md"
            >
              <FileSpreadsheet className="w-3 h-3 text-slate-500" />
              {soft}
            </span>
          ))}
          {job.software.length > 3 && (
            <span className="text-xs text-slate-400 font-medium">
              +{job.software.length - 3} more
            </span>
          )}
        </div>

        {/* Action Button & Date */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3" /> {formattedDate}
          </span>

          <div className="flex items-center gap-2">
            <Link
              href={`/jobs/${job.id}`}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors"
            >
              Details
            </Link>

            {onApplyClick ? (
              <button
                onClick={() => onApplyClick(job)}
                className="text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-1"
              >
                Apply Now
                <ArrowRight className="w-3 h-3" />
              </button>
            ) : (
              <Link
                href={`/jobs/${job.id}#apply`}
                className="text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-1"
              >
                Apply
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
