export type BloodType = 'O+' | 'O-' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'Unknown';
export type FallSensitivity = 'low' | 'medium' | 'high';
export type IncidentStatus = 'countdown' | 'pulse_check' | 'cpr_active' | 'resolved' | 'false_alarm';
export type TriggerType = 'sudden_collapse' | 'fall_detected' | 'manual_sos';
export type PulseStatus = 'checking' | 'absent' | 'critical_low' | 'normal';
export type WatchShape = 'round' | 'square';

export const BLOOD_TYPES: BloodType[] = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'];

export const FIELD_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 120,
  MEDICAL_TEXT_MAX: 300,
  RELATIONSHIP_MAX: 40,
  PHONE_MAX: 25,
  LOCATION_MAX: 140,
  MEDICAL_SUMMARY_MAX: 400,
  NOTIFIED_EMAILS_MAX: 5,
  CPR_THRESHOLD_MIN: 30,
  CPR_THRESHOLD_MAX: 60,
  AUTO_DELAY_MIN: 5,
  AUTO_DELAY_MAX: 30,
} as const;

export interface UserMedicalProfile {
  uid: string;
  displayName: string;
  email: string;
  bloodType: BloodType;
  allergies: string;
  conditions: string;
  medications: string;
  cprThresholdBpm: number;
  fallSensitivity: FallSensitivity;
  autoCallDelaySec: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmergencyContact {
  id: string;
  ownerId: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  notifySms: boolean;
  notifyPush: boolean;
  priority: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmergencyIncident {
  id: string;
  ownerId: string;
  wearerName: string;
  status: IncidentStatus;
  triggerType: TriggerType;
  pulseBpm: number;
  pulseStatus: PulseStatus;
  latitude: number;
  longitude: number;
  locationLabel: string;
  cprStarted: boolean;
  compressionsCount: number;
  medicalSummary: string;
  notifiedEmails: string[];
  acknowledgedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type WatchEmergencyPhase =
  | 'monitoring'
  | 'countdown'
  | 'pulse_check'
  | 'cpr_alert'
  | 'recovery_confirm';

export interface TelemetrySnapshot {
  bpm: number;
  spo2: number;
  gForce: number;
  signalQuality: 'strong' | 'weak' | 'lost';
  timestamp: number;
}
