import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Copy,
  ExternalLink,
  LocateFixed,
  PhoneCall,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchEmergencyContacts } from '../lib/hospitalService';
import type { EmergencyContactRecord } from '../types/database';
import {
  getEmergencyContactsForCountry,
  sanitizeExternalUrl,
  sanitizePhoneHref,
  SUPPORTED_COUNTRIES,
} from '../utils/facilityUtils';
import type { GeoCoordinates } from '../utils/geo';
import { AppLink, Button } from '../components/ui/Button';

export function EmergencyPage() {
  const { t, p3, language, pushToast } = useApp();
  const { account } = useAuth();
  const [countryCode, setCountryCode] = useState<string>('NP');
  const [remoteContacts, setRemoteContacts] = useState<EmergencyContactRecord[]>([]);
  const [coords, setCoords] = useState<GeoCoordinates | null>(null);
  const [locError, setLocError] = useState<string>('');

  useEffect(() => {
    let active = true;
    fetchEmergencyContacts(countryCode).then((res) => {
      if (!active) return;
      if (res.ok && res.data && res.data.length > 0) {
        setRemoteContacts(res.data);
      } else {
        setRemoteContacts([]);
      }
    });
    return () => {
      active = false;
    };
  }, [countryCode]);

  const contacts = getEmergencyContactsForCountry(countryCode, remoteContacts);
  const primaryAmbulance = contacts.find((c) => c.is_primary_ambulance) ?? null;
  const emergencyName = account?.profile.emergency_contact_name ?? null;
  const emergencyPhone = account?.profile.emergency_contact_phone ?? null;
  const personalTel = sanitizePhoneHref(emergencyPhone);

  const handleGetCoordinates = () => {
    setLocError('');
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocError(p3.directory.locationUnsupportedError);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      () => {
        setLocError(p3.directory.locationDeniedError);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleCopyCoordinates = async () => {
    if (!coords) return;
    const text = `${coords.lat}, ${coords.lng}`;
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ title: p3.emergency.coordinatesCopied, tone: 'success' });
    } catch {
      pushToast({ title: text, tone: 'info' });
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emergency">{t.nav.emergency}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {countryCode === 'NP'
              ? t.emergencyPage.heading
              : language === 'ne'
                ? 'आकस्मिक जानकारी'
                : 'Emergency Information'}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-secondary">
            {countryCode === 'NP'
              ? t.emergencyPage.description
              : language === 'ne'
                ? 'देशअनुसार प्रमाणित सार्वजनिक आकस्मिक फोन नम्बरहरू। नेपाल बाहेकका देशका लागि स्वास्थ्य सेतु ले नेपालका नम्बरहरू पुनः प्रयोग गर्दैन।'
                : 'Verified public emergency telephone numbers by country. SwasthyaSetu never reuses Nepal emergency numbers for other regions.'}
          </p>
        </div>

        <div className="sm:w-72 sm:shrink-0">
          <label htmlFor="emergency-country" className="block text-xs font-semibold text-ink-secondary">
            {p3.emergency.countrySelectorLabel}
          </label>
          <select
            id="emergency-country"
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-ink"
          >
            {SUPPORTED_COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {language === 'ne' ? country.nameNe : country.nameEn}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div
        role="note"
        className="mt-8 flex items-start gap-3 rounded-xl border border-emergency/35 bg-emergency-soft p-5"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-emergency" aria-hidden="true" />
        <div>
          <h2 className="text-base font-semibold text-emergency">
            {t.emergencyPage.disclaimerTitle}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink">{p3.emergency.dialerNote}</p>
        </div>
      </div>

      {contacts.length === 0 ? (
        <section className="mt-8 rounded-xl border border-border bg-surface p-8 text-center">
          <h2 className="text-lg font-semibold text-ink">{p3.emergency.otherCountryTitle}</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
            {p3.emergency.otherCountryBody}
          </p>
        </section>
      ) : (
        <>
          {primaryAmbulance ? (
            <section
              aria-labelledby="primary-ambulance-heading"
              className="mt-8 rounded-xl border border-emergency/45 bg-surface p-6 sm:p-8"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emergency">
                    {p3.emergency.primaryAmbulanceHeading}
                  </p>
                  <h2
                    id="primary-ambulance-heading"
                    className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl"
                  >
                    {language === 'ne'
                      ? (primaryAmbulance.service_name_ne ?? primaryAmbulance.service_name_en)
                      : primaryAmbulance.service_name_en}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {language === 'ne'
                      ? (primaryAmbulance.description_ne ?? primaryAmbulance.description_en)
                      : primaryAmbulance.description_en}
                  </p>
                  <p className="mt-2 text-xs text-ink-muted">
                    {p3.emergency.verifiedDateLabel} {primaryAmbulance.verified_on}
                    {primaryAmbulance.source_url && sanitizeExternalUrl(primaryAmbulance.source_url) ? (
                      <>
                        {' · '}
                        <a
                          href={sanitizeExternalUrl(primaryAmbulance.source_url) as string}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-brand underline"
                        >
                          <span>{p3.emergency.verifiedSourceLabel}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </>
                    ) : null}
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:shrink-0">
                  <a
                    href={sanitizePhoneHref(primaryAmbulance.phone_number) ?? `tel:${primaryAmbulance.phone_number}`}
                    className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-xl bg-emergency px-7 text-lg font-bold text-on-emergency hover:bg-emergency-hover cc-transition"
                  >
                    <PhoneCall className="h-5 w-5" aria-hidden="true" />
                    <span>{t.common.callNow} {primaryAmbulance.phone_number}</span>
                  </a>
                  <AppLink to="/hospitals?nearby=1" variant="outline" size="md">
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                    <span>{p3.emergency.nearbyHospitalsCta}</span>
                  </AppLink>
                </div>
              </div>
            </section>
          ) : null}

          <section aria-labelledby="emergency-numbers-heading" className="mt-10">
            <h2
              id="emergency-numbers-heading"
              className="font-display text-2xl font-bold tracking-tight text-ink"
            >
              {t.emergencyPage.numbersHeading}
            </h2>
            <p className="mt-2 text-sm text-ink-muted">{t.emergencyPage.numbersDescription}</p>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {contacts.map((item) => {
                const serviceName =
                  language === 'ne' ? (item.service_name_ne ?? item.service_name_en) : item.service_name_en;
                const coverage =
                  language === 'ne' ? (item.coverage_ne ?? item.coverage_en) : item.coverage_en;
                const desc =
                  language === 'ne' ? (item.description_ne ?? item.description_en) : item.description_en;
                const telHref = sanitizePhoneHref(item.phone_number) ?? `tel:${item.phone_number}`;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-surface p-6"
                  >
                    <div>
                      <p className="text-xs font-medium text-ink-muted">{coverage}</p>
                      <h3 className="mt-1.5 text-lg font-semibold text-ink">{serviceName}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{desc}</p>
                    </div>
                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
                      <span className="font-display text-3xl font-bold text-emergency tabular-nums">
                        {item.phone_number}
                      </span>
                      <a
                        href={telHref}
                        aria-label={`${t.common.callNow} ${serviceName} ${item.phone_number}`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emergency px-4 text-sm font-medium text-on-emergency hover:bg-emergency-hover cc-transition"
                      >
                        <PhoneCall className="h-4 w-4" aria-hidden="true" />
                        <span>{t.common.callNow}</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Optional consent-based location sharing & personal emergency contact */}
      <section className="mt-12 grid grid-cols-1 gap-6 border-t border-border pt-10 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="flex items-start gap-2 text-lg font-semibold text-ink">
            <LocateFixed className="mt-1 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <span>{p3.emergency.shareLocationTitle}</span>
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {countryCode === 'NP'
              ? p3.emergency.shareLocationBody
              : language === 'ne'
                ? 'तपाईंले चाहनुभएमा मात्र, स्थानीय आकस्मिक सेवा अपरेटरलाई पढेर सुनाउन वा कपी गर्न ब्राउजरमै हालको निर्देशांक देखाउन सकिन्छ। निर्देशांक स्वास्थ्य सेतु सर्भरमा कहिल्यै सुरक्षित हुँदैन।'
                : 'Only if you choose, fetch your current coordinates right in your browser so you can read or copy them to your local emergency operator. Coordinates are never saved to SwasthyaSetu servers.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {coords ? (
              <>
                <Button type="button" variant="primary" size="sm" onClick={handleCopyCoordinates}>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>{p3.emergency.copyCoordinatesButton}</span>
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setCoords(null)}>
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>{p3.emergency.clearCoordinatesButton}</span>
                </Button>
              </>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={handleGetCoordinates}>
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
                <span>{p3.emergency.getCoordinatesButton}</span>
              </Button>
            )}
          </div>
          {coords ? (
            <p className="mt-3 rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm font-semibold text-ink tabular-nums">
              {coords.lat}, {coords.lng}
            </p>
          ) : null}
          {locError ? <p className="mt-3 text-xs text-warning">{locError}</p> : null}
        </div>

        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="flex items-start gap-2 text-lg font-semibold text-ink">
            <UserCheck className="mt-1 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
            <span>{p3.emergency.personalContactHeading}</span>
          </h2>
          {emergencyName && personalTel ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-canvas p-4">
              <div>
                <p className="font-semibold text-ink">{emergencyName}</p>
                <p className="text-sm text-ink-muted tabular-nums">{emergencyPhone}</p>
              </div>
              <a
                href={personalTel}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-teal px-4 text-sm font-medium text-on-teal"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>{t.common.callNow}</span>
              </a>
            </div>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {p3.emergency.personalContactEmpty}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <AppLink to="/profile" variant="outline" size="sm">
              {t.nav.signIn} / Profile
            </AppLink>
            <AppLink to="/hospitals?nearby=1" variant="outline" size="sm">
              {p3.emergency.nearbyHospitalsCta}
            </AppLink>
          </div>
        </div>
      </section>

      <section aria-labelledby="emergency-guidance-heading" className="mt-12 border-t border-border pt-10">
        <h2
          id="emergency-guidance-heading"
          className="font-display text-xl font-bold tracking-tight text-ink"
        >
          {t.emergencyPage.guidanceHeading}
        </h2>
        <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-ink-secondary">
          {t.emergencyPage.guidanceSteps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}
