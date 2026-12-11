import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Cloud, CloudOff, LogIn, LogOut, Watch } from 'lucide-react';
import { ContactsAndMedicalPanel } from './components/ContactsAndMedicalPanel';
import { CPRResponderPanel } from './components/CPRResponderPanel';
import { IncidentHistoryPanel } from './components/IncidentHistoryPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SmartwatchDevice } from './components/SmartwatchDevice';
import {
  acknowledgeIncidentAsContact,
  createIncidentRecord,
  ensureAndLoadProfile,
  loadEmergencyContacts,
  removeEmergencyContact,
  saveUserProfile,
  signInWithGoogle,
  signOutUser,
  subscribeOwnerIncidents,
  subscribeResponderAlerts,
  subscribeToAuth,
  updateIncidentState,
  upsertEmergencyContact,
} from './lib/firebase';
import type {
  EmergencyContact,
  EmergencyIncident,
  PulseStatus,
  TelemetrySnapshot,
  TriggerType,
  UserMedicalProfile,
  WatchEmergencyPhase,
  WatchShape,
} from './types/emergency';
import { emergencyAudio } from './utils/audioAlert';

const LOCAL_PROFILE_KEY = 'pulsewatch_local_profile_v1';
const LOCAL_CONTACTS_KEY = 'pulsewatch_local_contacts_v1';
const LOCAL_INCIDENTS_KEY = 'pulsewatch_local_incidents_v1';

const DEFAULT_PROFILE: UserMedicalProfile = {
  uid: 'local-wearer',
  displayName: 'Alex Mercer',
  email: '',
  bloodType: 'O+',
  allergies: 'Penicillin',
  conditions: 'No prior cardiac history',
  medications: 'None',
  cprThresholdBpm: 40,
  fallSensitivity: 'high',
  autoCallDelaySec: 10,
};

