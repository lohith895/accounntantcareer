"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  Award,
  Building2,
  CheckCircle2,
  MapPin,
  TrendingUp,
  Quote,
  Star,
  ArrowRight,
  Briefcase,
  Users,
} from "lucide-react";

export default function SuccessStoriesPage() {
  const stories = [
    {
      name: "Anil Varma",
      previousRole: "B.Com Graduate (Fresher)",
      placedRole: "Junior Accounts Executive",
      companyType: "Agro-Trading & Food Processing",
      location: "Guntur, Andhra Pradesh",
      salary: "₹35,000 / month",
      quote:
        "Through AccountantsCareer.com, I paid the ₹299 one-time fee and got screened within 48 hours. The freelance HR recruiter arranged my practical Tally and GST test. Within a week, I received my offer letter for ₹35,000/month in Guntur Autonagar.",
      tags: ["Tally Prime", "GSTR-1 & 3B", "Food Processing"],
    },
    {
      name: "Sowmya Reddy",
      previousRole: "Junior Billing Clerk (₹18,000/mo)",
      placedRole: "Senior GST & TDS Specialist",
      companyType: "Manufacturing & Heavy Engineering",
      location: "Visakhapatnam, Andhra Pradesh",
      salary: "₹48,000 / month",
      quote:
        "Most job portals lump CA roles and B.Com roles together. AccountantsCareer.com is tailored strictly for our accounting industry. My verified Skill Passport highlighted my GSTR-2B ITC reconciliation skills, giving employers full confidence in my practical abilities.",
      tags: ["GSTR-2B ITC", "Form 26Q", "TDS 194Q"],
    },
    {
      name: "Venkat Rao M.",
      previousRole: "Accounts Assistant",
      placedRole: "Accounts Payable (AP) Lead",
      companyType: "Logistics & Supply Chain",
      location: "Hyderabad, Telangana",
      salary: "₹42,000 / month",
      quote:
        "The automated screening process saved me weeks of ghost applications. The recruiter coordinated directly with Deccan Logistics, and my joining was confirmed seamlessly with zero hassle.",
      tags: ["SAP / Tally", "Vendor Payments", "BRS"],
    },
    {
      name: "Pravallika K.",
      previousRole: "M.Com Graduate",
      placedRole: "Junior Bookkeeper & Auditor Assistant",
      companyType: "Wholesale & Distribution",
      location: "NTR District (Vijayawada), AP",
      salary: "₹30,000 / month",
      quote:
        "The practical MCQ assessments showed my balance sheet finalization strengths. I had three interview calls within 5 days across Vijayawada and Guntur. Truly the best platform for accountants in AP.",
      tags: ["Trial Balance", "E-Way Bills", "Excel"],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <div className="bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
          <div className="max-w-5xl mx-auto text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold mb-4 border border-blue-400/30">
              <Award className="w-3.5 h-3.5" />
              Verified Accountant Career Transformations
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
              Real Accountants. Verified Placements.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
              Discover how accountants across Andhra Pradesh and Telangana achieved career breakthroughs through our automated skill verification and dedicated freelance recruiter ecosystem.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>100% Verified Placements</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>7-Day Cooling Retention Window</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Average ₹32,000 - ₹55,000 / mo</span>
              </div>
            </div>
          </div>
        </div>

        {/* Stories Grid */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {stories.map((story, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">{story.name}</h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{story.location}</span>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                      {story.salary}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 mb-4 text-xs">
                    <div className="text-slate-500">
                      Progression:{" "}
                      <span className="line-through text-slate-400 mr-1">{story.previousRole}</span> →{" "}
                      <strong className="text-blue-700 font-semibold">{story.placedRole}</strong>
                    </div>
                    <div className="text-slate-600 mt-1 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>{story.companyType}</span>
                    </div>
                  </div>

                  <div className="relative mb-6">
                    <Quote className="w-6 h-6 text-blue-200 mb-1" />
                    <p className="text-sm text-slate-700 leading-relaxed italic">
                      &quot;{story.quote}&quot;
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-1.5">
                  {story.tags.map((tag, tIdx) => (
                    <span
                      key={tIdx}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* CTA Box */}
          <div className="mt-12 bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-8 sm:p-12 text-white text-center shadow-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ready to write your own accounting career story?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-blue-100 max-w-xl mx-auto">
              Join thousands of accountants across Andhra Pradesh & Telangana. Setup your reusable profile and unlock unlimited job applications.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/register"
                className="px-6 py-3 rounded-xl bg-white text-blue-600 font-bold text-sm shadow-md hover:bg-blue-50 transition-colors"
              >
                Register as Accountant (₹299 One-Time)
              </Link>
              <Link
                href="/jobs"
                className="px-6 py-3 rounded-xl bg-blue-800/80 hover:bg-blue-800 text-white font-semibold text-sm transition-colors border border-blue-400/30"
              >
                Browse Accounting Jobs
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

