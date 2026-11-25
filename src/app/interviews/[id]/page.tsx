"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { ShieldCheck, Video, AlertCircle, ArrowLeft } from "lucide-react";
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

const CONSENT_VERSION = "v1.0";

export default function InterviewRoomPage() {
  const params = useParams<{ id: string }>();
  const interviewId = params.id;

  const [interview, setInterview] = useState<InterviewDetail | null>(null);
  const [joinData, setJoinData] = useState<JoinTokenResponse | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [recordingStarted, setRecordingStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleConsentAndJoin = async () => {
    if (!consentChecked || joining) return;
    try {
      setJoining(true);
      setError(null);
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
              <h1 className="text-base font-bold text-slate-900">Interview Recording Consent</h1>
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
            Recordings are stored securely in encrypted storage and automatically deleted after the retention window.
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
          <span>I consent to participate in this interview and allow recording if all participants agree.</span>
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
