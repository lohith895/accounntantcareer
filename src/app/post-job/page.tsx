'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { apiFetch } from '@/lib/api';
import { 
  Building2, 
  PlusCircle, 
  Briefcase, 
  Award, 
  FileSpreadsheet, 
  MapPin, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  UserCheck
} from 'lucide-react';
import { 
  CompanyType, 
  AccountantRoleCategory, 
  WorkMode, 
  JobType, 
  AccountantQualification, 
  AccountingSoftware 
} from '@/types/job';

const COMPANY_TYPES: CompanyType[] = [
  'Manufacturing SME',
  'Trading & Distribution',
  'Retail & E-commerce',
  'Corporate MNC',
  'Accounting KPO / BPO',
  'Proprietorship / Small Business'
];

const ROLES_LIST: AccountantRoleCategory[] = [
  'Junior Accountant',
  'Senior Accountant',
  'Accounts Executive',
  'Accounts Payable (AP) Specialist',
  'Accounts Receivable (AR) & Billing',
  'GST & TDS Filing Accountant',
  'Bookkeeper (Zoho / QuickBooks)',
  'Payroll & Statutory Compliance (PF/ESIC)',
  'Inventory & Store Accountant',
  'Assistant Accounts Manager'
];

const QUALIFICATIONS_LIST: AccountantQualification[] = [
  'B.Com (Bachelor of Commerce)',
  'M.Com (Master of Commerce)',
  'BBA (Finance / Accounts)',
  'Diploma in Financial Accounting (DFA)',
  'Tally Certified Professional',
  'Certified Bookkeeper',
  'Inter CA / Semi-Qualified',
  'MBA Finance',
  'Any Graduate with Accounting Diploma'
];

const SOFTWARES_LIST: AccountingSoftware[] = [
  'Tally Prime',
  'Tally ERP 9',
  'Zoho Books',
  'Busy Accounting',
  'QuickBooks Online',
  'Marg ERP 9+',
  'SAP FICO (End User)',
  'Winman / Computax',
  'Advanced MS Excel (VLOOKUP, Pivot, BRS)'
];

