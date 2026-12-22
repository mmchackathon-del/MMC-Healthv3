import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { NEPAL_PROVINCES, type DoctorAvailabilityStatus } from '../types/database';
import {
  updateOwnDoctorProfile,
  updateOwnProfile,
  uploadUserAvatar,
} from '../lib/authService';
import { getInitials, validateAvatarFile, validatePhoneOptional } from '../utils/authValidation';
import { AppLink, Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';

export function ProfilePage() {
  const { p2, t, pushToast } = useApp();
  const { account, user, roles, refreshAccount } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ne'>('en');

  const [docName, setDocName] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [hospitalAffiliation, setHospitalAffiliation] = useState('');
  const [consultationInfo, setConsultationInfo] = useState('');
  const [availability, setAvailability] = useState<DoctorAvailabilityStatus>('unavailable');

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!account) return;
    setDisplayName(account.profile.display_name ?? '');
    setPhone(account.profile.phone ?? '');
    setDob(account.profile.date_of_birth ?? '');
    setAddress(account.profile.address ?? '');
    setProvince(account.profile.province ?? '');
    setDistrict(account.profile.district ?? '');
    setMunicipality(account.profile.municipality ?? '');
    setEmergencyName(account.profile.emergency_contact_name ?? '');
    setEmergencyPhone(account.profile.emergency_contact_phone ?? '');
    setPreferredLanguage(account.profile.preferred_language ?? 'en');
    setAvatarPreview(account.profile.avatar_url ?? null);

    if (account.doctorProfile) {
      setDocName(account.doctorProfile.full_name ?? '');
      setSpecialization(account.doctorProfile.specialization ?? '');
      setQualifications(account.doctorProfile.qualifications ?? '');
      setRegistrationNumber(account.doctorProfile.registration_number ?? '');
      setHospitalAffiliation(account.doctorProfile.hospital_affiliation ?? '');
      setConsultationInfo(account.doctorProfile.consultation_info ?? '');
      setAvailability(account.doctorProfile.availability_status ?? 'unavailable');
    }
  }, [account]);

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = event.target.files?.[0];
    if (!file || !user) return;
    const check = validateAvatarFile({ name: file.name, type: file.type, size: file.size });
    if (!check.valid) {
      setErrorMsg(check.error ?? 'Invalid image file.');
      return;
    }
    setUploading(true);
    const res = await uploadUserAvatar(user.id, file);
    setUploading(false);
    if (!res.ok || !res.data) {
      setErrorMsg(res.error ?? t.common.errorTitle);
      return;
    }
    setAvatarPreview(res.data.publicUrl);
    await refreshAccount();
    pushToast({ title: p2.profile.avatarSaved, tone: 'success' });
  };

  const handleSaveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    const phoneErr = validatePhoneOptional(phone) ?? validatePhoneOptional(emergencyPhone);
    if (phoneErr) {
      setErrorMsg(phoneErr);
      return;
    }
    setSaving(true);
    const res = await updateOwnProfile(user.id, {
      display_name: displayName,
      phone,
      date_of_birth: dob || null,
      address,
      province,
      district,
      municipality,
      emergency_contact_name: emergencyName,
      emergency_contact_phone: emergencyPhone,
      preferred_language: preferredLanguage,
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? t.common.errorTitle);
      return;
    }
    await refreshAccount();
    pushToast({ title: p2.profile.savedToast, tone: 'success' });
  };

  const handleSaveDoctor = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setSaving(true);
    const res = await updateOwnDoctorProfile(user.id, {
      full_name: docName,
      specialization,
      qualifications,
      registration_number: registrationNumber,
      hospital_affiliation: hospitalAffiliation,
      consultation_info: consultationInfo,
      availability_status: availability,
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? t.common.errorTitle);
      return;
    }
    await refreshAccount();
    pushToast({ title: p2.profile.savedToast, tone: 'success' });
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
              {p2.profile.title}
            </h1>
            <p className="mt-2 text-sm text-ink-muted">{p2.profile.subtitle}</p>
          </div>
          <AppLink to="/settings" variant="outline" size="sm">
            {p2.profile.viewSettings}
          </AppLink>
        </header>

        {errorMsg ? (
          <div className="mt-6">
            <ErrorState title={t.common.errorTitle} description={errorMsg} />
          </div>
        ) : null}

        {/* Avatar Section */}
        <section className="mt-8 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-ink">{p2.profile.avatarHeading}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-strong bg-brand-soft text-xl font-bold text-brand-strong">
              {avatarPreview && avatarPreview.startsWith('https://') ? (
                <img
                  src={avatarPreview}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{getInitials(displayName || user?.email || 'CC')}</span>
              )}
            </div>
            <div>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-canvas px-4 text-sm font-medium text-ink hover:bg-surface-subtle">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{uploading ? p2.profile.uploading : p2.profile.uploadAvatar}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
              <p className="mt-2 text-xs text-ink-muted">{p2.profile.avatarHelp}</p>
            </div>
          </div>
        </section>

        {/* Personal Profile Form */}
        <form onSubmit={handleSaveProfile} className="mt-6 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-ink">{p2.profile.personalHeading}</h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="block text-sm font-medium text-ink">
                {p2.profile.displayName}
              </label>
              <input
                id="prof-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-sm font-medium text-ink">
                {p2.profile.email}
              </label>
              <input
                id="prof-email"
                value={user?.email ?? ''}
                disabled
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border bg-surface-subtle px-3 text-base text-ink-muted"
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className="block text-sm font-medium text-ink">
                {p2.profile.phone}
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="prof-dob" className="block text-sm font-medium text-ink">
                {p2.profile.dateOfBirth}
              </label>
              <input
                id="prof-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="prof-province" className="block text-sm font-medium text-ink">
                {p2.profile.province}
              </label>
              <select
                id="prof-province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              >
                <option value="">{p2.profile.selectProvince}</option>
                {NEPAL_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prof-district" className="block text-sm font-medium text-ink">
                {p2.profile.district}
              </label>
              <input
                id="prof-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="prof-municipality" className="block text-sm font-medium text-ink">
                {p2.profile.municipality}
              </label>
              <input
                id="prof-municipality"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="prof-address" className="block text-sm font-medium text-ink">
                {p2.profile.address}
              </label>
              <input
                id="prof-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="prof-em-name" className="block text-sm font-medium text-ink">
                {p2.profile.emergencyName}
              </label>
              <input
                id="prof-em-name"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="prof-em-phone" className="block text-sm font-medium text-ink">
                {p2.profile.emergencyPhone}
              </label>
              <input
                id="prof-em-phone"
                type="tel"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
              />
            </div>
          </div>
          <div className="mt-6">
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? p2.auth.working : p2.profile.saveProfile}
            </Button>
          </div>
        </form>

        {/* Doctor Profile Foundation */}
        {roles.includes('doctor') ? (
          <form onSubmit={handleSaveDoctor} className="mt-6 rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-ink">{p2.profile.doctorSectionTitle}</h2>
            <p className="mt-1 text-xs text-ink-muted">{p2.auth.doctorPendingNotice}</p>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="doc-name" className="block text-sm font-medium text-ink">
                  {p2.profile.doctorFullName}
                </label>
                <input
                  id="doc-name"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="doc-spec" className="block text-sm font-medium text-ink">
                  {p2.profile.specialization}
                </label>
                <input
                  id="doc-spec"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="doc-qual" className="block text-sm font-medium text-ink">
                  {p2.profile.qualifications}
                </label>
                <input
                  id="doc-qual"
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="doc-reg" className="block text-sm font-medium text-ink">
                  {p2.profile.registrationNumber}
                </label>
                <input
                  id="doc-reg"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="doc-hosp" className="block text-sm font-medium text-ink">
                  {p2.profile.hospitalAffiliation}
                </label>
                <input
                  id="doc-hosp"
                  value={hospitalAffiliation}
                  onChange={(e) => setHospitalAffiliation(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="doc-avail" className="block text-sm font-medium text-ink">
                  {p2.profile.availabilityStatus}
                </label>
                <select
                  id="doc-avail"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as DoctorAvailabilityStatus)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-base text-ink"
                >
                  <option value="available">{p2.profile.availAvailable}</option>
                  <option value="busy">{p2.profile.availBusy}</option>
                  <option value="unavailable">{p2.profile.availUnavailable}</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="doc-info" className="block text-sm font-medium text-ink">
                  {p2.profile.consultationInfo}
                </label>
                <textarea
                  id="doc-info"
                  rows={3}
                  value={consultationInfo}
                  onChange={(e) => setConsultationInfo(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-border-strong bg-canvas p-3 text-base text-ink"
                />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button type="submit" variant="secondary" size="md" disabled={saving}>
                {p2.profile.saveDoctorProfile}
              </Button>
              <AppLink to="/dashboard/doctor" variant="outline" size="md">
                Manage Availability &amp; Credentials
              </AppLink>
            </div>
          </form>
        ) : null}
      </div>
    </ProtectedRoute>
  );
}
