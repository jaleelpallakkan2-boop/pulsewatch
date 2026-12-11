import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  MapPin,
  MessageSquare,
  Phone,
  Radio,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  EmergencyContact,
  PulseStatus,
  TelemetrySnapshot,
  UserMedicalProfile,
  WatchEmergencyPhase,
} from '../types/emergency';

interface CPRResponderPanelProps {
  phase: WatchEmergencyPhase;
  telemetry: TelemetrySnapshot;
  pulseStatus: PulseStatus;
  countdownSec: number;
  pulseCheckProgress: number;
  compressionsCount: number;
  cprElapsedSec: number;
  locationLabel: string;
  coords: { lat: number; lng: number };
  contacts: EmergencyContact[];
  profile: UserMedicalProfile;
  audioMuted: boolean;
  sirenActive: boolean;
  metronomeActive: boolean;
  completedSteps: number[];
  onToggleStep: (stepIndex: number) => void;
  onToggleSiren: () => void;
  onToggleMetronome: () => void;
  onRepeatVoiceGuidance: () => void;
  onRecordCompression: () => void;
  onShareSos: () => void;
  onResolveEmergency: () => void;
  onCancelFalseAlarm: () => void;
}

const CPR_PROTOCOL_STEPS = [
  {
    title: 'Check Responsiveness & Breathing',
    detail: 'Tap shoulders firmly and shout. Look for normal breathing for no more than 10 seconds.',
  },
  {
    title: 'Call Emergency Services (911 / 112)',
    detail: 'Put phone on speaker and ask another bystander nearby to locate the nearest AED.',
  },
  {
    title: 'Begin Chest Compressions (100–120 BPM)',
    detail: 'Place heel of hand in the center of the chest. Push hard and fast at least 2 inches (5 cm) deep.',
  },
  {
    title: 'Continue Until AED or Paramedics Arrive',
    detail: 'Allow full chest recoil between compressions. Switch rescuers every 2 minutes if tired.',
  },
];