export default function PostJobPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    company: '',
    companyType: 'Manufacturing SME' as CompanyType,
    location: '',
    city: 'Mumbai',
    workMode: 'On-site' as WorkMode,
    jobType: 'Full-Time' as JobType,
    category: 'Senior Accountant' as AccountantRoleCategory,
    qualifications: ['B.Com (Bachelor of Commerce)'] as AccountantQualification[],
    software: ['Tally Prime'] as AccountingSoftware[],
    experienceMin: '2',
    experienceMax: '5',
    salaryMinLPA: '3.6',
    salaryMaxLPA: '5.5',
    salaryLabel: '₹3.6 - 5.5 LPA',
    isFresherFriendly: false,
    urgentHiring: true,
    description: '',
    responsibilitiesText: '',
    requirementsText: '',
    benefitsText: '',
    contactEmail: '',
    deadline: '',
  });

  const handleQualificationToggle = (q: AccountantQualification) => {
    setFormData((prev) => ({
      ...prev,
      qualifications: prev.qualifications.includes(q)
        ? prev.qualifications.filter((item) => item !== q)
        : [...prev.qualifications, q],
    }));
  };

  const handleSoftwareToggle = (s: AccountingSoftware) => {
    setFormData((prev) => ({
      ...prev,
      software: prev.software.includes(s)
        ? prev.software.filter((item) => item !== s)
        : [...prev.software, s],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (formData.qualifications.length === 0) {
      setError('Please select at least one qualification requirement.');
      setLoading(false);
      return;
    }

    try {
      const responsibilities = formData.responsibilitiesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean);

      const requirements = formData.requirementsText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean);

      const benefits = formData.benefitsText
        .split('\n')
        .map((b) => b.trim())
        .filter(Boolean);

      const employmentType =
        formData.jobType === 'Part-Time'
          ? 'PART_TIME'
          : formData.jobType === 'Contract'
            ? 'CONTRACT'
            : 'FULL_TIME';

      const created = await apiFetch<{ id: string }>('/api/vacancies', {
        method: 'POST',
        body: JSON.stringify({
          jobTitle: formData.title,
          category: formData.category,
          state: 'Andhra Pradesh',
          district: formData.city || 'Visakhapatnam',
          cityArea: formData.location || formData.city || 'Main Office',
          salaryMinLPA: Number(formData.salaryMinLPA) || 3,
          salaryMaxLPA: Number(formData.salaryMaxLPA) || 5,
          minExperienceYears: Number(formData.experienceMin) || 0,
          maxExperienceYears: Number(formData.experienceMax) || 5,
          requiredQualification: formData.qualifications[0],
          accountingSkills: requirements.length > 0 ? requirements : ['Tally Prime', 'GST Filing'],
          softwareRequirements: formData.software.length > 0 ? formData.software : ['Tally Prime'],
          rawDescription:
            formData.description.length >= 20
              ? formData.description
              : `${formData.description} — Practical accounting role for ${formData.category}.`,
          responsibilities,
          employmentType,
        }),
      });

      await apiFetch(`/api/vacancies/${created.id}/enhance-description`, {
        method: 'POST',
        body: JSON.stringify({
          guidance: 'Polish grammar and structure clearly from description, responsibilities, and candidate profile.',
        }),
      }).catch(() => undefined);

      await apiFetch(`/api/vacancies/${created.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ comment: 'Submitted via Employer Post-Job form' }),
      });

      setSuccess(true);
      setTimeout(() => {
        router.push(`/jobs/${created.id}`);
      }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Header */}
      <div className="bg-slate-900 text-white py-10 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-4xl mx-auto">
          <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider bg-emerald-950 px-3 py-1 rounded-full border border-emerald-800">
            Employer Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-3">
            Post an Accountant Job Vacancy
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Hire qualified Junior Accountants, Senior Accountants, Tally Operators, and Bookkeepers directly.
          </p>
        </div>
      </div>

      {/* Main Form Container */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10">
          
          {success ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">Job Opening Submitted!</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Your AI-enhanced accountant vacancy has been submitted for admin approval and will appear on the Jobs Board and HR Recruiter queue once published.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-8">
              {error && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Section 1: Company & Role */}
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  Company & Role Info
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      placeholder="e.g. Apex Packaging Industries Pvt Ltd"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Business / Industry Type *
                    </label>
                    <select
                      value={formData.companyType}
                      onChange={(e) => setFormData({ ...formData, companyType: e.target.value as CompanyType })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      {COMPANY_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Job Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="e.g. Senior Accountant - Tally Prime & GST Finalization"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Accountant Role Category *
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value as AccountantRoleCategory })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      {ROLES_LIST.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Location & Work Mode */}
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  Location & Work Arrangement
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      City *
                    </label>
                    <select
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="Mumbai">Mumbai</option>
                      <option value="Delhi NCR">Delhi NCR</option>
                      <option value="Bengaluru">Bengaluru</option>
                      <option value="Chennai">Chennai</option>
                      <option value="Hyderabad">Hyderabad</option>
                      <option value="Pune">Pune</option>
                      <option value="Ahmedabad">Ahmedabad</option>
                      <option value="Kolkata">Kolkata</option>
                      <option value="Remote">Remote / Work From Home</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Area / Address
                    </label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="e.g. Andheri East, Mumbai"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Work Mode *
                    </label>
                    <select
                      value={formData.workMode}
                      onChange={(e) => setFormData({ ...formData, workMode: e.target.value as WorkMode })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="On-site">On-site (Office/Factory)</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Remote">Remote / WFH</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100">
                    <input
                      type="checkbox"
                      checked={formData.isFresherFriendly}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          isFresherFriendly: e.target.checked,
                          jobType: e.target.checked ? 'Trainee / Fresher' : 'Full-Time',
                        })
                      }
                      className="w-4 h-4 text-emerald-600 rounded"
                    />
                    <span className="text-xs font-semibold text-slate-800">
                      Fresher Friendly / Trainee Accountant Position
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100">
                    <input
                      type="checkbox"
                      checked={formData.urgentHiring}
                      onChange={(e) => setFormData({ ...formData, urgentHiring: e.target.checked })}
                      className="w-4 h-4 text-rose-600 rounded"
                    />
                    <span className="text-xs font-semibold text-slate-800">
                      Immediate Joining / Urgent Requirement
                    </span>
                  </label>
                </div>
              </div>

              {/* Section 3: Qualifications & Software */}
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-600" />
                  Required Education & Accounting Software
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                    Acceptable Qualifications *
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {QUALIFICATIONS_LIST.map((q) => {
                      const selected = formData.qualifications.includes(q);
                      return (
                        <button
                          type="button"
                          key={q}
                          onClick={() => handleQualificationToggle(q)}
                          className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                            selected
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {selected ? '✓ ' : '+ '}
                          {q}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                    Software Proficiencies Expected
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SOFTWARES_LIST.map((s) => {
                      const selected = formData.software.includes(s);
                      return (
                        <button
                          type="button"
                          key={s}
                          onClick={() => handleSoftwareToggle(s)}
                          className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                            selected
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {selected ? '✓ ' : '+ '}
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Section 4: Experience & Salary */}
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-emerald-600" />
                  Experience & Salary Offered
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Min Experience (Yrs)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.experienceMin}
                      onChange={(e) => setFormData({ ...formData, experienceMin: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Max Experience (Yrs)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.experienceMax}
                      onChange={(e) => setFormData({ ...formData, experienceMax: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Max Salary (LPA)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={formData.salaryMaxLPA}
                      onChange={(e) => setFormData({ ...formData, salaryMaxLPA: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Display Salary Text *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.salaryLabel}
                      onChange={(e) => setFormData({ ...formData, salaryLabel: e.target.value })}
                      placeholder="e.g. ₹3.5 - 5.5 LPA or ₹25,000 - 35,000/mo"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Section 5: Description & Daily Duties */}
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
                  Role Duties & Candidate Requirements
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Job Description *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe daily accounting operations, books handled, and team structure..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Daily Responsibilities (One per line)
                    </label>
                    <textarea
                      rows={5}
                      value={formData.responsibilitiesText}
                      onChange={(e) => setFormData({ ...formData, responsibilitiesText: e.target.value })}
                      placeholder="Daily voucher entry in Tally Prime&#10;Monthly Bank Reconciliation (BRS)&#10;Monthly GSTR-1 and GSTR-3B filings&#10;Vendor payment ledger verification"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Candidate Profile (One per line)
                    </label>
                    <textarea
                      rows={5}
                      value={formData.requirementsText}
                      onChange={(e) => setFormData({ ...formData, requirementsText: e.target.value })}
                      placeholder="B.Com or M.Com degree holder&#10;Good knowledge of Tally Prime shortcuts&#10;Hands-on Excel (VLOOKUP, Pivot) skills"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Contact Email for Applications *
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.contactEmail}
                      onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                      placeholder="accounts.hiring@company.in"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Application Deadline (Optional)
                    </label>
                    <input
                      type="date"
                      value={formData.deadline}
                      onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  Your listing will be submitted for admin approval and published to AccountantsCareer.com once approved.
                </p>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit Accountant Opening
                </button>
              </div>

            </form>
          )}

        </div>
      </div>

      <Footer />
    </div>
  );
}
