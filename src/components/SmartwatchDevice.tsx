import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  HeartPulse,
  Maximize2,
  Minimize2,
  PhoneCall,
  Radio,
  ShieldCheck,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  PulseStatus,
  TelemetrySnapshot,
  TriggerType,
  UserMedicalProfile,
  WatchEmergencyPhase,
  WatchShape,
} from '../types/emergency';
import { PulseWaveform } from './PulseWaveform';

interface SmartwatchDeviceProps {
  phase: WatchEmergencyPhase;
  telemetry: TelemetrySnapshot;
  pulseStatus: PulseStatus;
  countdownSec: number;
  pulseCheckProgress: number;
  compressionsCount: number;
  cprElapsedSec: number;
  profile: UserMedicalProfile;
  watchShape: WatchShape;
  isFullscreenWatch: boolean;
  audioMuted: boolean;
  liveMotionEnabled: boolean;
  onToggleShape: (shape: WatchShape) => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onToggleLiveMotion: () => void;
  onTriggerScenario: (trigger: TriggerType, simulateAbsentPulse: boolean) => void;
  onCancelFalseAlarm: () => void;
  onConfirmOkay: () => void;
  onResolveEmergency: () => void;
  onRecordCompression: () => void;
}

export const SmartwatchDevice: React.FC<SmartwatchDeviceProps> = ({
  phase,
  telemetry,
  pulseStatus,
  countdownSec,
  pulseCheckProgress,
  compressionsCount,
  cprElapsedSec,
  profile,
  watchShape,
  isFullscreenWatch,
  audioMuted,
  liveMotionEnabled,
  onToggleShape,
  onToggleFullscreen,
  onToggleMute,
  onToggleLiveMotion,
  onTriggerScenario,
  onCancelFalseAlarm,
  onConfirmOkay,
  onResolveEmergency,
  onRecordCompression,
}) => {
  const [clock, setClock] = useState(() => new Date());
  const [showMedicalCard, setShowMedicalCard] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const timeString = clock.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const isCritical = phase === 'cpr_alert';
  const isWarning = phase === 'countdown' || phase === 'recovery_confirm';
  const isScanning = phase === 'pulse_check';

  const ringColor = isCritical
    ? 'border-rose-500 shadow-[0_0_50px_rgba(244,63,94,0.28)]'
    : isWarning
      ? 'border-amber-400 shadow-[0_0_40px_rgba(245,158,11,0.22)]'
      : isScanning
        ? 'border-sky-400 shadow-[0_0_40px_rgba(56,189,248,0.22)]'
        : 'border-slate-700';

  const watchScreenContent = (
    <div
      className={`relative flex flex-col justify-between w-full h-full select-none overflow-hidden transition-colors duration-200 ${
        isCritical
          ? 'bg-gradient-to-b from-rose-950 via-[#19060B] to-black'
          : isWarning
            ? 'bg-gradient-to-b from-amber-950/70 via-[#141006] to-black'
            : isScanning
              ? 'bg-gradient-to-b from-sky-950/70 via-[#07111A] to-black'
              : 'bg-black'
      } ${watchShape === 'round' && !isFullscreenWatch ? 'rounded-full p-6' : 'rounded-[2rem] p-5'}`}
    >
      {/* Top Watch Status Line */}
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-1 shrink-0">
        <span className="font-semibold text-slate-200">{timeString}</span>
        <span className="truncate max-w-[115px] text-center">
          {isCritical
            ? 'SOS · CPR'
            : isWarning
              ? 'FALL CHECK'
              : isScanning
                ? 'PPG SCAN'
                : 'ARMED'}
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={audioMuted ? 'Unmute watch siren and voice' : 'Mute watch siren and voice'}
          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          {audioMuted ? <VolumeX className="w-3.5 h-3.5 text-amber-400" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Main Watch Face Body */}
      {phase === 'monitoring' && !showMedicalCard && (
        <div className="flex-1 flex flex-col justify-center gap-2.5 my-1">
          <div className="flex items-baseline justify-between px-1">
            <div className="flex items-baseline gap-1.5">
              <HeartPulse className="w-5 h-5 text-emerald-400 self-center" />
              <span className="text-4xl font-mono font-bold text-white tracking-tight">
                {telemetry.bpm}
              </span>
              <span className="text-[11px] font-mono text-slate-400 uppercase">bpm</span>
            </div>
            <div className="text-right font-mono">
              <div className="text-xs font-semibold text-sky-400">{telemetry.spo2}% SpO2</div>
              <div className="text-[10px] text-slate-400">{telemetry.gForce.toFixed(2)} G</div>
            </div>
          </div>

          <div className="bg-slate-950/90 border border-slate-800/80 rounded-xl px-2 py-1">
            <PulseWaveform bpm={telemetry.bpm} pulseStatus="normal" height={42} />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onTriggerScenario('manual_sos', true)}
              className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white text-xs font-bold tracking-wide transition-all flex items-center justify-center gap-1.5"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>SOS</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMedicalCard(true)}
              className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-100 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
              <span>Med ID</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'monitoring' && showMedicalCard && (
        <div className="flex-1 flex flex-col justify-between gap-2 my-1 text-left">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white truncate">{profile.displayName}</span>
              <span className="font-mono font-bold text-rose-400">{profile.bloodType}</span>
            </div>
            <p className="text-[11px] text-slate-300 line-clamp-2">
              <span className="text-slate-400">Allergies:</span> {profile.allergies || 'None'}
            </p>
            <p className="text-[11px] text-slate-300 line-clamp-2">
              <span className="text-slate-400">Conditions:</span> {profile.conditions || 'None'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMedicalCard(false)}
            className="min-h-[44px] w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors"
          >
            Back to Pulse Monitor
          </button>
        </div>
      )}

      {phase === 'countdown' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-2.5 px-1">
          <div className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
            Sudden Collapse Detected
          </div>
          <div className="w-20 h-20 rounded-full border-4 border-amber-400 flex items-center justify-center bg-amber-500/10">
            <span className="text-3xl font-mono font-bold text-white">{countdownSec}</span>
          </div>
          <p className="text-xs text-slate-200 leading-snug">
            Checking pulse in {countdownSec}s unless cancelled
          </p>
          <button
            type="button"
            onClick={onCancelFalseAlarm}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-sm font-bold transition-all"
          >
            I&apos;m Okay · Cancel
          </button>
        </div>
      )}

      {phase === 'pulse_check' && (
        <div className="flex-1 flex flex-col justify-center gap-2.5 text-center px-1">
          <div className="flex items-center justify-center gap-1.5 text-sky-300 text-xs font-semibold">
            <Activity className="w-4 h-4" />
            <span>Optical Pulse Check</span>
          </div>
          <div className="bg-slate-950/90 border border-sky-800/70 rounded-xl px-2 py-1.5">
            <PulseWaveform bpm={72} pulseStatus="checking" height={38} />
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-sky-400 h-2 transition-all duration-150"
              style={{ width: `${pulseCheckProgress}%` }}
            />
          </div>
          <p className="text-[11px] font-mono text-slate-300">
            Analyzing PPG beat · {pulseCheckProgress}%
          </p>
          <button
            type="button"
            onClick={onCancelFalseAlarm}
            className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
          >
            Cancel Check
          </button>
        </div>
      )}

      {phase === 'recovery_confirm' && (
        <div className="flex-1 flex flex-col justify-center text-center gap-2.5 px-1">
          <div className="text-xs font-semibold text-amber-300">
            Pulse Detected · {telemetry.bpm} BPM
          </div>
          <p className="text-xs text-slate-200 leading-snug">
            Fall impact registered, but steady heartbeat found. Confirm you are safe.
          </p>
          <button
            type="button"
            onClick={onConfirmOkay}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors"
          >
            I&apos;m Safe · Resume
          </button>
          <button
            type="button"
            onClick={() => onTriggerScenario('manual_sos', true)}
            className="w-full min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
          >
            Need Help · Alert Now
          </button>
        </div>
      )}

      {phase === 'cpr_alert' && (
        <div className="flex-1 flex flex-col justify-between gap-1.5 text-center my-0.5">
          <div className="bg-rose-600 text-white rounded-xl py-1.5 px-2">
            <div className="text-xs font-extrabold tracking-wide uppercase">
              {pulseStatus === 'absent' ? 'No Pulse · Start CPR' : 'Critical Pulse · Help Needed'}
            </div>
            <div className="text-[10px] font-mono text-rose-100">
              {telemetry.bpm} BPM · Contacts Notified
            </div>
          </div>

          <button
            type="button"
            onClick={onRecordCompression}
            className="flex-1 min-h-[72px] rounded-xl bg-rose-950/90 border-2 border-rose-500 hover:bg-rose-900/70 active:scale-[0.97] flex flex-col items-center justify-center transition-all px-2"
          >
            <span className="text-[11px] font-semibold text-rose-200">
              PUSH HARD &amp; FAST (110 BPM)
            </span>
            <span className="text-2xl font-mono font-bold text-white mt-0.5">
              {compressionsCount}
            </span>
            <span className="text-[10px] font-mono text-rose-300">
              Tap Watch per Compression · {formatDuration(cprElapsedSec)}
            </span>
          </button>

          <button
            type="button"
            onClick={onResolveEmergency}
            className="w-full min-h-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
          >
            End SOS / Help Arrived
          </button>
        </div>
      )}

      {/* Bottom Watch Hardware Caption */}
      <div className="flex items-center justify-center gap-2 text-[10px] font-mono text-slate-500 shrink-0 pt-0.5">
        <span>{liveMotionEnabled ? 'Live Accel' : 'Sensor Ready'}</span>
        <span aria-hidden="true">·</span>
        <span>{profile.bloodType}</span>
      </div>
    </div>
  );

  if (isFullscreenWatch) {
    return (
      <div className="fixed inset-0 z-40 bg-black flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-[340px] flex items-center justify-between mb-3">
          <span className="text-xs font-mono text-slate-400">Watch Standalone View</span>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Exit Watch View</span>
          </button>
        </div>
        <div
          className={`w-[300px] h-[340px] sm:w-[320px] sm:h-[360px] border-4 ${ringColor} rounded-[2.5rem] bg-black overflow-hidden`}
        >
          {watchScreenContent}
        </div>
        {phase === 'monitoring' && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 max-w-[340px]">
            <button
              type="button"
              onClick={() => onTriggerScenario('sudden_collapse', true)}
              className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold px-4 py-2 transition-colors"
            >
              Simulate Collapse (No Pulse)
            </button>
            <button
              type="button"
              onClick={() => onTriggerScenario('fall_detected', false)}
              className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2 transition-colors"
            >
              Simulate Fall (Normal Pulse)
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-6">
      {/* Header & Watch Form Factor Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Wearable Watch Monitor</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live optical PPG pulse &amp; 3-axis sudden collapse detection
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => onToggleShape('round')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                watchShape === 'round'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Round Watch
            </button>
            <button
              type="button"
              onClick={() => onToggleShape('square')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                watchShape === 'square'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Square Watch
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Expand to full-screen watch interface"
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#0B0F17] border border-slate-800 hover:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Watch View</span>
          </button>
        </div>
      </div>

      {/* Tactile Smartwatch Chassis */}
      <div className="flex flex-col items-center justify-center py-2">
        {/* Top Watch Strap */}
        <div className="w-28 h-8 bg-gradient-to-b from-slate-800 to-slate-900 rounded-t-xl border-x border-t border-slate-700/70" />

        {/* Watch Bezel & Crown */}
        <div className="relative flex items-center">
          <div
            className={`relative w-[290px] h-[290px] sm:w-[310px] sm:h-[310px] border-[6px] ${ringColor} bg-[#06090F] p-1.5 transition-all duration-200 ${
              watchShape === 'round' ? 'rounded-full' : 'rounded-[2.6rem]'
            }`}
          >
            {watchScreenContent}
          </div>
          {/* Physical Side Crown Button */}
          <button
            type="button"
            onClick={() => onTriggerScenario('manual_sos', true)}
            title="Watch Side SOS Crown"
            aria-label="Press physical SOS crown"
            className="w-3 h-12 bg-slate-700 hover:bg-rose-500 rounded-r-md border-y border-r border-slate-600 transition-colors -ml-0.5"
          />
        </div>

        {/* Bottom Watch Strap */}
        <div className="w-28 h-8 bg-gradient-to-t from-slate-800 to-slate-900 rounded-b-xl border-x border-b border-slate-700/70" />
      </div>

      {/* Simulation & Real Sensor Controls */}
      <div className="space-y-3 pt-2 border-t border-slate-800">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-300">Collapse &amp; Pulse Test Scenarios</span>
          <button
            type="button"
            onClick={onToggleLiveMotion}
            className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
              liveMotionEnabled ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{liveMotionEnabled ? 'Hardware Motion Active' : 'Enable Device Motion'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onTriggerScenario('sudden_collapse', true)}
            disabled={phase !== 'monitoring'}
            className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-2.5 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>Collapse · No Pulse</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerScenario('fall_detected', false)}
            disabled={phase !== 'monitoring'}
            className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed text-slate-100 text-xs font-semibold px-3 py-2.5 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Activity className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>Fall · Normal Pulse</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerScenario('manual_sos', true)}
            disabled={phase === 'cpr_alert'}
            className="min-h-[44px] rounded-xl bg-[#0B0F17] border border-slate-700 hover:border-rose-500/70 disabled:opacity-45 disabled:cursor-not-allowed text-slate-200 text-xs font-semibold px-3 py-2.5 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <PhoneCall className="w-3.5 h-3.5 shrink-0 text-rose-400" />
            <span>Instant SOS</span>
          </button>
        </div>
      </div>
    </div>
  );
};
