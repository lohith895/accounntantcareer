"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  Sparkles,
  BookOpen,
  Award,
  CheckCircle2,
  FileSpreadsheet,
  Calculator,
  Laptop,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
} from "lucide-react";

export default function EnhanceSkillsPage() {
  const skillTracks = [
    {
      title: "Tally Prime Practical Operations & Shortcuts",
      duration: "2 Weeks (Weekend)",
      level: "Beginner to Advanced",
      description:
        "Master voucher entries, cost center allocations, multi-currency invoicing, bank reconciliation (auto & manual), and generating instant MIS profit & loss statements.",
      topics: [
        "Gateway shortcuts and rapid data entry",
        "Bank Reconciliation Statement (BRS)",
        "Inventory tracking & batch-wise expiry",
        "Year-end ledger finalisation in Tally",
      ],
      impact: "+40% Shortlist Rate for Junior Accountants",
    },
    {
      title: "GST Return Filing & GSTR-2B ITC Reconciliation",
      duration: "3 Weeks (Weekend)",
      level: "Intermediate",
      description:
        "In-depth statutory compliance training covering GSTR-1, GSTR-3B tax calculations, automated 2B ITC mismatch detection, and E-Way bill generation under AP & TS GST jurisdictions.",
      topics: [
        "GSTR-1 outward supply classification",
        "GSTR-3B liability computation & reverse charge",
        "Section 16(2)(aa) ITC matching & vendor follow-ups",
        "E-Way bill and E-Invoice generation",
      ],
      impact: "+55% Shortlist Rate for Senior Accountants",
    },
    {
      title: "TDS Deductions, Challan 281 & Form 26Q",
      duration: "2 Weeks",
      level: "Intermediate",
      description:
        "Practical statutory TDS computation under Sections 194C (contractors), 194J (professional fees), 194Q (purchase of goods), monthly challan deposits, and quarterly 26Q return preparation.",
      topics: [
        "Threshold limits & PAN verification",
        "Challan 281 generation & online payment",
        "Form 26Q quarterly returns & Form 16A generation",
        "TDS correction statements & demand resolution",
      ],
      impact: "Mandatory for Manufacturing & Corporate Roles",
    },
    {
      title: "Advanced MS Excel for Corporate Accountants",
      duration: "2 Weeks",
      level: "All Levels",
      description:
        "Become indispensable with advanced financial modeling tools: XLOOKUP, INDEX/MATCH, dynamic Pivot Tables, data validation, and automated financial depreciation schedules.",
      topics: [
        "XLOOKUP & VLOOKUP with nested IF statements",
        "Interactive Pivot Tables & Slicers",
        "Bank reconciliation using conditional formatting",
        "Depreciation schedules as per Companies Act 2013",
      ],
      impact: "Required by 90% of Employers across AP & TS",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <div className="bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
          <div className="max-w-5xl mx-auto text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold mb-4 border border-indigo-400/30">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Accountant Skill Acceleration & Verification
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
              Enhance Practical Skills. Double Your Salary.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
              Bridge your knowledge gaps with industry-aligned accounting modules. In partnership with **STEPWAY TRAININGS**, acquire verified badges that recruiters prioritize.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/applicant/dashboard"
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2"
              >
                <Award className="w-4 h-4" />
                Take Free Skill Assessment
              </Link>
              <a
                href="#modules"
                className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm border border-slate-700 transition-colors"
              >
                View Skill Tracks
              </a>
            </div>
          </div>
        </div>

        {/* Value Prop Banner */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-md grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-2">
                <Laptop className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">100% Practical Scenarios</h3>
              <p className="text-xs text-slate-500 mt-1">Real sales invoices, actual GSTR-2B datasets & bank statements</p>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Verified Skill Passport</h3>
              <p className="text-xs text-slate-500 mt-1">Scores verified directly on your profile for employers</p>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-2">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Zero-Coercion Rule</h3>
              <p className="text-xs text-slate-500 mt-1">Courses are 100% voluntary; unlimited job applications remain free</p>
            </div>
          </div>
        </div>

        {/* Modules Section */}
        <div id="modules" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              High-Demand Accounting Skill Tracks
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Curated exclusively for commercial, trading, and manufacturing sectors across Andhra Pradesh and Telangana.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {skillTracks.map((track, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700">
                      {track.level}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      Duration: {track.duration}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-slate-900 mb-2">{track.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed mb-6">{track.description}</p>

                  <div className="mb-6">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Key Competencies Covered:
                    </div>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {track.topics.map((topic, tIdx) => (
                        <li key={tIdx} className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>{topic}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                    {track.impact}
                  </span>
                  <Link
                    href="/applicant/dashboard"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    View in Dashboard <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* STEPWAY TRAININGS PARTNERSHIP CARD */}
          <div className="mt-16 p-8 sm:p-10 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border border-indigo-900 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-2xl">
              <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold font-mono">
                Official Upskilling Partner
              </span>
              <h3 className="text-2xl font-bold text-white mt-3">
                STEPWAY TRAININGS — Practical Accounting Bootcamps
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Stepway Trainings provides intensive weekend workshops across Vijayawada, Visakhapatnam, Guntur, and Hyderabad with live Tally Prime software simulations and actual GST portal filing setups.
              </p>
            </div>
            <Link
              href="/register"
              className="px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm shadow-lg shadow-amber-400/20 transition-all shrink-0"
            >
              Get Verified Profile
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

