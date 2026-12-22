/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { CallProvider } from './context/CallContext';
import { PatientGeminiKeyProvider } from './context/PatientGeminiKeyContext';
import { CallOverlay } from './components/chat/CallOverlay';
import { Layout } from './components/layout/Layout';
import {
  getAppointmentIdFromPath,
  getDoctorSlugFromPath,
  getHospitalSlugFromPath,
  matchRoute,
} from './utils/router';
import { HomePage } from './pages/HomePage';
import { FaqPage } from './pages/FaqPage';
import { HelpPage } from './pages/HelpPage';
import { ContactPage } from './pages/ContactPage';
import { EmergencyPage } from './pages/EmergencyPage';
import {
  ForgotPasswordPage,
  RegisterPage,
  ResetPasswordPage,
  SignInPage,
} from './pages/AuthPages';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { EasyModePage } from './pages/EasyModePage';
import {
  AboutPage,
  AppPreviewPage,
  HowItWorksPage,
  LegalPage,
  NotFoundPage,
  ServicesPage,
} from './pages/InfoPages';

const HospitalsPage = lazy(() =>
  import('./pages/HospitalsPage').then((m) => ({ default: m.HospitalsPage }))
);
const HospitalDetailPage = lazy(() =>
  import('./pages/HospitalDetailPage').then((m) => ({ default: m.HospitalDetailPage }))
);
const DoctorsPage = lazy(() =>
  import('./pages/DoctorsPage').then((m) => ({ default: m.DoctorsPage }))
);
const DoctorDetailPage = lazy(() =>
  import('./pages/DoctorDetailPage').then((m) => ({ default: m.DoctorDetailPage }))
);
const AppointmentsPage = lazy(() =>
  import('./pages/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage }))
);
const AppointmentDetailPage = lazy(() =>
  import('./pages/AppointmentDetailPage').then((m) => ({ default: m.AppointmentDetailPage }))
);
const RecordsPage = lazy(() =>
  import('./pages/RecordsPage').then((m) => ({ default: m.RecordsPage }))
);
const MedicinesPage = lazy(() =>
  import('./pages/MedicinesPage').then((m) => ({ default: m.MedicinesPage }))
);
const MaternalCarePage = lazy(() =>
  import('./pages/MaternalCarePage').then((m) => ({ default: m.MaternalCarePage }))
);
const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage }))
);
const AiAssistantPage = lazy(() =>
  import('./pages/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage }))
);
const PatientDashboardPage = lazy(() =>
  import('./pages/DashboardsPage').then((m) => ({ default: m.PatientDashboardPage }))
);
const DoctorDashboardPage = lazy(() =>
  import('./pages/DashboardsPage').then((m) => ({ default: m.DoctorDashboardPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/DashboardsPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const ApplyDoctorPage = lazy(() =>
  import('./pages/ApplyDoctorPage').then((m) => ({ default: m.ApplyDoctorPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-ink-muted"
    >
      Loading SwasthyaSetu module...
    </div>
  );
}

function RouteRenderer() {
  const { currentPath } = useApp();
  const hospitalSlug = getHospitalSlugFromPath(currentPath);
  if (hospitalSlug) {
    return <HospitalDetailPage slug={hospitalSlug} />;
  }
  const doctorSlug = getDoctorSlugFromPath(currentPath);
  if (doctorSlug) {
    return <DoctorDetailPage slug={doctorSlug} />;
  }
  const appointmentId = getAppointmentIdFromPath(currentPath);
  if (appointmentId) {
    return <AppointmentDetailPage appointmentId={appointmentId} />;
  }
  const route = matchRoute(currentPath);

  switch (route) {
    case '/':
      return <HomePage />;
    case '/about':
      return <AboutPage />;
    case '/services':
      return <ServicesPage />;
    case '/how-it-works':
      return <HowItWorksPage />;
    case '/faq':
      return <FaqPage />;
    case '/help':
      return <HelpPage />;
    case '/contact':
      return <ContactPage />;
    case '/emergency':
      return <EmergencyPage />;
    case '/app-preview':
      return <AppPreviewPage />;
    case '/privacy':
      return <LegalPage type="privacy" />;
    case '/terms':
      return <LegalPage type="terms" />;
    case '/signin':
      return <SignInPage />;
    case '/register':
      return <RegisterPage />;
    case '/forgot-password':
      return <ForgotPasswordPage />;
    case '/reset-password':
      return <ResetPasswordPage />;
    case '/auth/callback':
      return <AuthCallbackPage />;
    case '/dashboard':
    case '/patient/dashboard':
      return <PatientDashboardPage />;
    case '/dashboard/doctor':
    case '/doctor/dashboard':
      return <DoctorDashboardPage />;
    case '/dashboard/admin':
    case '/admin/dashboard':
      return <AdminDashboardPage />;
    case '/apply-doctor':
      return <ApplyDoctorPage />;
    case '/profile':
      return <ProfilePage />;
    case '/settings':
      return <SettingsPage />;
    case '/onboarding':
      return <OnboardingPage />;
    case '/easy-mode':
      return <EasyModePage />;
    case '/hospitals':
      return <HospitalsPage />;
    case '/doctors':
      return <DoctorsPage />;
    case '/appointments':
      return <AppointmentsPage />;
    case '/medicines':
      return <MedicinesPage />;
    case '/maternal-care':
      return <MaternalCarePage />;
    case '/messages':
      return <MessagesPage />;
    case '/ai-assistant':
      return <AiAssistantPage />;
    case '/records':
      return <RecordsPage />;
    default:
      return <NotFoundPage />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <AuthProvider>
        <PatientGeminiKeyProvider>
          <CallProvider>
            <Layout>
              <Suspense fallback={<RouteLoadingFallback />}>
                <RouteRenderer />
              </Suspense>
            </Layout>
            <CallOverlay />
          </CallProvider>
        </PatientGeminiKeyProvider>
      </AuthProvider>
    </AppProvider>
  );
}
