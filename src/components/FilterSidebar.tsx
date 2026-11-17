'use client';

import React from 'react';
import { Filter, RotateCcw, Award, FileSpreadsheet, MapPin, Building, Briefcase } from 'lucide-react';
import { AccountantQualification, AccountingSoftware, AccountantRoleCategory, WorkMode } from '@/types/job';

interface FilterSidebarProps {
  selectedQualification: string;
  onSelectQualification: (val: string) => void;
  selectedSoftware: string;
  onSelectSoftware: (val: string) => void;
  selectedCategory: string;
  onSelectCategory: (val: string) => void;
  selectedCity: string;
  onSelectCity: (val: string) => void;
  selectedWorkMode: string;
  onSelectWorkMode: (val: string) => void;
  selectedMinSalary: string;
  onSelectMinSalary: (val: string) => void;
  onResetFilters: () => void;
}

const CATEGORIES = [
  'All Roles',
  'Junior Accountant',
  'Senior Accountant',
  'Accounts Executive',
  'Accounts Payable (AP) Specialist',
  'Accounts Receivable (AR) & Billing',
  'GST & TDS Filing Accountant',
  'Bookkeeper (Zoho / QuickBooks)',
  'Payroll & Statutory Compliance (PF/ESIC)',
  'Assistant Accounts Manager'
];

const QUALIFICATIONS = [
  'All Qualifications',
  'B.Com (Bachelor of Commerce)',
  'M.Com (Master of Commerce)',
  'BBA (Finance / Accounts)',
  'Diploma in Financial Accounting (DFA)',
  'Tally Certified Professional',
  'Certified Bookkeeper',
  'Inter CA / Semi-Qualified'
];

const SOFTWARES = [
  'All Software',
  'Tally Prime',
  'Tally ERP 9',
  'Zoho Books',
  'Busy Accounting',
  'QuickBooks Online',
  'Marg ERP 9+',
  'SAP FICO (End User)',
  'Advanced MS Excel (VLOOKUP, Pivot, BRS)'
];

const CITIES = [
  'All Cities',
  'Mumbai',
  'Delhi NCR',
  'Bengaluru',
  'Chennai',
  'Hyderabad',
  'Pune',
  'Ahmedabad'
];

const WORK_MODES = ['All Modes', 'On-site', 'Hybrid', 'Remote'];

const SALARY_RANGES = [
  { label: 'All Salaries', value: '' },
  { label: '₹2+ LPA', value: '2' },
  { label: '₹3+ LPA', value: '3' },
  { label: '₹5+ LPA', value: '5' },
  { label: '₹7+ LPA', value: '7' },
  { label: '₹10+ LPA', value: '10' }
];

export default function FilterSidebar({
  selectedQualification,
  onSelectQualification,
  selectedSoftware,
  onSelectSoftware,
  selectedCategory,
  onSelectCategory,
  selectedCity,
  onSelectCity,
  selectedWorkMode,
  onSelectWorkMode,
  selectedMinSalary,
  onSelectMinSalary,
  onResetFilters,
}: FilterSidebarProps) {
  const hasActiveFilters = Boolean(
    selectedQualification ||
    selectedSoftware ||
    selectedCategory ||
    selectedCity ||
    selectedWorkMode ||
    selectedMinSalary
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-6 shadow-xs">
      
      {/* Title & Reset */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
          <Filter className="w-4 h-4 text-emerald-600" />
          Filter Accountant Jobs
        </div>
        {hasActiveFilters && (
          <button
            onClick={onResetFilters}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 hover:underline"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>

      {/* 1. Accountant Role Category */}
      <div>
        <label className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
          Accountant Role
        </label>
        <div className="space-y-1">
          {CATEGORIES.map((c) => {
            const isAll = c === 'All Roles';
            const isSelected = isAll ? !selectedCategory : selectedCategory === c;
            return (
              <button
                key={c}
                onClick={() => onSelectCategory(isAll ? '' : c)}
                className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between ${
                  isSelected
                    ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">{c}</span>
                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0 ml-1"></span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Accounting Software */}
      <div className="pt-4 border-t border-slate-100">
        <label className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
          Accounting Software
        </label>
        <div className="space-y-1">
          {SOFTWARES.map((s) => {
            const isAll = s === 'All Software';
            const isSelected = isAll ? !selectedSoftware : selectedSoftware === s;
            return (
              <button
                key={s}
                onClick={() => onSelectSoftware(isAll ? '' : s)}
                className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between ${
                  isSelected
                    ? 'bg-teal-50 text-teal-800 font-semibold border border-teal-200'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">{s}</span>
                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-teal-600 shrink-0 ml-1"></span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Qualification */}
      <div className="pt-4 border-t border-slate-100">
        <label className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 text-blue-600" />
          Education / Certification
        </label>
        <div className="space-y-1">
          {QUALIFICATIONS.map((q) => {
            const isAll = q === 'All Qualifications';
            const isSelected = isAll ? !selectedQualification : selectedQualification === q;
            return (
              <button
                key={q}
                onClick={() => onSelectQualification(isAll ? '' : q)}
                className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between ${
                  isSelected
                    ? 'bg-blue-50 text-blue-800 font-semibold border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">{q}</span>
                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0 ml-1"></span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Location & Work Mode */}
      <div className="pt-4 border-t border-slate-100 space-y-4">
        <div>
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-500" />
            Location
          </label>
          <select
            value={selectedCity}
            onChange={(e) => onSelectCity(e.target.value)}
            className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            {CITIES.map((city) => (
              <option key={city} value={city === 'All Cities' ? '' : city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-slate-500" />
            Work Arrangement
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {WORK_MODES.map((mode) => {
              const isAll = mode === 'All Modes';
              const isSelected = isAll ? !selectedWorkMode : selectedWorkMode === mode;
              return (
                <button
                  key={mode}
                  onClick={() => onSelectWorkMode(isAll ? '' : mode)}
                  className={`text-xs px-2 py-1.5 rounded-lg border text-center transition-colors ${
                    isSelected
                      ? 'bg-slate-900 border-slate-900 text-white font-medium'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5. Minimum Salary */}
      <div className="pt-4 border-t border-slate-100">
        <label className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 block">
          Min Salary (LPA)
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {SALARY_RANGES.map((sal) => {
            const isSelected = selectedMinSalary === sal.value;
            return (
              <button
                key={sal.label}
                onClick={() => onSelectMinSalary(sal.value)}
                className={`text-[11px] px-1.5 py-1.5 rounded-lg border text-center transition-colors ${
                  isSelected
                    ? 'bg-emerald-600 border-emerald-600 text-white font-medium'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {sal.label}
              </button>
            );
          })}
        </div>
      </div>

    </div>
  );
}
