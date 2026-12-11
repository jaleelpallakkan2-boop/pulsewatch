import React, { useState } from 'react';
import { Plus, Save, ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import {
  BLOOD_TYPES,
  FIELD_LIMITS,
  type BloodType,
  type EmergencyContact,
  type FallSensitivity,
  type UserMedicalProfile,
} from '../types/emergency';

interface ContactsAndMedicalPanelProps {
  profile: UserMedicalProfile;
  contacts: EmergencyContact[];
  savingProfile: boolean;
  savingContact: boolean;
  onSaveProfile: (next: Omit<UserMedicalProfile, 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onAddContact: (contact: Omit<EmergencyContact, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
}

export const ContactsAndMedicalPanel: React.FC<ContactsAndMedicalPanelProps> = ({
  profile,
  contacts,
  savingProfile,
  savingContact,
  onSaveProfile,
  onAddContact,
  onDeleteContact,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bloodType, setBloodType] = useState<BloodType>(profile.bloodType);
  const [allergies, setAllergies] = useState(profile.allergies);
  const [conditions, setConditions] = useState(profile.conditions);
  const [medications, setMedications] = useState(profile.medications);
  const [cprThresholdBpm, setCprThresholdBpm] = useState(profile.cprThresholdBpm);
  const [fallSensitivity, setFallSensitivity] = useState<FallSensitivity>(profile.fallSensitivity);
  const [autoCallDelaySec, setAutoCallDelaySec] = useState(profile.autoCallDelaySec);
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [contactName, setContactName] = useState('');
  const [relationship, setRelationship] = useState('Spouse');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notifySms, setNotifySms] = useState(true);
  const [notifyPush, setNotifyPush] = useState(true);
  const [formError, setFormError] = useState('');

  React.useEffect(() => {
    setDisplayName(profile.displayName);
    setBloodType(profile.bloodType);
    setAllergies(profile.allergies);
    setConditions(profile.conditions);
    setMedications(profile.medications);
    setCprThresholdBpm(profile.cprThresholdBpm);
    setFallSensitivity(profile.fallSensitivity);
    setAutoCallDelaySec(profile.autoCallDelaySec);
  }, [profile]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({
      displayName: displayName.trim() || 'Watch Wearer',
      email: profile.email,
      bloodType,
      allergies: allergies.trim() || 'None reported',
      conditions: conditions.trim() || 'None reported',
      medications: medications.trim() || 'None',
      cprThresholdBpm,
      fallSensitivity,
      autoCallDelaySec,
    });
    setProfileSavedNotice(true);
    window.setTimeout(() => setProfileSavedNotice(false), 2500);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!contactName.trim() || phone.trim().length < 5) {
      setFormError('Enter a valid name and phone number (minimum 5 characters).');
      return;
    }
    await onAddContact({
      name: contactName.trim(),
      relationship: relationship.trim() || 'Family',
      phone: phone.trim(),
      email: email.trim(),
      notifySms,
      notifyPush,
      priority: Math.min(10, contacts.length + 1),
    });
    setContactName('');
    setPhone('');
    setEmail('');
    setShowAddForm(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Emergency Contacts Manager */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Emergency Contacts</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Notified automatically with GPS coordinates and pulse status if you collapse
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>{showAddForm ? 'Close Form' : 'Add Contact'}</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={(e) => void handleContactSubmit(e)}
            className="bg-[#0B0F17] border border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Sarah Chen"
                  className="w-full min-h-[40px] rounded-lg bg-[#111827] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label htmlFor="contact-rel" className="block text-xs font-medium text-slate-300 mb-1">
                  Relationship
                </label>
                <input
                  id="contact-rel"
                  type="text"
                  maxLength={FIELD_LIMITS.RELATIONSHIP_MAX}
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="Spouse, Parent, Doctor"
                  className="w-full min-h-[40px] rounded-lg bg-[#111827] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="contact-phone" className="block text-xs font-medium text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  required
                  maxLength={FIELD_LIMITS.PHONE_MAX}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 019 4821"
                  className="w-full min-h-[40px] rounded-lg bg-[#111827] border border-slate-700 px-3 py-2 text-sm text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300 mb-1">
                  Google / Cloud Alert Email (Optional)
                </label>
                <input
                  id="contact-email"
                  type="email"
                  maxLength={FIELD_LIMITS.EMAIL_MAX}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sarah@example.com"
                  className="w-full min-h-[40px] rounded-lg bg-[#111827] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifySms}
                  onChange={(e) => setNotifySms(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-rose-500"
                />
                <span>Include in SMS Emergency Dispatch</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyPush}
                  onChange={(e) => setNotifyPush(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-rose-500"
                />
                <span>Live Cloud Responder Feed</span>
              </label>
            </div>

            {formError && <p className="text-xs text-rose-400">{formError}</p>}

            <button
              type="submit"
              disabled={savingContact}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{savingContact ? 'Saving Contact...' : 'Save Emergency Contact'}</span>
            </button>
          </form>
        )}

        <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-[#0B0F17] overflow-hidden">
          {contacts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No contacts saved. Add at least one family member or responder.
            </div>
          ) : (
            contacts.map((c, index) => (
              <div key={c.id} className="px-4 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-500">0{index + 1}.</span>
                    <span className="text-sm font-semibold text-white truncate">{c.name}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span>{c.relationship}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{c.phone}</span>
                    {c.email && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[160px]">{c.email}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteContact(c.id)}
                  aria-label={`Remove ${c.name}`}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Wearer Medical ID & Watch Sensor Calibration */}
      <form
        onSubmit={(e) => void handleProfileSubmit(e)}
        className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-sky-400" />
              <span>Medical ID &amp; Watch Thresholds</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Displayed to bystanders on the watch screen and sent to responders
            </p>
          </div>
          {profileSavedNotice && (
            <span className="text-xs font-medium text-emerald-400">Saved</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="med-name" className="block text-xs font-medium text-slate-300 mb-1">
              Wearer Name
            </label>
            <input
              id="med-name"
              type="text"
              maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div>
            <label htmlFor="med-blood" className="block text-xs font-medium text-slate-300 mb-1">
              Blood Type
            </label>
            <select
              id="med-blood"
              value={bloodType}
              onChange={(e) => setBloodType(e.target.value as BloodType)}
              className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            >
              {BLOOD_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="med-allergies" className="block text-xs font-medium text-slate-300 mb-1">
            Allergies
          </label>
          <input
            id="med-allergies"
            type="text"
            maxLength={FIELD_LIMITS.MEDICAL_TEXT_MAX}
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="med-conditions" className="block text-xs font-medium text-slate-300 mb-1">
              Cardiac / Medical Conditions
            </label>
            <input
              id="med-conditions"
              type="text"
              maxLength={FIELD_LIMITS.MEDICAL_TEXT_MAX}
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
              className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div>
            <label htmlFor="med-meds" className="block text-xs font-medium text-slate-300 mb-1">
              Active Medications
            </label>
            <input
              id="med-meds"
              type="text"
              maxLength={FIELD_LIMITS.MEDICAL_TEXT_MAX}
              value={medications}
              onChange={(e) => setMedications(e.target.value)}
              className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label htmlFor="cal-bpm" className="block text-xs font-medium text-slate-300 mb-1">
              CPR Trigger (&lt; BPM)
            </label>
            <input
              id="cal-bpm"
              type="number"
              min={FIELD_LIMITS.CPR_THRESHOLD_MIN}
              max={FIELD_LIMITS.CPR_THRESHOLD_MAX}
              value={cprThresholdBpm}
              onChange={(e) => setCprThresholdBpm(Number(e.target.value))}
              className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div>
            <label htmlFor="cal-sens" className="block text-xs font-medium text-slate-300 mb-1">
              Collapse Sensitivity
            </label>
            <select
              id="cal-sens"
              value={fallSensitivity}
              onChange={(e) => setFallSensitivity(e.target.value as FallSensitivity)}
              className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            >
              <option value="high">High (Recommended)</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div>
            <label htmlFor="cal-delay" className="block text-xs font-medium text-slate-300 mb-1">
              Cancel Window (sec)
            </label>
            <input
              id="cal-delay"
              type="number"
              min={FIELD_LIMITS.AUTO_DELAY_MIN}
              max={FIELD_LIMITS.AUTO_DELAY_MAX}
              value={autoCallDelaySec}
              onChange={(e) => setAutoCallDelaySec(Number(e.target.value))}
              className="w-full min-h-[40px] rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 transition-colors"
        >
          <Save className="w-4 h-4 text-sky-400" />
          <span>{savingProfile ? 'Saving Medical Profile...' : 'Save Medical ID & Watch Calibration'}</span>
        </button>
      </form>
    </div>
  );
};
