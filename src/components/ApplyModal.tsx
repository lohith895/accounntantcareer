'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Job, AccountantQualification } from '@/types/job';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  CreditCard,
  ShieldCheck,
  ArrowRight,
  Lock,
  Sparkles,
} from 'lucide-react';

interface ApplyModalProps {
  job: Job | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const QUALIFICATIONS: AccountantQualification[] = [
  'B.Com (Bachelor of Commerce)',
  'M.Com (Master of Commerce)',
  'BBA (Finance / Accounts)',
  'Diploma in Financial Accounting (DFA)',
  'Tally Certified Professional',
  'Certified Bookkeeper',
  'Inter CA / Semi-Qualified',
  'MBA Finance',
  'Any Graduate with Accounting Diploma',
];

const SOFTWARES = [
  'Tally Prime',
  'Tally ERP 9',
  'Zoho Books',
  'Busy Accounting',
  'QuickBooks Online',
  'Marg ERP 9+',
  'SAP FICO (End User)',
  'Advanced MS Excel (VLOOKUP, Pivot, BRS)',
];

export default function ApplyModal({ job, isOpen, onClose, onSuccess }: ApplyModalProps) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [formData, setFormData] = useState({
    candidateName: '',
    email: '',
    phone: '',
    city: '',
    qualification: 'B.Com (Bachelor of Commerce)' as AccountantQualification,
    tallyExperience: '',
    experienceYears: '2',
    currentEmployer: '',
    currentSalary: '',
    expectedSalary: '',
    noticePeriodDays: '15',
    softwareProficiency: ['Tally Prime'] as string[],
    resumeUrl: '',
    coverNote: '',
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [needsPayment, setNeedsPayment] = useState(false);

  // Pre-fill applicant details when the authenticated user loads/changes.
  // Adjusting state during render (instead of in an effect) avoids an extra render pass.
  const [prefilledUser, setPrefilledUser] = useState<typeof user>(null);
  if (user !== prefilledUser) {
    setPrefilledUser(user);
    if (user && user.role === 'APPLICANT') {
      setFormData((prev) => ({
        ...prev,
        candidateName: prev.candidateName || user.fullName || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
        city: prev.city || user.applicant?.currentCity || '',
        experienceYears:
          user.applicant?.totalExperienceYears !== undefined
            ? String(user.applicant.totalExperienceYears)
            : prev.experienceYears,
      }));
    }
  }

  // Reset transient modal state whenever the modal opens or the job changes
  const modalKey = isOpen ? `open:${job?.id ?? ''}` : 'closed';
  const [prevModalKey, setPrevModalKey] = useState(modalKey);
  if (modalKey !== prevModalKey) {
    setPrevModalKey(modalKey);
    if (isOpen) {
      setError('');
      setNeedsPayment(false);
      setSubmitted(false);
    }
  }

  if (!isOpen || !job) return null;

  const isApplicant = user?.role === 'APPLICANT';
  const isPaymentDone = Boolean(isApplicant && user?.applicant?.isEntitled);
  const paymentPageUrl = `/payment?jobId=${encodeURIComponent(job.id)}`;

  const handleGoToPaymentPage = () => {
    onClose();
    router.push(paymentPageUrl);
  };

  const handleSoftwareToggle = (soft: string) => {
    setFormData((prev) => ({
      ...prev,
      softwareProficiency: prev.softwareProficiency.includes(soft)
        ? prev.softwareProficiency.filter((s) => s !== soft)
        : [...prev.softwareProficiency, soft],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setNeedsPayment(false);

    try {
      await apiFetch('/api/applications', {
        method: 'POST',
        body: JSON.stringify({ vacancyId: job.id }),
      });

      setSubmitted(true);
      if (onSuccess) onSuccess();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onClose();
          router.push(`/login?redirect=${encodeURIComponent(paymentPageUrl)}`);
          return;
        }
        if (err.status === 402) {
          setNeedsPayment(true);
        }
        setError(err.message);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Loading session state
  if (authLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 p-8 flex flex-col items-center gap-3 max-w-sm w-full">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-semibold text-slate-700">Checking payment & eligibility...</p>
        </div>
      </div>
    );
  }

  // Non-applicant role guard (Employer / HR / Admin clicking Apply Now)
  if (user && !isApplicant) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden p-6 sm:p-8 text-center space-y-4">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Accountant Account Required</h3>
          <p className="text-sm text-slate-600">
            You are currently signed in as <strong>{user.role.replace('_', ' ')}</strong>. Please sign in with an Accountant (Job Seeker) account to apply for vacancies.
          </p>
          <button
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // PAYMENT NOT DONE -> Show Payment Required Popup with redirection to Payment Page
  if (!isPaymentDone || needsPayment) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8">
          {/* Popup Header */}
          <div className="bg-gradient-to-r from-slate-900 via-emerald-900 to-teal-900 text-white p-6 relative">
            <button
              onClick={onClose}
              aria-label="Close popup"
              className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold bg-amber-400/20 border border-amber-300/30 text-amber-200 px-3 py-1 rounded-full">
              <Lock className="w-3.5 h-3.5" />
              <span>Payment Required to Apply</span>
            </div>
            <h2 className="text-xl font-bold text-white mt-3">
              Unlock Job Application
            </h2>
            <p className="text-sm text-emerald-100 mt-1 line-clamp-1">
              {job.title} • {job.company} ({job.salaryLabel})
            </p>
          </div>

          {/* Popup Body */}
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  One-Time Platform Activation
                </span>
                <p className="text-xs text-slate-600 mt-0.5">
                  Valid for 180 days • Apply to unlimited vacancies
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-2xl font-black text-emerald-800">₹299</span>
                <span className="block text-[10px] font-semibold text-emerald-600 uppercase">
                  One-Time
                </span>
              </div>
            </div>

            <div className="space-y-2.5 text-sm text-slate-600">
              <p className="font-medium text-slate-800">
                Complete your one-time payment to immediately fill and submit this job application:
              </p>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Instant access to the <strong>{job.title}</strong> job application form
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Unlimited applications to verified accounting &amp; Tally openings
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Direct profile forwarding to HR recruiters &amp; hiring managers
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-100">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                100% secure checkout via Razorpay (UPI, Cards, NetBanking). After payment, you will return directly to this application.
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Not Now
              </button>
              <button
                type="button"
                onClick={handleGoToPaymentPage}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md hover:shadow-lg transition-all"
              >
                <CreditCard className="w-4 h-4" />
                <span>Proceed to Payment Page</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PAYMENT WAS DONE -> Render Full Job Application Form
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-800 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="text-xs font-semibold bg-emerald-500/30 text-emerald-200 px-2.5 py-1 rounded-full uppercase tracking-wider">
            Job Application • Verified Pass Active
          </span>
          <h2 className="text-xl font-bold text-white mt-2">
            Apply for {job.title}
          </h2>
          <p className="text-sm text-emerald-100 mt-0.5">
            {job.company} • {job.location} ({job.salaryLabel})
          </p>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-8 max-h-[75vh] overflow-y-auto">
          {submitted ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900">Application Submitted!</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Your application for <strong>{job.title}</strong> at <strong>{job.company}</strong> has been forwarded to the hiring manager. They will review your accounting skills and get in touch.
              </p>
              <button
                onClick={() => {
                  setSubmitted(false);
                  onClose();
                }}
                className="mt-6 px-6 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow transition-all"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Personal Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.candidateName}
                    onChange={(e) => setFormData({ ...formData, candidateName: e.target.value })}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="ramesh.accounts@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Mobile Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Current City *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="e.g. Vijayawada, Visakhapatnam, Hyderabad"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Education & Experience */}
              <div className="pt-2 border-t border-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Highest Education *
                    </label>
                    <select
                      value={formData.qualification}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          qualification: e.target.value as AccountantQualification,
                        })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {QUALIFICATIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Tally / Practical Accounting Experience
                    </label>
                    <input
                      type="text"
                      value={formData.tallyExperience}
                      onChange={(e) => setFormData({ ...formData, tallyExperience: e.target.value })}
                      placeholder="e.g. 3 yrs in Tally Prime, BRS & GST filing"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Experience & Salary Expectations */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Total Experience (Years)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={formData.experienceYears}
                    onChange={(e) => setFormData({ ...formData, experienceYears: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Current Salary
                  </label>
                  <input
                    type="text"
                    value={formData.currentSalary}
                    onChange={(e) => setFormData({ ...formData, currentSalary: e.target.value })}
                    placeholder="e.g. ₹28,000/mo or ₹3.5 LPA"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Notice Period (Days)
                  </label>
                  <select
                    value={formData.noticePeriodDays}
                    onChange={(e) => setFormData({ ...formData, noticePeriodDays: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="0">Immediate Joining</option>
                    <option value="7">7 Days</option>
                    <option value="15">15 Days</option>
                    <option value="30">30 Days</option>
                  </select>
                </div>
              </div>

              {/* Software Skills Checkboxes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                  Accounting Software Hands-on Experience
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SOFTWARES.map((soft) => {
                    const isChecked = formData.softwareProficiency.includes(soft);
                    return (
                      <button
                        type="button"
                        key={soft}
                        onClick={() => handleSoftwareToggle(soft)}
                        className={`text-xs px-2.5 py-2 rounded-lg border text-left font-medium transition-all ${
                          isChecked
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {isChecked ? '✓ ' : '+ '}
                        {soft}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Resume Link & Pitch */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Resume Link (Google Drive / LinkedIn / Dropbox)
                  </label>
                  <input
                    type="url"
                    value={formData.resumeUrl}
                    onChange={(e) => setFormData({ ...formData, resumeUrl: e.target.value })}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Paste a link to your resume or Google Drive document.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Brief Summary / Key Duties Handled
                  </label>
                  <textarea
                    rows={3}
                    value={formData.coverNote}
                    onChange={(e) => setFormData({ ...formData, coverNote: e.target.value })}
                    placeholder="Highlight your experience with day-to-day voucher entry, monthly GSTR-3B filing, bank reconciliation, or billing..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md hover:shadow-lg disabled:opacity-50 transition-all"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit Application
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
