import React from 'react';
import { BellRing, Check, Clock, MapPin } from 'lucide-react';
import type { EmergencyIncident } from '../types/emergency';

interface IncidentHistoryPanelProps {
  ownIncidents: EmergencyIncident[];
  responderAlerts: EmergencyIncident[];
  currentUserEmail: string | null;
  onAcknowledgeAlert: (incidentId: string) => Promise<void>;
}

export const IncidentHistoryPanel: React.FC<IncidentHistoryPanelProps> = ({
  ownIncidents,
  responderAlerts,
  currentUserEmail,
  onAcknowledgeAlert,
}) => {
  const formatTimestamp = (ms: number) => {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const statusText = (status: EmergencyIncident['status']) => {
    switch (status) {
      case 'cpr_active':
        return 'CPR Alert Active';
      case 'pulse_check':
        return 'Checking Pulse';
      case 'countdown':
        return 'Pre-Alert Countdown';
      case 'resolved':
        return 'Resolved';
      case 'false_alarm':
        return 'False Alarm Cancelled';
    }
  };

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Live Responder Feed &amp; Incident Log</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time alerts received as an emergency contact and recorded collapse history
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400">
          {ownIncidents.length} wearer logs · {responderAlerts.length} incoming alerts
        </span>
      </div>

      {/* Incoming Emergency Alerts where current user is listed as an Emergency Contact */}
      {responderAlerts.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5" />
            <span>Incoming Emergency Contact Alerts</span>
          </h3>
          <div className="space-y-2.5">
            {responderAlerts.map((alert) => {
              const isActive =
                alert.status === 'cpr_active' ||
                alert.status === 'pulse_check' ||
                alert.status === 'countdown';
              const alreadyAcked = Boolean(alert.acknowledgedBy);
              return (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                    isActive
                      ? 'bg-rose-950/35 border-rose-500/60'
                      : 'bg-[#0B0F17] border-slate-800'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                      <span>{alert.wearerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className={isActive ? 'text-rose-400' : 'text-slate-400'}>
                        {statusText(alert.status)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                      <span className="font-mono">{alert.pulseBpm} BPM ({alert.pulseStatus})</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-sky-400" />
                        {alert.locationLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(alert.createdAtMs)}</span>
                    </div>
                    {alert.medicalSummary && (
                      <p className="text-xs text-slate-400">{alert.medicalSummary}</p>
                    )}
                  </div>

                  {isActive && currentUserEmail && (
                    <button
                      type="button"
                      disabled={alreadyAcked}
                      onClick={() => void onAcknowledgeAlert(alert.id)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-emerald-400 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {alreadyAcked
                          ? `Acknowledged (${alert.acknowledgedBy})`
                          : 'Respond / On My Way'}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Wearer Incident History */}
      <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-[#0B0F17] overflow-hidden">
        {ownIncidents.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            No collapse or SOS incidents recorded yet. Trigger a collapse scenario on the watch above to verify the full pulse check, CPR audio beacon, and contact dispatch flow.
          </div>
        ) : (
          ownIncidents.map((inc) => (
            <div key={inc.id} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                  <span>
                    {inc.triggerType === 'sudden_collapse'
                      ? 'Sudden Collapse'
                      : inc.triggerType === 'fall_detected'
                        ? 'Fall Impact'
                        : 'Manual Watch SOS'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      inc.status === 'cpr_active'
                        ? 'text-rose-400 font-semibold'
                        : inc.status === 'resolved'
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                    }
                  >
                    {statusText(inc.status)}
                  </span>
                </div>
                <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {formatTimestamp(inc.createdAtMs)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{inc.pulseBpm} BPM</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{inc.compressionsCount} compressions</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[200px]">{inc.locationLabel}</span>
                </div>
              </div>

              <div className="text-right text-xs text-slate-400 font-mono shrink-0">
                {inc.acknowledgedBy ? (
                  <span className="text-emerald-400">Ack: {inc.acknowledgedBy}</span>
                ) : (
                  <span>{inc.notifiedEmails.length} cloud notified</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
