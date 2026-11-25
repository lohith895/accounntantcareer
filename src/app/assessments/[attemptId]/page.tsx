"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Clock, CheckCircle2, AlertCircle, ArrowLeft, Send, Save } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

interface AssessmentQuestion {
  id: string;
  type: "MCQ" | "MULTI_SELECT" | "TRUE_FALSE" | "NUMERICAL" | "WRITTEN" | "PRACTICAL" | "FILE_UPLOAD";
  prompt: string;
  options?: string[];
  maxMarks: number;
}

interface AnswerEntry {
  value?: string | string[] | number | boolean;
  fileKey?: string;
}

interface AttemptDetail {
  id: string;
  templateId: string;
  versionId: string;
  attemptNo: number;
  status: "IN_PROGRESS" | "SUBMITTED" | "SCORED" | "AUTO_SUBMITTED";
  startedAt: string;
  deadlineAt: string;
  submittedAt?: string;
  objectiveScore?: number;
  subjectiveScore?: number;
  totalScore?: number;
  maxScore?: number;
  percentage?: number;
  passed?: boolean;
  questions: AssessmentQuestion[];
  answers: Record<string, AnswerEntry>;
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function AssessmentAttemptPage() {
  const params = useParams<{ attemptId: string }>();
  const router = useRouter();
  const attemptId = params.attemptId;

  const [attempt, setAttempt] = useState<AttemptDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnswerEntry>>({});
  const [loading, setLoading] = useState(true);
  const [savingQid, setSavingQid] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  useEffect(() => {
    let active = true;
    apiFetch<AttemptDetail>(`/api/attempts/${attemptId}`)
      .then((data) => {
        if (!active) return;
        setAttempt(data);
        setAnswers(data.answers ?? {});
        setRemainingMs(Math.max(0, new Date(data.deadlineAt).getTime() - Date.now()));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load assessment attempt");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId]);

  useEffect(() => {
    if (!attempt || attempt.status !== "IN_PROGRESS") return;
    const timer = setInterval(() => {
      const left = Math.max(0, new Date(attempt.deadlineAt).getTime() - Date.now());
      setRemainingMs(left);
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt]);

  const handleSaveAnswer = async (qid: string, entry: AnswerEntry) => {
    setAnswers((prev) => ({ ...prev, [qid]: entry }));
    if (!attempt || attempt.status !== "IN_PROGRESS") return;
    try {
      setSavingQid(qid);
      await apiFetch(`/api/attempts/${attemptId}/answers/${qid}`, {
        method: "PUT",
        body: JSON.stringify(entry),
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Autosave failed");
    } finally {
      setSavingQid(null);
    }
  };

  const handleSubmit = async () => {
    if (!attempt || submitting) return;
    try {
      setSubmitting(true);
      setError(null);
      const updated = await apiFetch<AttemptDetail>(`/api/attempts/${attemptId}/submit`, {
        method: "POST",
      });
      setAttempt(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit assessment");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-600 text-sm">
        Loading assessment...
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 p-6">
        <AlertCircle className="w-8 h-8 text-rose-500" />
        <p className="text-sm text-slate-700">{error ?? "Assessment attempt not found."}</p>
        <Link href="/applicant/dashboard" className="text-sm font-semibold text-blue-600 hover:underline">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const isCompleted = attempt.status !== "IN_PROGRESS";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/applicant/dashboard")}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
              aria-label="Back to dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Skill Assessment — Attempt #{attempt.attemptNo}
              </h1>
              <p className="text-xs text-slate-500">Status: {attempt.status}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!isCompleted && (
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                  remainingMs < 60_000
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : "bg-slate-100 text-slate-800"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatRemaining(remainingMs)}</span>
              </div>
            )}

            {!isCompleted && (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? "Submitting..." : "Submit Assessment"}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-5">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isCompleted && (
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <div>
                <h2 className="text-sm font-bold text-emerald-950">
                  Assessment {attempt.status === "SCORED" ? "Scored" : "Submitted"}
                </h2>
                <p className="text-xs text-emerald-800">
                  Score: {attempt.totalScore ?? attempt.objectiveScore ?? 0} / {attempt.maxScore ?? 0} (
                  {typeof attempt.percentage === "number" ? `${attempt.percentage.toFixed(1)}%` : "Pending subjective review"})
                </p>
              </div>
            </div>
            <Link
              href="/applicant/dashboard"
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              View Skill Passport
            </Link>
          </div>
        )}

        <div className="space-y-4">
          {attempt.questions.map((q, idx) => {
            const current = answers[q.id]?.value;
            return (
              <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="text-sm font-semibold text-slate-900">
                    <span className="text-slate-400 mr-2">Q{idx + 1}.</span>
                    {q.prompt}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {savingQid === q.id && (
                      <span className="text-[11px] text-blue-600 flex items-center gap-1">
                        <Save className="w-3 h-3" /> Saving...
                      </span>
                    )}
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {q.maxMarks} marks
                    </span>
                  </div>
                </div>

                {(q.type === "MCQ" || q.type === "TRUE_FALSE") && (
                  <div className="space-y-2">
                    {(q.options ?? ["True", "False"]).map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm"
                      >
                        <input
                          type="radio"
                          name={q.id}
                          disabled={isCompleted}
                          checked={current === opt}
                          onChange={() => void handleSaveAnswer(q.id, { value: opt })}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                )}

                {q.type === "MULTI_SELECT" && (
                  <div className="space-y-2">
                    {(q.options ?? []).map((opt) => {
                      const selected = Array.isArray(current) ? current : [];
                      const isChecked = selected.includes(opt);
                      return (
                        <label
                          key={opt}
                          className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm"
                        >
                          <input
                            type="checkbox"
                            disabled={isCompleted}
                            checked={isChecked}
                            onChange={() => {
                              const next = isChecked
                                ? selected.filter((v) => v !== opt)
                                : [...selected, opt];
                              void handleSaveAnswer(q.id, { value: next });
                            }}
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {q.type === "NUMERICAL" && (
                  <input
                    type="number"
                    step="any"
                    disabled={isCompleted}
                    value={typeof current === "number" || typeof current === "string" ? String(current) : ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAnswers((prev) => ({ ...prev, [q.id]: { value: val } }));
                    }}
                    onBlur={(e) => {
                      const num = Number(e.target.value);
                      if (!Number.isNaN(num)) {
                        void handleSaveAnswer(q.id, { value: num });
                      }
                    }}
                    placeholder="Enter numerical answer"
                    className="w-full max-w-xs border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                )}

                {(q.type === "WRITTEN" || q.type === "PRACTICAL" || q.type === "FILE_UPLOAD") && (
                  <textarea
                    rows={4}
                    disabled={isCompleted}
                    value={typeof current === "string" ? current : ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAnswers((prev) => ({ ...prev, [q.id]: { value: val } }));
                    }}
                    onBlur={(e) => void handleSaveAnswer(q.id, { value: e.target.value })}
                    placeholder="Write your detailed response here (autosaves on blur)..."
                    className="w-full border border-slate-300 rounded-xl p-3 text-sm"
                  />
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