const DEFAULT_CONTACTS: EmergencyContact[] = [
  {
    id: 'contact_primary_1',
    ownerId: 'local-wearer',
    name: 'Maya Mercer',
    relationship: 'Spouse',
    phone: '+1 555 014 8820',
    email: '',
    notifySms: true,
    notifyPush: true,
    priority: 1,
  },
  {
    id: 'contact_secondary_2',
    ownerId: 'local-wearer',
    name: 'Dr. Jordan Patel',
    relationship: 'Primary Physician',
    phone: '+1 555 019 3310',
    email: '',
    notifySms: true,
    notifyPush: true,
    priority: 2,
  },
];

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');

  const [profile, setProfile] = useState<UserMedicalProfile>(() =>
    loadLocal<UserMedicalProfile>(LOCAL_PROFILE_KEY, DEFAULT_PROFILE)
  );
  const [contacts, setContacts] = useState<EmergencyContact[]>(() =>
    loadLocal<EmergencyContact[]>(LOCAL_CONTACTS_KEY, DEFAULT_CONTACTS)
  );
  const [localIncidents, setLocalIncidents] = useState<EmergencyIncident[]>(() =>
    loadLocal<EmergencyIncident[]>(LOCAL_INCIDENTS_KEY, [])
  );
  const [cloudIncidents, setCloudIncidents] = useState<EmergencyIncident[]>([]);
  const [responderAlerts, setResponderAlerts] = useState<EmergencyIncident[]>([]);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingContact, setSavingContact] = useState(false);

  // Watch & Emergency State Machine
  const [phase, setPhase] = useState<WatchEmergencyPhase>('monitoring');
  const [pulseStatus, setPulseStatus] = useState<PulseStatus>('normal');
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    bpm: 72,
    spo2: 98,
    gForce: 1.0,
    signalQuality: 'strong',
    timestamp: Date.now(),
  });
  const [countdownSec, setCountdownSec] = useState(10);
  const [pulseCheckProgress, setPulseCheckProgress] = useState(0);
  const [compressionsCount, setCompressionsCount] = useState(0);
  const [cprElapsedSec, setCprElapsedSec] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const [watchShape, setWatchShape] = useState<WatchShape>('round');
  const [isFullscreenWatch, setIsFullscreenWatch] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('mode') === 'watch';
    }
    return false;
  });
  const [audioMuted, setAudioMuted] = useState(false);
  const [sirenActive, setSirenActive] = useState(false);
  const [metronomeActive, setMetronomeActive] = useState(false);
  const [liveMotionEnabled, setLiveMotionEnabled] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');

  const [coords, setCoords] = useState({ lat: 37.7749, lng: -122.4194 });
  const [locationLabel, setLocationLabel] = useState('GPS Lock Ready');

  const activeIncidentIdRef = useRef<string | null>(null);
  const simulatedAbsentPulseRef = useRef<boolean>(true);
  const lastCompressionSyncRef = useRef<number>(0);

  // Persist local guest records
  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    }
  }, [profile, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_CONTACTS_KEY, JSON.stringify(contacts));
    }
  }, [contacts, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_INCIDENTS_KEY, JSON.stringify(localIncidents.slice(0, 20)));
    }
  }, [localIncidents, user]);

  // Firebase Auth Subscription & Initial Profile/Contacts Load
  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void (async () => {
          try {
            const loadedProfile = await ensureAndLoadProfile(nextUser);
            setProfile(loadedProfile);
            const loadedContacts = await loadEmergencyContacts(nextUser.uid);
            setContacts(loadedContacts);
          } catch (err) {
            console.error('Failed loading user data:', err);
          }
        })();
      } else {
        setProfile(loadLocal<UserMedicalProfile>(LOCAL_PROFILE_KEY, DEFAULT_PROFILE));
        setContacts(loadLocal<EmergencyContact[]>(LOCAL_CONTACTS_KEY, DEFAULT_CONTACTS));
        setCloudIncidents([]);
        setResponderAlerts([]);
      }
    });
    return unsubscribe;
  }, []);

  // Firestore Real-Time Listeners for Own Incidents & Responder Alerts
  useEffect(() => {
    if (!authReady || !user) return;
    const unsubOwn = subscribeOwnerIncidents(user.uid, setCloudIncidents, (err) => {
      console.error('Owner incidents listener error:', err);
    });
    const unsubResp = user.email
      ? subscribeResponderAlerts(user.email, setResponderAlerts, (err) => {
          console.error('Responder alerts listener error:', err);
        })
      : () => {};
    return () => {
      unsubOwn();
      unsubResp();
    };
  }, [authReady, user]);

  // Resting Biometric Telemetry Loop
  useEffect(() => {
    if (phase !== 'monitoring') return;
    const timer = window.setInterval(() => {
      setTelemetry((prev) => {
        const delta = Math.round((Math.random() - 0.5) * 4);
        const nextBpm = Math.max(62, Math.min(82, prev.bpm + delta));
        return {
          bpm: nextBpm,
          spo2: 98 + (Math.random() > 0.7 ? 1 : 0),
          gForce: 0.98 + Math.random() * 0.04,
          signalQuality: 'strong',
          timestamp: Date.now(),
        };
      });
    }, 1400);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Acquire Geolocation when available
  const refreshGeolocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationLabel(
          `GPS ±${Math.round(pos.coords.accuracy)}m · ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
        );
      },
      () => {
        setLocationLabel('Estimated Location · GPS Permission Unavailable');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, []);

  useEffect(() => {
    refreshGeolocation();
  }, [refreshGeolocation]);

  const medicalSummaryText = useMemo(() => {
    return `Blood: ${profile.bloodType} | Allergies: ${profile.allergies} | Conditions: ${profile.conditions} | Meds: ${profile.medications}`.slice(
      0,
      400
    );
  }, [profile]);

  const persistIncidentPatch = useCallback(
    async (
      incidentId: string,
      patch: Partial<EmergencyIncident> & {
        status?: EmergencyIncident['status'];
        pulseBpm?: number;
        pulseStatus?: PulseStatus;
        cprStarted?: boolean;
        compressionsCount?: number;
      }
    ) => {
      if (user) {
        await updateIncidentState(incidentId, {
          status: patch.status,
          pulseBpm: patch.pulseBpm,
          pulseStatus: patch.pulseStatus,
          cprStarted: patch.cprStarted,
          compressionsCount: patch.compressionsCount,
        });
      } else {
        setLocalIncidents((prev) =>
          prev.map((item) =>
            item.id === incidentId ? { ...item, ...patch, updatedAtMs: Date.now() } : item
          )
        );
      }
    },
    [user]
  );

  // Activate Full CPR Alert & Contact Notification
  const activateCprEmergency = useCallback(
    async (bpmValue: number, statusValue: PulseStatus) => {
      setPhase('cpr_alert');
      setPulseStatus(statusValue);
      setCompressionsCount(0);
      setCprElapsedSec(0);
      setCompletedSteps([]);
      lastCompressionSyncRef.current = 0;

      setTelemetry((prev) => ({
        ...prev,
        bpm: bpmValue,
        spo2: statusValue === 'absent' ? 81 : 88,
        signalQuality: statusValue === 'absent' ? 'lost' : 'weak',
        timestamp: Date.now(),
      }));

      emergencyAudio.triggerHaptic([500, 200, 500, 200, 500]);

      if (!audioMuted) {
        emergencyAudio.startSiren();
        setSirenActive(true);
        emergencyAudio.speakAlert(
          `Medical emergency! ${profile.displayName} has collapsed${
            statusValue === 'absent' ? ' with no detectable pulse' : ' with a critical pulse'
          }. Call emergency services immediately and begin CPR. Push hard and fast in the center of the chest.`
        );
        window.setTimeout(() => {
          emergencyAudio.startMetronome(110);
          setMetronomeActive(true);
        }, 4800);
      }

      // Trigger local browser notification if permission granted
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('PulseWatch Emergency: CPR Needed', {
          body: `${profile.displayName} collapsed (${bpmValue} BPM). Surrounding CPR alert active & contacts notified.`,
          icon: '/pwa-192x192.png',
        });
      }

      if (activeIncidentIdRef.current) {
        await persistIncidentPatch(activeIncidentIdRef.current, {
          status: 'cpr_active',
          pulseBpm: bpmValue,
          pulseStatus: statusValue,
          cprStarted: true,
        });
      }
    },
    [audioMuted, persistIncidentPatch, profile.displayName]
  );

  // Trigger Collapse / Fall / Manual SOS Scenario
  const handleTriggerScenario = useCallback(
    async (trigger: TriggerType, simulateAbsentPulse: boolean) => {
      emergencyAudio.unlock();
      refreshGeolocation();
      simulatedAbsentPulseRef.current = simulateAbsentPulse;

      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        void Notification.requestPermission();
      }

      const newId = `inc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      activeIncidentIdRef.current = newId;

      const notifiedEmails = contacts
        .filter((c) => c.notifyPush && c.email.trim().length > 0)
        .map((c) => c.email.trim())
        .slice(0, 5);

      const initialStatus: EmergencyIncident['status'] =
        trigger === 'manual_sos' ? 'cpr_active' : 'countdown';

      const newIncident: EmergencyIncident = {
        id: newId,
        ownerId: user?.uid || 'local-wearer',
        wearerName: profile.displayName,
        status: initialStatus,
        triggerType: trigger,
        pulseBpm: trigger === 'manual_sos' ? 0 : telemetry.bpm,
        pulseStatus: trigger === 'manual_sos' ? 'absent' : 'checking',
        latitude: coords.lat,
        longitude: coords.lng,
        locationLabel,
        cprStarted: trigger === 'manual_sos',
        compressionsCount: 0,
        medicalSummary: medicalSummaryText,
        notifiedEmails,
        acknowledgedBy: '',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };

      if (user) {
        await createIncidentRecord(user.uid, newIncident);
      } else {
        setLocalIncidents((prev) => [newIncident, ...prev]);
      }

      // Show spike in G-force impact
      setTelemetry((prev) => ({
        ...prev,
        gForce: trigger === 'manual_sos' ? 1.02 : 4.28,
      }));

      if (trigger === 'manual_sos') {
        await activateCprEmergency(0, 'absent');
        return;
      }

      setCountdownSec(profile.autoCallDelaySec);
      setPhase('countdown');
      emergencyAudio.triggerHaptic([300, 150, 300]);
    },
    [
      activateCprEmergency,
      contacts,
      coords.lat,
      coords.lng,
      locationLabel,
      medicalSummaryText,
      profile.autoCallDelaySec,
      profile.displayName,
      refreshGeolocation,
      telemetry.bpm,
      user,
    ]
  );

  // Real Hardware DeviceMotion Accelerometer Fall Detection (when enabled on watch/mobile)
  useEffect(() => {
    if (!liveMotionEnabled || phase !== 'monitoring') return;

    const thresholdG =
      profile.fallSensitivity === 'high' ? 2.6 : profile.fallSensitivity === 'medium' ? 3.3 : 4.0;

    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const gx = (acc.x || 0) / 9.81;
      const gy = (acc.y || 0) / 9.81;
      const gz = (acc.z || 0) / 9.81;
      const mag = Math.sqrt(gx * gx + gy * gy + gz * gz);
      setTelemetry((prev) => ({ ...prev, gForce: mag }));
      if (mag >= thresholdG) {
        void handleTriggerScenario('sudden_collapse', true);
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [handleTriggerScenario, liveMotionEnabled, phase, profile.fallSensitivity]);

  const handleToggleLiveMotion = async () => {
    if (liveMotionEnabled) {
      setLiveMotionEnabled(false);
      return;
    }
    const DeviceMotionTyped = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DeviceMotionTyped && typeof DeviceMotionTyped.requestPermission === 'function') {
      try {
        const res = await DeviceMotionTyped.requestPermission();
        if (res === 'granted') setLiveMotionEnabled(true);
      } catch {
        setLiveMotionEnabled(true);
      }
    } else {
      setLiveMotionEnabled(true);
    }
  };

  // Countdown Timer -> Transitions to Optical Pulse Check
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (!audioMuted) {
      emergencyAudio.playCountdownBeep(countdownSec);
    }
    if (countdownSec <= 0) {
      setPhase('pulse_check');
      setPulseStatus('checking');
      setPulseCheckProgress(0);
      if (activeIncidentIdRef.current) {
        void persistIncidentPatch(activeIncidentIdRef.current, {
          status: 'pulse_check',
          pulseStatus: 'checking',
        });
      }
      return;
    }
    const timer = window.setTimeout(() => setCountdownSec((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [audioMuted, countdownSec, persistIncidentPatch, phase]);

  // Optical Pulse Check Progression -> Absent Pulse triggers CPR; Normal Pulse asks Confirmation
  useEffect(() => {
    if (phase !== 'pulse_check') return;
    if (pulseCheckProgress >= 100) {
      if (simulatedAbsentPulseRef.current) {
        void activateCprEmergency(0, 'absent');
      } else {
        setPhase('recovery_confirm');
        setPulseStatus('normal');
        setTelemetry((prev) => ({ ...prev, bpm: 86, gForce: 1.0 }));
        if (activeIncidentIdRef.current) {
          void persistIncidentPatch(activeIncidentIdRef.current, {
            pulseBpm: 86,
            pulseStatus: 'normal',
          });
        }
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setPulseCheckProgress((p) => Math.min(100, p + 10));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activateCprEmergency, persistIncidentPatch, phase, pulseCheckProgress]);

  // Recovery Confirmation Timeout (if wearer stays unresponsive for 12s after fall -> escalate!)
  useEffect(() => {
    if (phase !== 'recovery_confirm') return;
    const timer = window.setTimeout(() => {
      void activateCprEmergency(36, 'critical_low');
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [activateCprEmergency, phase]);

  // Active CPR Elapsed Clock
  useEffect(() => {
    if (phase !== 'cpr_alert') return;
    const timer = window.setInterval(() => {
      setCprElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const handleCancelFalseAlarm = async () => {
    emergencyAudio.stopAll();
    setSirenActive(false);
    setMetronomeActive(false);
    setPhase('monitoring');
    setPulseStatus('normal');
    setTelemetry((prev) => ({ ...prev, bpm: 74, spo2: 98, gForce: 1.0 }));
    if (activeIncidentIdRef.current) {
      await persistIncidentPatch(activeIncidentIdRef.current, { status: 'false_alarm' });
      activeIncidentIdRef.current = null;
    }
  };

  const handleConfirmOkay = async () => {
    await handleCancelFalseAlarm();
  };

  const handleResolveEmergency = async () => {
    emergencyAudio.stopAll();
    setSirenActive(false);
    setMetronomeActive(false);
    setPhase('monitoring');
    setPulseStatus('normal');
    setTelemetry((prev) => ({ ...prev, bpm: 74, spo2: 98, gForce: 1.0 }));
    if (activeIncidentIdRef.current) {
      await persistIncidentPatch(activeIncidentIdRef.current, {
        status: 'resolved',
        compressionsCount,
      });
      activeIncidentIdRef.current = null;
    }
  };

  const handleRecordCompression = () => {
    emergencyAudio.unlock();
    emergencyAudio.playTone(920, 45, 0.16, 'sine');
    setCompressionsCount((prev) => {
      const next = prev + 1;
      if (activeIncidentIdRef.current && next - lastCompressionSyncRef.current >= 10) {
        lastCompressionSyncRef.current = next;
        void persistIncidentPatch(activeIncidentIdRef.current, { compressionsCount: next });
      }
      return next;
    });
  };

  const handleToggleMute = () => {
    const nextMuted = !audioMuted;
    setAudioMuted(nextMuted);
    if (nextMuted) {
      emergencyAudio.stopAll();
      setSirenActive(false);
      setMetronomeActive(false);
    }
  };

  const handleToggleSiren = () => {
    emergencyAudio.unlock();
    if (sirenActive) {
      emergencyAudio.stopSiren();
      setSirenActive(false);
    } else {
      setAudioMuted(false);
      emergencyAudio.startSiren();
      setSirenActive(true);
    }
  };

  const handleToggleMetronome = () => {
    emergencyAudio.unlock();
    if (metronomeActive) {
      emergencyAudio.stopMetronome();
      setMetronomeActive(false);
    } else {
      setAudioMuted(false);
      emergencyAudio.startMetronome(110);
      setMetronomeActive(true);
    }
  };

  const handleRepeatVoiceGuidance = () => {
    emergencyAudio.unlock();
    setAudioMuted(false);
    emergencyAudio.speakAlert(
      `Medical emergency! ${profile.displayName} collapsed and requires immediate CPR. Push hard and fast in the center of the chest at 110 beats per minute. Call emergency services now.`
    );
  };

  const handleShareSos = async () => {
    const text = `EMERGENCY SOS (${profile.displayName}): Sudden collapse detected (${
      pulseStatus === 'absent' ? 'NO PULSE — CPR NEEDED' : `${telemetry.bpm} BPM`
    }). Location: ${locationLabel} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}). Medical ID: ${
      medicalSummaryText
    }`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'PulseWatch Medical Emergency SOS',
          text,
          url: window.location.href,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareFeedback('SOS details copied to clipboard');
      window.setTimeout(() => setShareFeedback(''), 3000);
    } catch {
      setShareFeedback('Use Call or SMS buttons below to notify contacts');
      window.setTimeout(() => setShareFeedback(''), 3000);
    }
  };

  const handleSaveProfile = async (
    next: Omit<UserMedicalProfile, 'uid' | 'createdAt' | 'updatedAt'>
  ) => {
    setSavingProfile(true);
    try {
      if (user) {
        await saveUserProfile(user.uid, next);
      }
      setProfile((prev) => ({ ...prev, ...next }));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddContact = async (
    contact: Omit<EmergencyContact, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    setSavingContact(true);
    try {
      const id = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const fullContact: EmergencyContact = {
        ...contact,
        id,
        ownerId: user?.uid || 'local-wearer',
      };
      if (user) {
        await upsertEmergencyContact(user.uid, fullContact);
      }
      setContacts((prev) => [...prev, fullContact]);
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (user) {
      await removeEmergencyContact(user.uid, id);
    }
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAcknowledgeAlert = async (incidentId: string) => {
    if (!user?.email) return;
    await acknowledgeIncidentAsContact(incidentId, user.email);
  };

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.');
    }
  };

  const displayedIncidents = user ? cloudIncidents : localIncidents;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Top Bar Contract: Single Row, 3 Zones */}
      <header className="sticky top-0 z-30 bg-[#0B0F17]/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Wordmark */}
          <a
            href="#watch-monitor"
            className="text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            PulseWatch
          </a>

          {/* Zone 2: Concise Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a
              href="#watch-monitor"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Watch Monitor
            </a>
            <a
              href="#cpr-guide"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              CPR Guide
            </a>
            <a
              href="#contacts-medical"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contacts &amp; ID
            </a>
            <a
              href="#alert-log"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Alert Log
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-8">
        {/* Workspace Toolbar: Cloud Sync + Watch Mode */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight text-balance">
              Wearable Collapse Detection &amp; CPR Alert System
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              {user ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                  <Cloud className="w-3.5 h-3.5" />
                  Cloud Sync Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <CloudOff className="w-3.5 h-3.5 text-slate-400" />
                  Local Device Mode
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span>{user ? user.email : 'Sign in to sync contacts & send live cloud alerts'}</span>
              {shareFeedback && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-400 font-medium">{shareFeedback}</span>
                </>
              )}
            </div>
            {authError && <p className="text-xs text-rose-400">{authError}</p>}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsFullscreenWatch(true)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#111827] border border-slate-800 hover:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Watch className="w-4 h-4 text-rose-400" />
              <span>Watch Fullscreen</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4 text-sky-400" />
                <span>Sign In with Google</span>
              </button>
            )}
          </div>
        </div>

        {/* Primary Split Workspace: Smartwatch Device + CPR Bystander & Dispatch Panel */}
        <section
          id="watch-monitor"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <div className="lg:col-span-5 flex flex-col">
            <SmartwatchDevice
              phase={phase}
              telemetry={telemetry}
              pulseStatus={pulseStatus}
              countdownSec={countdownSec}
              pulseCheckProgress={pulseCheckProgress}
              compressionsCount={compressionsCount}
              cprElapsedSec={cprElapsedSec}
              profile={profile}
              watchShape={watchShape}
              isFullscreenWatch={isFullscreenWatch}
              audioMuted={audioMuted}
              liveMotionEnabled={liveMotionEnabled}
              onToggleShape={setWatchShape}
              onToggleFullscreen={() => setIsFullscreenWatch((v) => !v)}
              onToggleMute={handleToggleMute}
              onToggleLiveMotion={() => void handleToggleLiveMotion()}
              onTriggerScenario={(t, absent) => void handleTriggerScenario(t, absent)}
              onCancelFalseAlarm={() => void handleCancelFalseAlarm()}
              onConfirmOkay={() => void handleConfirmOkay()}
              onResolveEmergency={() => void handleResolveEmergency()}
              onRecordCompression={handleRecordCompression}
            />
          </div>

          <div id="cpr-guide" className="lg:col-span-7 flex flex-col">
            <CPRResponderPanel
              phase={phase}
              telemetry={telemetry}
              pulseStatus={pulseStatus}
              countdownSec={countdownSec}
              pulseCheckProgress={pulseCheckProgress}
              compressionsCount={compressionsCount}
              cprElapsedSec={cprElapsedSec}
              locationLabel={locationLabel}
              coords={coords}
              contacts={contacts}
              profile={profile}
              audioMuted={audioMuted}
              sirenActive={sirenActive}
              metronomeActive={metronomeActive}
              completedSteps={completedSteps}
              onToggleStep={(idx) =>
                setCompletedSteps((prev) =>
                  prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                )
              }
              onToggleSiren={handleToggleSiren}
              onToggleMetronome={handleToggleMetronome}
              onRepeatVoiceGuidance={handleRepeatVoiceGuidance}
              onRecordCompression={handleRecordCompression}
              onShareSos={() => void handleShareSos()}
              onResolveEmergency={() => void handleResolveEmergency()}
              onCancelFalseAlarm={() => void handleCancelFalseAlarm()}
            />
          </div>
        </section>

        {/* Emergency Contacts & Wearer Medical Profile */}
        <section id="contacts-medical">
          <ContactsAndMedicalPanel
            profile={profile}
            contacts={contacts}
            savingProfile={savingProfile}
            savingContact={savingContact}
            onSaveProfile={handleSaveProfile}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
          />
        </section>

        {/* Live Responder Feed & Incident Log */}
        <section id="alert-log">
          <IncidentHistoryPanel
            ownIncidents={displayedIncidents}
            responderAlerts={responderAlerts}
            currentUserEmail={user?.email || null}
            onAcknowledgeAlert={handleAcknowledgeAlert}
          />
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>PulseWatch · Installable Smartwatch Collapse &amp; CPR Emergency Assistant</span>
          <span>Always call local emergency services (911 / 112) in a life-threatening emergency.</span>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
