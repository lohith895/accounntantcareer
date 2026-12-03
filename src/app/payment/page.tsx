'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';
import { BackendVacancy, mapVacancyToJob } from '@/lib/vacancy-mapper';
import { Job } from '@/types/job';
import {
  CreditCard,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Building2,
  MapPin,
  Sparkles,
  AlertCircle,
  Loader2,
  Lock,
} from 'lucide-react';

interface RazorpaySuccessPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayWindow {
  Razorpay?: new (options: Record<string, unknown>) => {
    open: () => void;
    on?: (event: string, cb: (resp: unknown) => void) => void;
  };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as unknown as RazorpayWindow).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function PaymentPageContent() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const jobId = searchParams.get('jobId');
  const [targetJob, setTargetJob] = useState<Job | null>(null);
  const [processing, setProcessing] = useState(false);
  const [paymentCompleted, setPaymentCompleted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;
    let active = true;
    apiFetch<BackendVacancy | { vacancy?: BackendVacancy }>(`/api/vacancies/${jobId}`)
      .then((res) => {
        if (!active) return;
        const raw = 'vacancy' in res && res.vacancy ? res.vacancy : (res as BackendVacancy);
        if (raw && raw.id) {
          setTargetJob(mapVacancyToJob(raw));
        }
      })
      .catch(() => {
        // Non-blocking if vacancy preview cannot be fetched
      });
    return () => {
      active = false;
    };
  }, [jobId]);

  const currentPaymentPath = jobId
    ? `/payment?jobId=${encodeURIComponent(jobId)}`
    : '/payment';

  const postPaymentDestination = jobId
    ? `/jobs/${encodeURIComponent(jobId)}?apply=true`
    : '/jobs';

  const isApplicant = user?.role === 'APPLICANT';
  const isAlreadyPaid = Boolean(isApplicant && user?.applicant?.isEntitled);

  const handlePayNow = async () => {
    setErrorMessage(null);
    setProcessing(true);

    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const order = await apiFetch<{
        orderId: string;
        amountPaise: number;
        currency: string;
        keyId: string;
      }>('/api/payments/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({}),
      });

      const scriptReady = await loadRazorpayScript();
      const RazorpayCtor = (window as unknown as RazorpayWindow).Razorpay;

      if (!scriptReady || !RazorpayCtor) {
        setErrorMessage(
          'Unable to load Razorpay Checkout. Please verify your internet connection and try again.',
        );
        setProcessing(false);
        return;
      }

      const rzp = new RazorpayCtor({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'AccountantsCareer.com',
        description: targetJob
          ? `Job Application Activation — ${targetJob.title}`
          : 'One-Time ₹299 Job Application Activation',
        order_id: order.orderId,
        prefill: {
          name: user?.fullName || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: {
          color: '#059669',
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
          },
        },
        handler: async (resp: RazorpaySuccessPayload) => {
          try {
            await apiFetch('/api/payments/verify', {
              method: 'POST',
              body: JSON.stringify({
                orderId: resp.razorpay_order_id,
                paymentId: resp.razorpay_payment_id,
                signature: resp.razorpay_signature,
              }),
            });
            await refreshUser();
            setPaymentCompleted(true);
            setProcessing(false);
            setTimeout(() => {
              router.push(postPaymentDestination);
            }, 1200);
          } catch (verifyErr) {
            setProcessing(false);
            setErrorMessage(
              verifyErr instanceof ApiError
                ? verifyErr.message
                : 'Payment verification failed. Please contact support if amount was debited.',
            );
          }
        },
      });

      if (rzp.on) {
        rzp.on('payment.failed', () => {
          setProcessing(false);
          setErrorMessage('Payment was declined or cancelled. Please try again.');
        });
      }

      rzp.open();
    } catch (err) {
      setProcessing(false);
      if (err instanceof ApiError) {
        if (err.status === 409) {
          await refreshUser();
          router.push(postPaymentDestination);
          return;
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          'Unable to initialize payment order right now. Please ensure Razorpay keys are configured.',
        );
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Top Breadcrumb */}
      <div className="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            href={jobId ? `/jobs/${jobId}` : '/jobs'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {jobId ? 'Back to Job Details' : 'Back to Job Openings'}
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Lock className="w-3.5 h-3.5" />
            256-Bit SSL Secured Checkout
          </span>
        </div>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Selected Job Banner (when redirected from Apply Now) */}
        {targetJob && (
          <div className="mb-8 bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Selected Job Application
              </span>
              <h2 className="text-lg font-bold text-slate-900 pt-1">{targetJob.title}</h2>
              <p className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  {targetJob.company}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {targetJob.location}
                </span>
              </p>
            </div>
            <div className="shrink-0 sm:text-right">
              <span className="inline-block text-sm font-extrabold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-100">
                {targetJob.salaryLabel}
              </span>
              <span className="block text-[11px] text-slate-400 mt-1">
                Application unlocks immediately after payment
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Benefits & Plan Details */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  <Sparkles className="w-3.5 h-3.5" />
                  Accountant Application Pass
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">
                  Activate Unlimited Job Applications
                </h1>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Complete your one-time platform activation to fill job applications, connect directly with verified employers, and unlock HR recruiter screening across AP &amp; Telangana.
                </p>
              </div>

              <div className="space-y-3.5 pt-2 border-t border-slate-100">
                {[
                  {
                    title: 'Immediate Job Application Access',
                    desc: 'Fill and submit applications right away for Junior Accountant, Senior Accountant, Tally Prime, and GST/TDS roles.',
                  },
                  {
                    title: 'Unlimited Applications for 180 Days',
                    desc: 'Pay once (₹299) and apply to as many verified vacancies as you want with zero per-job fees.',
                  },
                  {
                    title: 'Direct HR & Employer Shortlisting',
                    desc: 'Your profile and Verified Accountant Skill Passport are shared directly with hiring managers.',
                  },
                  {
                    title: 'Real-Time Application & Interview Tracking',
                    desc: 'Track screening notes, scheduled video interviews, and formal job offers from your dashboard.',
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Payment Checkout Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
              <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white p-6">
                <span className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">
                  Payment Summary
                </span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-3xl font-black">₹299</span>
                  <span className="text-xs text-emerald-200 font-medium">
                    One-time • Valid 180 Days
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="space-y-2.5 text-xs sm:text-sm border-b border-slate-100 pb-4">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Platform Application Pass</span>
                    <span className="font-semibold text-slate-900">₹299.00</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Job Applications Limit</span>
                    <span className="font-semibold text-emerald-700">Unlimited</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-900 font-bold pt-2 border-t border-slate-100 text-base">
                    <span>Total Payable</span>
                    <span>₹299.00</span>
                  </div>
                </div>

                {errorMessage && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {authLoading ? (
                  <div className="py-6 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                    <span>Verifying your account...</span>
                  </div>
                ) : !user ? (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                      Please sign in or create your free Accountant account first so your ₹299 pass is linked to your profile.
                    </div>
                    <Link
                      href={`/login?redirect=${encodeURIComponent(currentPaymentPath)}`}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
                    >
                      <span>Sign In to Pay &amp; Apply</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/register?redirect=${encodeURIComponent(currentPaymentPath)}`}
                      className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <span>New Candidate? Create Accountant Account</span>
                    </Link>
                  </div>
                ) : !isApplicant ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
                    <p className="font-bold">Accountant Role Required</p>
                    <p>
                      You are signed in as <strong>{user.role.replace('_', ' ')}</strong>. Only Accountant job-seeker accounts require the ₹299 application pass.
                    </p>
                  </div>
                ) : isAlreadyPaid || paymentCompleted ? (
                  <div className="space-y-4 text-center py-2">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Payment Active &amp; Verified!
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        You can now fill and submit your job application immediately.
                      </p>
                    </div>
                    <Link
                      href={postPaymentDestination}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
                    >
                      <span>
                        {jobId ? 'Continue to Job Application' : 'Browse & Apply for Jobs'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      Paying as <strong className="text-slate-800">{user.fullName}</strong> ({user.email})
                    </div>
                    <button
                      type="button"
                      onClick={handlePayNow}
                      disabled={processing}
                      className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      {processing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Opening Razorpay Checkout...</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          <span>Pay ₹299 &amp; Apply Now</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Powered by Razorpay • Supports UPI, Cards, NetBanking &amp; Wallets</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="text-sm font-semibold text-slate-500 animate-pulse">
            Loading payment checkout...
          </div>
        </div>
      }
    >
      <PaymentPageContent />
    </Suspense>
  );
}
