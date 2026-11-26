"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { ShieldCheck, ShieldAlert, Video, AlertCircle, ArrowLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";

interface ConsentRecord {
  userId: string;
  role: string;
  textVersion: string;
  consentedAt: string;
}

interface InterviewDetail {
  id: string;
  applicationId: string;
  roundType: string;
  scheduledAt: string;
  roomName: string;
  status: string;
  consent: ConsentRecord[];
}

interface JoinTokenResponse {
  token: string;
  roomName: string;
  livekitUrl: string;
  recordingEnabled?: boolean;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const CONSENT_VERSION = "v1.0";

export default function InterviewRoomPage() {
  const params = useParams<{ id: string }>();
  const interviewId = params.id;
  const { user } = useAuth();

  const [interview, setInterview] = useState<InterviewDetail | null>(null);
  const [joinData, setJoinData] = useState<JoinTokenResponse | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [recordingStarted, setRecordingStarted] = useState(false);
  const [terminatedReason, setTerminatedReason] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const disconnectedRef = useRef(false);

  useEffect(() => {
    let active = true;
    apiFetch<InterviewDetail>(`/api/interviews/${interviewId}`)
      .then((data) => {
        if (active) setInterview(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load interview");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [interviewId]);

  // Anti-tab/window switch enforcement for APPLICANT during active call
  useEffect(() => {
    if (!joinData || user?.role !== "APPLICANT") return;

    const handleViolation = (reason: string) => {
      if (disconnectedRef.current) return;
      disconnectedRef.current = true;
      setJoinData(null);
      setTerminatedReason(
        "You switched away from the interview tab or browser window. The interview call has been disconnected and closed automatically.",
      );
      void apiFetch(`/api/interviews/${interviewId}/proctor-disconnect`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      }).catch(() => undefined);
      try {
        window.close();
      } catch {
        // Browsers may block window.close() if tab was not opened by script
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        handleViolation("TAB_SWITCH_HIDDEN");
      }
    };
    const onWindowBlur = () => {
      handleViolation("WINDOW_BLUR");
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [joinData, interviewId, user?.role]);

  // Live Speech-to-Text capture for APPLICANT during active call
  useEffect(() => {
    if (!joinData || user?.role !== "APPLICANT") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) return;

    let recognition: SpeechRecognitionInstance | null = null;
    try {
      recognition = new RecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = "en-IN";
      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal && res[0]?.transcript) {
            const text = res[0].transcript.trim();
            if (text.length >= 2) {
              void apiFetch(`/api/interviews/${interviewId}/transcript`, {
                method: "POST",
                body: JSON.stringify({ text }),
              }).catch(() => undefined);
            }
          }
        }
      };
      recognition.onerror = () => undefined;
      recognition.start();
    } catch {
      recognition = null;
    }

    return () => {
      try {
        recognition?.stop();
      } catch {
        // Ignore stop errors
      }
    };
  }, [joinData, interviewId, user?.role]);

  const handleConsentAndJoin = async () => {
    if (!consentChecked || joining) return;
    try {
      setJoining(true);
      setError(null);
      disconnectedRef.current = false;
      await apiFetch(`/api/interviews/${interviewId}/consent`, {
        method: "POST",
        body: JSON.stringify({ textVersion: CONSENT_VERSION }),
      });
      const tokenPayload = await apiFetch<JoinTokenResponse>(`/api/interviews/${interviewId}/join-token`, {
        method: "POST",
      });
      setJoinData(tokenPayload);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to join interview room");
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        Loading interview session...
      </div>
    );
  }

  if (terminatedReason) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold">Interview Disconnected</h1>
          <p className="text-xs text-slate-300 leading-relaxed">{terminatedReason}</p>
          <p className="text-[11px] text-slate-400">
            This proctoring event has been logged to your HR interviewer&apos;s report. You may close this tab.
          </p>
          <Link
            href="/applicant/dashboard"
            className="inline-block px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!interview) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center gap-4 p-6">
        <AlertCircle className="w-8 h-8 text-rose-400" />
        <p className="text-sm">{error ?? "Interview not found."}</p>
        <Link href="/" className="text-sm text-blue-400 hover:underline">
          Back Home
        </Link>
      </div>
    );
  }

  if (joinData) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex flex-col">
        <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Video className="w-4 h-4 text-emerald-400" />
            <span>{interview.roundType} Interview — Room {joinData.roomName}</span>
          </div>
          <div className="flex items-center gap-3">
            {joinData.recordingEnabled && (
              <button
                type="button"
                disabled={recordingStarted}
                onClick={async () => {
                  try {
                    await apiFetch(`/api/interviews/${interviewId}/recording/start`, {
                      method: "POST",
                    });
                    setRecordingStarted(true);
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : "Unable to start recording");
                  }
                }}
                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {recordingStarted ? "Recording Active" : "Start Recording"}
              </button>
            )}
            <Link href="/" className="text-xs text-slate-300 hover:text-white">
              Leave Room
            </Link>
          </div>
        </div>

        {user?.role === "APPLICANT" && (
          <div className="px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 text-amber-200 text-[11px] flex items-center justify-center gap-2">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              Proctored Mode Active: Switching tabs or browser windows will automatically disconnect and close this call.
            </span>
          </div>
        )}

        <div className="flex-1 min-h-0">
          <LiveKitRoom
            token={joinData.token}
            serverUrl={joinData.livekitUrl}
            connect={true}
            video={true}
            audio={true}
            data-lk-theme="default"
            style={{ height: "100%" }}
          >
            <VideoConference />
          </LiveKitRoom>
        </div>

        {user && user.role !== "APPLICANT" && (
          <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs text-white">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Log candidate answer / interviewer observation..."
              className="flex-1 min-w-[220px] bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={async () => {
                if (!noteInput.trim()) return;
                await apiFetch(`/api/interviews/${interviewId}/transcript`, {
                  method: "POST",
                  body: JSON.stringify({ text: noteInput.trim() }),
                });
                setNoteInput("");
                setReportNotice("Observation saved to transcript.");
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 font-semibold"
            >
              Save Note
            </button>
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/api/interviews/${interviewId}/ai-report`, { method: "POST" });
                setReportNotice("AI Interview Report generated! View it on your HR Dashboard.");
              }}
              className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 font-semibold"
            >
              Generate AI Report
            </button>
            {reportNotice && <span className="text-emerald-400 text-[11px]">{reportNotice}</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Interview Recording & Proctoring Consent</h1>
              <p className="text-xs text-slate-500">
                {interview.roundType} • {new Date(interview.scheduledAt).toLocaleString()}
              </p>
            </div>
          </div>
          <Link href="/" className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Link>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2 leading-relaxed">
          <p>
            By joining this interview room, you acknowledge that audio and video may be recorded only once all
            participants provide explicit consent ({CONSENT_VERSION}).
          </p>
          <p>
            Candidates must remain on this browser tab and window throughout the interview. Switching tabs or windows
            will automatically disconnect the call.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-0.5"
          />
          <span>I consent to participate in this proctored interview and allow recording if all participants agree.</span>
        </label>

        <button
          type="button"
          disabled={!consentChecked || joining}
          onClick={handleConsentAndJoin}
          className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold transition"
        >
          {joining ? "Connecting..." : "Confirm Consent & Join Room"}
        </button>
      </div>
    </div>
  );
}