export const CPRResponderPanel: React.FC<CPRResponderPanelProps> = ({
  phase,
  telemetry,
  pulseStatus,
  countdownSec,
  pulseCheckProgress,
  compressionsCount,
  cprElapsedSec,
  locationLabel,
  coords,
  contacts,
  profile,
  sirenActive,
  metronomeActive,
  completedSteps,
  onToggleStep,
  onToggleSiren,
  onToggleMetronome,
  onRepeatVoiceGuidance,
  onRecordCompression,
  onShareSos,
  onResolveEmergency,
  onCancelFalseAlarm,
}) => {
  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const smsBody = encodeURIComponent(
    `EMERGENCY SOS from ${profile.displayName}'s PulseWatch: Sudden collapse detected (${
      pulseStatus === 'absent' ? 'NO PULSE — CPR NEEDED' : `${telemetry.bpm} BPM`
    }). Location: ${locationLabel} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}). Blood Type: ${
      profile.bloodType
    }. Allergies: ${profile.allergies}.`
  );

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-6">
      {/* Phase Banner */}
      {phase === 'monitoring' && (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Bystander &amp; Contact Dispatch</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Automated CPR alert protocol and emergency contact readiness
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400 whitespace-nowrap">
              ● System Armed
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 bg-[#0B0F17] border border-slate-800 rounded-xl p-4">
            <div>
              <div className="text-[11px] text-slate-400">Resting Pulse</div>
              <div className="text-xl font-mono font-bold text-white mt-0.5">
                {telemetry.bpm} <span className="text-xs font-normal text-slate-400">BPM</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">CPR Trigger</div>
              <div className="text-xl font-mono font-bold text-white mt-0.5">
                &lt; {profile.cprThresholdBpm} <span className="text-xs font-normal text-slate-400">BPM</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Contacts Armed</div>
              <div className="text-xl font-mono font-bold text-white mt-0.5">
                {contacts.length}
              </div>
            </div>
          </div>
        </div>
      )}

      {(phase === 'countdown' || phase === 'pulse_check' || phase === 'recovery_confirm') && (
        <div className="bg-[#0B0F17] border border-amber-500/50 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {phase === 'countdown'
                  ? `Collapse Pre-Alert (${countdownSec}s remaining)`
                  : phase === 'pulse_check'
                    ? `Checking Arterial Pulse (${pulseCheckProgress}%)`
                    : 'Fall Impact Registered — Awaiting Confirmation'}
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelFalseAlarm}
              className="min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              Cancel Alert
            </button>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {phase === 'countdown'
              ? 'If the wearer does not dismiss within the countdown window, PulseWatch automatically runs an optical pulse check before alerting bystanders and contacts.'
              : phase === 'pulse_check'
                ? 'Analyzing arterial PPG waveform for weak or absent heartbeat. Preparing surrounding CPR audio beacon and contact dispatch.'
                : 'A fall was detected, and a pulse was measured. If the wearer stays unresponsive, tap Instant SOS to notify bystanders.'}
          </p>
        </div>
      )}

      {phase === 'cpr_alert' && (
        <div className="bg-rose-950/50 border border-rose-500/70 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono font-semibold text-rose-300 uppercase tracking-wider">
                Active Surrounding CPR Beacon
              </div>
              <h3 className="text-lg font-bold text-white mt-0.5">
                {pulseStatus === 'absent'
                  ? 'Person Collapsed · No Pulse Detected'
                  : 'Critical Medical Emergency · Assist Wearer'}
              </h3>
            </div>
            <button
              type="button"
              onClick={onResolveEmergency}
              className="min-h-[40px] rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-3.5 py-2 transition-colors whitespace-nowrap"
            >
              Mark Resolved
            </button>
          </div>

          {/* Audible Bystander Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onToggleSiren}
              className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                sirenActive
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-[#0B0F17] border border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {sirenActive ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{sirenActive ? 'Siren Active' : 'Start Siren'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMetronome}
              className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                metronomeActive
                  ? 'bg-sky-600 text-white hover:bg-sky-500'
                  : 'bg-[#0B0F17] border border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>{metronomeActive ? '110 BPM Beat On' : 'Start 110 BPM'}</span>
            </button>

            <button
              type="button"
              onClick={onRepeatVoiceGuidance}
              className="min-h-[44px] rounded-xl bg-[#0B0F17] border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold px-3 py-2 flex items-center justify-center gap-2 transition-colors"
            >
              <Volume2 className="w-4 h-4 text-amber-400" />
              <span>Voice Alert</span>
            </button>
          </div>

          {/* Bystander Tap Counter */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0B0F17] border border-rose-500/40 rounded-xl p-4">
            <div>
              <div className="text-xs text-slate-400">Logged Chest Compressions</div>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="text-3xl font-mono font-bold text-white">{compressionsCount}</span>
                <span className="text-xs font-mono text-rose-300">
                  Elapsed {formatTime(cprElapsedSec)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onRecordCompression}
              className="min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.97] text-white text-sm font-bold px-5 py-2.5 transition-all"
            >
              + Log Compression
            </button>
          </div>
        </div>
      )}

      {/* Interactive Bystander CPR Checklist */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-rose-400" />
            <span>Bystander CPR Protocol</span>
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            {completedSteps.length}/{CPR_PROTOCOL_STEPS.length} steps
          </span>
        </div>

        <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden bg-[#0B0F17]">
          {CPR_PROTOCOL_STEPS.map((step, idx) => {
            const done = completedSteps.includes(idx);
            return (
              <button
                key={step.title}
                type="button"
                onClick={() => onToggleStep(idx)}
                className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-900/60 transition-colors"
              >
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    done ? 'text-emerald-400' : 'text-slate-600'
                  }`}
                />
                <div className="min-w-0">
                  <div className={`text-xs font-semibold ${done ? 'text-emerald-300' : 'text-slate-100'}`}>
                    {idx + 1}. {step.title}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{step.detail}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Emergency Contacts Instant Dispatch */}
      <div className="space-y-3 pt-2 border-t border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate max-w-[260px]">{locationLabel}</span>
            <span className="text-slate-500 font-mono">
              ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
            </span>
          </div>
          <button
            type="button"
            onClick={onShareSos}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share SOS Beacon</span>
          </button>
        </div>

        <div className="space-y-2">
          {contacts.length === 0 ? (
            <div className="text-xs text-slate-400 bg-[#0B0F17] border border-slate-800 rounded-xl p-3">
              No emergency contacts configured yet. Add trusted contacts below to enable direct call and SMS notifications.
            </div>
          ) : (
            contacts.slice(0, 3).map((contact) => (
              <div
                key={contact.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-[#0B0F17] border border-slate-800 rounded-xl px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{contact.name}</div>
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <span>{contact.relationship}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{contact.phone}</span>
                    {phase === 'cpr_alert' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-rose-400 font-medium">Alert Dispatched</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-white transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Call</span>
                  </a>
                  <a
                    href={`sms:${contact.phone.replace(/[^+\d]/g, '')}?body=${smsBody}`}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-white transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                    <span>SMS</span>
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
