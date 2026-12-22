import type { LanguageCode } from '../types/database';

export interface OnboardingStepCopy {
  step: number;
  title: string;
  body: string;
  tip: string;
}

export interface Phase2Copy {
  supabaseNotice: {
    title: string;
    body: string;
    missingLabel: string;
    hint: string;
    migrationNote: string;
  };
  auth: {
    signInTitle: string;
    signInSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    forgotTitle: string;
    forgotSubtitle: string;
    resetTitle: string;
    resetSubtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    roleLabel: string;
    rolePatient: string;
    rolePatientDesc: string;
    roleDoctor: string;
    roleDoctorDesc: string;
    roleAdminNote: string;
    signInButton: string;
    registerButton: string;
    sendResetButton: string;
    updatePasswordButton: string;
    forgotPasswordLink: string;
    haveAccount: string;
    needAccount: string;
    signOutButton: string;
    verificationSentTitle: string;
    verificationSentBody: string;
    resetSentTitle: string;
    resetSentBody: string;
    passwordUpdatedTitle: string;
    passwordUpdatedBody: string;
    sessionExpiredBanner: string;
    working: string;
    accessRequiredTitle: string;
    accessRequiredBody: string;
    roleDeniedTitle: string;
    roleDeniedBody: string;
    redirectingToDashboard: string;
    doctorPendingNotice: string;
    continueWithGoogle: string;
    connectingGoogle: string;
    orContinueWithEmail: string;
    googleRegisterNote: string;
    googleUnavailableHint: string;
    oauthCompletingTitle: string;
    oauthCompletingBody: string;
    oauthRestoringSession: string;
    oauthCreatingProfile: string;
    oauthLoadingDashboard: string;
    oauthProfileFailedTitle: string;
    oauthErrorTitle: string;
    oauthBackToSignIn: string;
  };
  accountMenu: {
    label: string;
    viewProfile: string;
    editProfile: string;
    dashboard: string;
    doctorDashboard: string;
    adminDashboard: string;
    settings: string;
    easyMode: string;
    onboarding: string;
    help: string;
    contact: string;
    signOut: string;
  };
  dashboards: {
    patientTitle: string;
    greetingPrefix: string;
    profileCompletion: string;
    completeProfileCta: string;
    emptyDataNotice: string;
    quickServices: string;
    appointmentsTitle: string;
    appointmentsEmpty: string;
    medicinesTitle: string;
    medicinesEmpty: string;
    recordsTitle: string;
    recordsEmpty: string;
    notificationsTitle: string;
    notificationsEmpty: string;
    hospitalsShortcut: string;
    aiShortcut: string;
    maternalShortcut: string;
    doctorTitle: string;
    doctorVerificationLabel: string;
    doctorAvailabilityLabel: string;
    doctorAppointmentsEmpty: string;
    doctorPatientsShortcut: string;
    doctorConsultationsShortcut: string;
    statusPending: string;
    statusUnderReview: string;
    statusVerified: string;
    statusRejected: string;
    adminTitle: string;
    adminSubtitle: string;
    adminOverview: string;
    adminMetricsNote: string;
    adminUsers: string;
    adminDoctors: string;
    adminPendingDoctors: string;
    adminInquiries: string;
    adminNav: {
      overview: string;
      patients: string;
      doctors: string;
      doctorApplications: string;
      verificationHistory: string;
      users: string;
      hospitals: string;
      appointments: string;
      content: string;
      support: string;
      analytics: string;
      aiConfig: string;
      settings: string;
    };
    adminPhaseNote: string;
  };
  profile: {
    title: string;
    subtitle: string;
    avatarHeading: string;
    avatarHelp: string;
    uploadAvatar: string;
    uploading: string;
    avatarSaved: string;
    personalHeading: string;
    displayName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    address: string;
    province: string;
    district: string;
    municipality: string;
    selectProvince: string;
    emergencyName: string;
    emergencyPhone: string;
    preferredLanguage: string;
    saveProfile: string;
    savedToast: string;
    doctorSectionTitle: string;
    doctorFullName: string;
    specialization: string;
    qualifications: string;
    registrationNumber: string;
    hospitalAffiliation: string;
    consultationInfo: string;
    availabilityStatus: string;
    availAvailable: string;
    availBusy: string;
    availUnavailable: string;
    saveDoctorProfile: string;
    unsignedNotice: string;
    viewSettings: string;
  };
  settings: {
    title: string;
    subtitle: string;
    accountSection: string;
    appearanceSection: string;
    themeLabel: string;
    lightMode: string;
    darkMode: string;
    accentLabel: string;
    accentBlue: string;
    accentTeal: string;
    accentSlate: string;
    languageSection: string;
    easyModeSection: string;
    easyModeTitle: string;
    easyModeDesc: string;
    easyModeOn: string;
    easyModeOff: string;
    readAloudLabel: string;
    openEasyModePage: string;
    notificationsSection: string;
    notifEmail: string;
    notifAppointments: string;
    notifMedications: string;
    notifMaternal: string;
    notifAnnouncements: string;
    privacySection: string;
    privacyBody: string;
    securitySection: string;
    securityBody: string;
    onboardingRow: string;
    restartOnboarding: string;
    localPersistenceNote: string;
    supportLinks: string;
    savedToast: string;
  };
  easyMode: {
    bannerLabel: string;
    exitButton: string;
    pageTitle: string;
    pageSubtitle: string;
    enableLabel: string;
    disableLabel: string;
    readAloudButton: string;
    stopReadingButton: string;
    speechUnsupported: string;
    voiceInputTitle: string;
    voiceInputDesc: string;
    voiceStartButton: string;
    voiceStopButton: string;
    voiceResultLabel: string;
    voiceUnsupported: string;
    emergencyTitle: string;
    emergencyDesc: string;
    emergencyButton: string;
    supportTitle: string;
    supportDesc: string;
    supportButton: string;
    confirmExitTitle: string;
    confirmExitBody: string;
    confirmYes: string;
    confirmNo: string;
    actions: Array<{
      id: string;
      title: string;
      description: string;
      route: string;
    }>;
  };
  onboarding: {
    pageTitle: string;
    stepOf: string;
    skip: string;
    back: string;
    next: string;
    finish: string;
    completedTitle: string;
    completedBody: string;
    restartButton: string;
    enterDashboard: string;
    chooseLanguageLabel: string;
    profileNameLabel: string;
    profileProvinceLabel: string;
    profileHelp: string;
    readStepAloud: string;
    steps: OnboardingStepCopy[];
  };
}

export const PHASE2_EN: Phase2Copy = {
  supabaseNotice: {
    title: 'Supabase authentication not yet configured',
    body: 'This environment does not have Supabase credentials configured. All forms, validation, security rules, and database migrations are ready, and live sign-in or data sync will activate as soon as you connect your project.',
    missingLabel: 'Missing environment variables:',
    hint: 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment and run supabase/migrations/0001_phase2_auth_profiles_rbac.sql in your Supabase project.',
    migrationNote: 'No fake login or mock accounts are permitted while unconfigured.',
  },
  auth: {
    signInTitle: 'Sign in to SwasthyaSetu',
    signInSubtitle: 'Access your personal profile, settings, and role-appropriate dashboard.',
    registerTitle: 'Create your SwasthyaSetu account',
    registerSubtitle: 'Patients can register directly. Doctor accounts require credential verification before clinical privileges activate.',
    forgotTitle: 'Recover your password',
    forgotSubtitle: 'Enter your registered email address and we will send a password recovery link.',
    resetTitle: 'Set a new password',
    resetSubtitle: 'Choose a strong password with at least 8 characters including letters and numbers.',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    confirmPasswordLabel: 'Confirm password',
    displayNameLabel: 'Full name',
    displayNamePlaceholder: 'Enter your full name',
    roleLabel: 'Account type',
    rolePatient: 'Patient',
    rolePatientDesc: 'Access personal healthcare coordination, profile, and reminders.',
    roleDoctor: 'Doctor',
    roleDoctorDesc: 'Submit professional details. Verification by an administrator is required before verified privileges activate.',
    roleAdminNote: 'Administrator accounts cannot be self-assigned. Admin roles are granted exclusively through authorized server-side provisioning.',
    signInButton: 'Sign In',
    registerButton: 'Create Account',
    sendResetButton: 'Send Recovery Link',
    updatePasswordButton: 'Save New Password',
    forgotPasswordLink: 'Forgot password?',
    haveAccount: 'Already have an account? Sign in',
    needAccount: 'New to SwasthyaSetu? Create an account',
    signOutButton: 'Sign Out',
    verificationSentTitle: 'Verify your email address',
    verificationSentBody: 'Your account request has been created. Please check your inbox for the verification link before signing in.',
    resetSentTitle: 'Recovery email requested',
    resetSentBody: 'If an account matches that email address, a password reset link has been sent.',
    passwordUpdatedTitle: 'Password updated',
    passwordUpdatedBody: 'Your password has been updated securely. You can now continue to your dashboard.',
    sessionExpiredBanner: 'Your session has expired. Please sign in again to continue.',
    working: 'Please wait...',
    accessRequiredTitle: 'Sign in required',
    accessRequiredBody: 'This area is protected. Sign in with a verified SwasthyaSetu account once Supabase authentication is configured.',
    roleDeniedTitle: 'Access restricted',
    roleDeniedBody: 'Your account role does not have permission to view this dashboard section.',
    redirectingToDashboard: 'Redirecting to your dashboard...',
    doctorPendingNotice: 'Verification pending: An authorized administrator must verify your credentials before verified-doctor privileges become active.',
    continueWithGoogle: 'Continue with Google',
    connectingGoogle: 'Redirecting to Google...',
    orContinueWithEmail: 'or continue with email',
    googleRegisterNote: 'New Google accounts receive the default Patient role and never gain admin access automatically.',
    googleUnavailableHint: 'Connect Supabase and enable the Google provider to use Google sign-in.',
    oauthCompletingTitle: 'Completing Google sign-in',
    oauthCompletingBody: 'Please wait while we verify your session and load your account role.',
    oauthRestoringSession: 'Restoring your authenticated session...',
    oauthCreatingProfile: 'Creating your patient profile...',
    oauthLoadingDashboard: 'Loading your dashboard...',
    oauthProfileFailedTitle: 'Profile setup could not be completed',
    oauthErrorTitle: 'Google sign-in could not be completed',
    oauthBackToSignIn: 'Back to Sign In',
  },
  accountMenu: {
    label: 'Account menu',
    viewProfile: 'View Profile',
    editProfile: 'Edit Profile',
    dashboard: 'Dashboard',
    doctorDashboard: 'Doctor Dashboard',
    adminDashboard: 'Admin Dashboard',
    settings: 'Settings',
    easyMode: 'Easy Mode',
    onboarding: 'Guided Tour',
    help: 'Help',
    contact: 'Contact',
    signOut: 'Sign Out',
  },
  dashboards: {
    patientTitle: 'Patient Dashboard',
    greetingPrefix: 'Welcome,',
    profileCompletion: 'Profile completion',
    completeProfileCta: 'Complete profile',
    emptyDataNotice: 'No appointments, medicines, or medical records are fabricated. Real items will appear here in later phases when connected to your account.',
    quickServices: 'Quick-Access Services',
    appointmentsTitle: 'Appointment Summary',
    appointmentsEmpty: 'No upcoming appointments recorded yet. Appointment booking connects in a later phase.',
    medicinesTitle: 'Medicine Reminders',
    medicinesEmpty: 'No active medication reminders yet.',
    recordsTitle: 'Medical Records',
    recordsEmpty: 'No uploaded medical records yet.',
    notificationsTitle: 'Notifications',
    notificationsEmpty: 'No new notifications.',
    hospitalsShortcut: 'Nearby Hospitals',
    aiShortcut: 'AI Assistance',
    maternalShortcut: 'Pregnancy & Mother Care',
    doctorTitle: 'Doctor Dashboard',
    doctorVerificationLabel: 'Verification status',
    doctorAvailabilityLabel: 'Availability status',
    doctorAppointmentsEmpty: 'No scheduled patient appointments yet.',
    doctorPatientsShortcut: 'Patient Management (upcoming phase)',
    doctorConsultationsShortcut: 'Consultations (upcoming phase)',
    statusPending: 'Pending verification',
    statusUnderReview: 'Under review',
    statusVerified: 'Verified clinician',
    statusRejected: 'Verification declined',
    adminTitle: 'Admin Console',
    adminSubtitle: 'Protected administrative foundation layout.',
    adminOverview: 'Platform Overview',
    adminMetricsNote: 'Live totals are loaded directly from Supabase tables with administrator RLS access.',
    adminUsers: 'Registered Profiles',
    adminDoctors: 'Approved Doctors',
    adminPendingDoctors: 'Pending Applications',
    adminInquiries: 'Contact Inquiries',
    adminNav: {
      overview: 'Overview',
      patients: 'Patient Management',
      doctors: 'Doctor Management',
      doctorApplications: 'Doctor Applications',
      verificationHistory: 'Verification History',
      users: 'All Accounts & Roles',
      hospitals: 'Hospitals',
      appointments: 'Appointments',
      content: 'Content',
      support: 'Support',
      analytics: 'Analytics',
      aiConfig: 'AI Configuration',
      settings: 'Settings',
    },
    adminPhaseNote: 'All administrative actions are logged in the immutable verification and audit trail.',
  },
  profile: {
    title: 'Your Profile',
    subtitle: 'Manage your basic personal details, Nepal location context, emergency contact, and avatar.',
    avatarHeading: 'Profile Photo',
    avatarHelp: 'Accepted formats: JPEG, PNG, or WebP (maximum 2 MB). Stored securely in your private user folder.',
    uploadAvatar: 'Upload Photo',
    uploading: 'Uploading...',
    avatarSaved: 'Profile photo updated.',
    personalHeading: 'Personal Information',
    displayName: 'Display name',
    email: 'Email address',
    phone: 'Phone number',
    dateOfBirth: 'Date of birth',
    address: 'Street address / Tole',
    province: 'Province',
    district: 'District',
    municipality: 'Municipality / Rural Municipality',
    selectProvince: 'Select a province',
    emergencyName: 'Emergency contact name',
    emergencyPhone: 'Emergency contact phone',
    preferredLanguage: 'Preferred language',
    saveProfile: 'Save Profile',
    savedToast: 'Profile changes saved.',
    doctorSectionTitle: 'Doctor Professional Profile',
    doctorFullName: 'Full clinical name',
    specialization: 'Specialization',
    qualifications: 'Qualifications',
    registrationNumber: 'Professional registration number',
    hospitalAffiliation: 'Hospital or clinic affiliation',
    consultationInfo: 'Consultation hours & details',
    availabilityStatus: 'Availability status',
    availAvailable: 'Available',
    availBusy: 'Busy',
    availUnavailable: 'Unavailable',
    saveDoctorProfile: 'Save Doctor Profile',
    unsignedNotice: 'Sign in with a configured Supabase account to view and update personal profile records.',
    viewSettings: 'Open Settings',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Customize language, theme, accent color, Easy Mode accessibility, notifications, and privacy.',
    accountSection: 'Account & Profile',
    appearanceSection: 'Appearance',
    themeLabel: 'Theme',
    lightMode: 'Light',
    darkMode: 'Dark',
    accentLabel: 'Accent color',
    accentBlue: 'Healthcare Blue',
    accentTeal: 'Clinical Teal',
    accentSlate: 'Calm Slate',
    languageSection: 'Language',
    easyModeSection: 'Easy Mode (Low Digital Literacy Support)',
    easyModeTitle: 'Enable Easy Mode',
    easyModeDesc: 'Uses larger text, larger buttons, simpler labels, read-aloud controls, confirmation prompts, and always-visible emergency access.',
    easyModeOn: 'Easy Mode is On',
    easyModeOff: 'Easy Mode is Off',
    readAloudLabel: 'Show read-aloud controls by default',
    openEasyModePage: 'Open Easy Mode Home',
    notificationsSection: 'Notification Preferences',
    notifEmail: 'Email account updates',
    notifAppointments: 'Appointment reminders',
    notifMedications: 'Medication reminders',
    notifMaternal: 'Maternal care check-in notices',
    notifAnnouncements: 'Platform announcements',
    privacySection: 'Privacy',
    privacyBody: 'Your profile and preferences are protected by row-level ownership rules in Supabase once connected. Only you can view or update your personal details.',
    securitySection: 'Security',
    securityBody: 'Passwords are managed exclusively by Supabase Auth. Administrator and verified-doctor roles cannot be self-assigned.',
    onboardingRow: 'First-time guided introduction',
    restartOnboarding: 'Restart Guided Tour',
    localPersistenceNote: 'UI preferences (theme, accent color, language, Easy Mode, and notification choices) save immediately in your browser and sync to your Supabase account when signed in.',
    supportLinks: 'Support & Account',
    savedToast: 'Preferences saved.',
  },
  easyMode: {
    bannerLabel: 'Easy Mode is active — larger text, clear buttons, and quick emergency access.',
    exitButton: 'Turn off Easy Mode',
    pageTitle: 'Easy Mode Home',
    pageSubtitle: 'Simple, large buttons with clear words. Tap any option below to continue step by step.',
    enableLabel: 'Turn On Easy Mode',
    disableLabel: 'Turn Off Easy Mode',
    readAloudButton: 'Read Aloud',
    stopReadingButton: 'Stop Reading',
    speechUnsupported: 'Read-aloud is not supported on this browser.',
    voiceInputTitle: 'Voice Helper (Optional)',
    voiceInputDesc: 'Ask to speak a keyword only if you allow microphone access. Your browser asks for permission first.',
    voiceStartButton: 'Start Speaking',
    voiceStopButton: 'Stop Listening',
    voiceResultLabel: 'You said:',
    voiceUnsupported: 'Voice input is not supported in this browser.',
    emergencyTitle: 'Need Urgent Help?',
    emergencyDesc: 'If someone is in serious danger, call Nepal ambulance 102 right now.',
    emergencyButton: 'Call 102 — Emergency Help',
    supportTitle: 'Talk to a Person',
    supportDesc: 'Get simple step-by-step instructions or send a question.',
    supportButton: 'Open Help & Support',
    confirmExitTitle: 'Turn off Easy Mode?',
    confirmExitBody: 'Text and buttons will return to standard size. You can turn Easy Mode back on anytime in Settings.',
    confirmYes: 'Yes, turn off Easy Mode',
    confirmNo: 'Keep Easy Mode on',
    actions: [
      { id: 'em', title: '1. Emergency Numbers', description: 'Call 102 Ambulance, 100 Police, or 101 Fire.', route: '/emergency' },
      { id: 'hosp', title: '2. Hospitals', description: 'See information about hospital discovery.', route: '/hospitals' },
      { id: 'doc', title: '3. Doctors', description: 'See information about finding doctors.', route: '/doctors' },
      { id: 'tour', title: '4. Guided Introduction', description: 'Step-by-step guide to SwasthyaSetu.', route: '/onboarding' },
      { id: 'help', title: '5. Help & Contact', description: 'Read simple answers or send a message.', route: '/help' },
      { id: 'set', title: '6. Language & Text Size', description: 'Change Nepali/English or light/dark theme.', route: '/settings' },
    ],
  },
  onboarding: {
    pageTitle: 'Guided Introduction',
    stepOf: 'Step',
    skip: 'Skip for now',
    back: 'Back',
    next: 'Next step',
    finish: 'Finish & Continue',
    completedTitle: 'Introduction complete',
    completedBody: 'Your progress is saved. You can restart this guided tour anytime from Help or Settings.',
    restartButton: 'Restart Tour',
    enterDashboard: 'Go to Dashboard',
    chooseLanguageLabel: 'Choose your preferred language',
    profileNameLabel: 'Your preferred name (optional)',
    profileProvinceLabel: 'Province in Nepal (optional)',
    profileHelp: 'You can skip this and update it anytime inside your profile.',
    readStepAloud: 'Read this step aloud',
    steps: [
      { step: 1, title: 'Welcome to SwasthyaSetu', body: 'This short guide introduces SwasthyaSetu in plain language. You can go back, read aloud, or skip anytime.', tip: 'Takes about 1 minute.' },
      { step: 2, title: 'Choose Your Language', body: 'Select English or Nepali (नेपाली). You can change your language anytime from the header, footer, or Settings.', tip: 'Saved automatically.' },
      { step: 3, title: 'Your Healthcare Companion', body: 'SwasthyaSetu is designed to connect patients, doctors, and hospitals across Nepal with clear, honest tools.', tip: 'Works on phones and computers.' },
      { step: 4, title: 'Nearby Hospitals', body: 'Upcoming phases will let you find participating hospitals and clinics by province, district, and specialty.', tip: 'No fake listings are shown before launch.' },
      { step: 5, title: 'Emergency Access (Always Available)', body: 'In an urgent medical emergency in Nepal, dial 102 (Ambulance), 100 (Police), or 101 (Fire). The Emergency button stays easy to find.', tip: 'SwasthyaSetu does not dispatch ambulances.' },
      { step: 6, title: 'Appointments', body: 'After Phase 2 connects live backend accounts, you will be able to schedule and manage clinic visits cleanly.', tip: 'Confirmation notices included.' },
      { step: 7, title: 'Prescriptions & Reminders', body: 'Store prescriptions clearly and receive gentle daily reminders for scheduled medicines in future phases.', tip: 'Designed for families and caregivers.' },
      { step: 8, title: 'Pregnancy & Mother Care', body: 'Expectant mothers and families will receive antenatal checklists, nutrition reading, and clear warning-sign guidance.', tip: 'Built with bilingual readability.' },
      { step: 9, title: 'AI Health Information', body: 'A safety-reviewed educational assistant is planned later to explain general health topics—never to replace a licensed doctor.', tip: 'Educational information only.' },
      { step: 10, title: 'Basic Profile Details', body: 'When signed in, add your name, province, and emergency contact so care coordination stays clear.', tip: 'Minimal information only.' },
      { step: 11, title: 'You Are Ready', body: 'You can now open your Dashboard, explore Easy Mode, or return to the SwasthyaSetu homepage.', tip: 'Restart anytime from Help.' },
    ],
  },
};

export const PHASE2_NE: Phase2Copy = {
  supabaseNotice: {
    title: 'Supabase प्रमाणीकरण अझै सेटअप गरिएको छैन',
    body: 'यो वातावरणमा Supabase विवरण उपलब्ध छैन। सबै फारम, प्रमाणीकरण, सुरक्षा नियम र डाटाबेस माइग्रेसन तयार छन्, र तपाईंको प्रोजेक्ट जोडेपछि प्रत्यक्ष लगइन सुरु हुनेछ।',
    missingLabel: 'बाँकी वातावरण चरहरू (env vars):',
    hint: 'आफ्नो वातावरणमा VITE_SUPABASE_URL र VITE_SUPABASE_ANON_KEY थप्नुहोस् र supabase/migrations/0001_phase2_auth_profiles_rbac.sql चलाउनुहोस्।',
    migrationNote: 'सेटअप नभएसम्म कुनै नक्कली लगइन वा काल्पनिक खाता स्वीकार गरिँदैन।',
  },
  auth: {
    signInTitle: 'स्वास्थ्य सेतु मा साइन इन गर्नुहोस्',
    signInSubtitle: 'आफ्नो प्रोफाइल, सेटिङ र भूमिकाअनुसारको ड्यासबोर्ड प्रयोग गर्नुहोस्।',
    registerTitle: 'स्वास्थ्य सेतु खाता बनाउनुहोस्',
    registerSubtitle: 'बिरामीहरूले सिधै दर्ता गर्न सक्छन्। डाक्टर खातामा विशेष सुविधाका लागि प्रमाणपत्र प्रमाणीकरण आवश्यक पर्छ।',
    forgotTitle: 'पासवर्ड पुनःप्राप्त गर्नुहोस्',
    forgotSubtitle: 'आफ्नो दर्ता गरिएको इमेल ठेगाना लेख्नुहोस्, हामी पासवर्ड रिसेट लिङ्क पठाउनेछौं।',
    resetTitle: 'नयाँ पासवर्ड राख्नुहोस्',
    resetSubtitle: 'अक्षर र अङ्कसहित कम्तीमा ८ अक्षरको सुरक्षित पासवर्ड छान्नुहोस्।',
    emailLabel: 'इमेल ठेगाना',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'पासवर्ड',
    passwordPlaceholder: 'आफ्नो पासवर्ड लेख्नुहोस्',
    confirmPasswordLabel: 'पासवर्ड पुनः लेख्नुहोस्',
    displayNameLabel: 'पूरा नाम',
    displayNamePlaceholder: 'आफ्नो पूरा नाम लेख्नुहोस्',
    roleLabel: 'खाताको प्रकार',
    rolePatient: 'बिरामी',
    rolePatientDesc: 'व्यक्तिगत स्वास्थ्य समन्वय, प्रोफाइल र रिमाइन्डरमा पहुँच।',
    roleDoctor: 'डाक्टर',
    roleDoctorDesc: 'व्यावसायिक विवरण पठाउनुहोस्। प्रशासकको प्रमाणीकरणपछि मात्र विशेष अधिकार सक्रिय हुन्छ।',
    roleAdminNote: 'प्रशासक (Admin) खाता आफैं दर्ता गर्न सकिँदैन। प्रशासक भूमिका केवल अधिकृत सर्भर प्रक्रियाबाट मात्र दिइन्छ।',
    signInButton: 'साइन इन गर्नुहोस्',
    registerButton: 'खाता बनाउनुहोस्',
    sendResetButton: 'रिसेट लिङ्क पठाउनुहोस्',
    updatePasswordButton: 'नयाँ पासवर्ड सुरक्षित गर्नुहोस्',
    forgotPasswordLink: 'पासवर्ड बिर्सनुभयो?',
    haveAccount: 'पहिले नै खाता छ? साइन इन गर्नुहोस्',
    needAccount: 'नयाँ प्रयोगकर्ता हुनुहुन्छ? खाता बनाउनुहोस्',
    signOutButton: 'साइन आउट',
    verificationSentTitle: 'इमेल प्रमाणित गर्नुहोस्',
    verificationSentBody: 'तपाईंको खाता अनुरोध बन्यो। साइन इन गर्नुअघि इमेलमा आएको लिङ्क थिचेर प्रमाणित गर्नुहोस्।',
    resetSentTitle: 'रिसेट इमेल अनुरोध भयो',
    resetSentBody: 'यदि यो इमेलसँग मिल्ने खाता छ भने पासवर्ड रिसेट लिङ्क पठाइएको छ।',
    passwordUpdatedTitle: 'पासवर्ड अद्यावधिक भयो',
    passwordUpdatedBody: 'तपाईंको पासवर्ड सुरक्षित रूपमा बदलियो। अब ड्यासबोर्डमा जान सक्नुहुन्छ।',
    sessionExpiredBanner: 'तपाईंको सत्र समाप्त भयो। कृपया पुनः साइन इन गर्नुहोस्।',
    working: 'कृपया पर्खनुहोस्...',
    accessRequiredTitle: 'साइन इन आवश्यक छ',
    accessRequiredBody: 'यो खण्ड सुरक्षित छ। Supabase सेटअप भएपछि आफ्नो स्वास्थ्य सेतु खाताबाट साइन इन गर्नुहोस्।',
    roleDeniedTitle: 'पहुँच निषेधित',
    roleDeniedBody: 'तपाईंको खाता भूमिकालाई यो ड्यासबोर्ड हेर्ने अनुमति छैन।',
    redirectingToDashboard: 'तपाईंको ड्यासबोर्डमा जाँदैछ...',
    doctorPendingNotice: 'प्रमाणीकरण बाँकी: अधिकृत प्रशासकले तपाईंको प्रमाणपत्र प्रमाणित नगरेसम्म प्रमाणित डाक्टर सुविधा सक्रिय हुँदैन।',
    continueWithGoogle: 'Google मार्फत जारी राख्नुहोस्',
    connectingGoogle: 'Google मा जाँदैछ...',
    orContinueWithEmail: 'वा इमेलबाट जारी राख्नुहोस्',
    googleRegisterNote: 'नयाँ Google खाताले पूर्वनिर्धारित बिरामी (Patient) भूमिका पाउँछन् र स्वतः एडमिन पहुँच प्राप्त गर्दैनन्।',
    googleUnavailableHint: 'Google साइन-इन प्रयोग गर्न Supabase जोडेर Google प्रदायक सक्षम गर्नुहोस्।',
    oauthCompletingTitle: 'Google साइन-इन पूरा हुँदैछ',
    oauthCompletingBody: 'तपाईंको सत्र प्रमाणित गरी खाता भूमिका लोड हुँदैछ, कृपया पर्खनुहोस्।',
    oauthRestoringSession: 'तपाईंको प्रमाणित सत्र पुनर्स्थापना हुँदैछ...',
    oauthCreatingProfile: 'तपाईंको बिरामी प्रोफाइल तयार हुँदैछ...',
    oauthLoadingDashboard: 'तपाईंको ड्यासबोर्ड लोड हुँदैछ...',
    oauthProfileFailedTitle: 'प्रोफाइल सेटअप पूरा हुन सकेन',
    oauthErrorTitle: 'Google साइन-इन पूरा हुन सकेन',
    oauthBackToSignIn: 'साइन इनमा फर्कनुहोस्',
  },
  accountMenu: {
    label: 'खाता मेनु',
    viewProfile: 'प्रोफाइल हेर्नुहोस्',
    editProfile: 'प्रोफाइल सच्याउनुहोस्',
    dashboard: 'ड्यासबोर्ड',
    doctorDashboard: 'डाक्टर ड्यासबोर्ड',
    adminDashboard: 'एडमिन ड्यासबोर्ड',
    settings: 'सेटिङ',
    easyMode: 'सजिलो मोड',
    onboarding: 'सुरुआती परिचय',
    help: 'सहायता',
    contact: 'सम्पर्क',
    signOut: 'साइन आउट',
  },
  dashboards: {
    patientTitle: 'बिरामी ड्यासबोर्ड',
    greetingPrefix: 'स्वागत छ,',
    profileCompletion: 'प्रोफाइल पूर्णता',
    completeProfileCta: 'प्रोफाइल पूरा गर्नुहोस्',
    emptyDataNotice: 'यहाँ कुनै काल्पनिक अपोइन्टमेन्ट, औषधि वा रिपोर्ट राखिएको छैन। आगामी चरणमा तपाईंको वास्तविक डाटा देखिनेछ।',
    quickServices: 'द्रुत सेवा पहुँच',
    appointmentsTitle: 'अपोइन्टमेन्ट सारांश',
    appointmentsEmpty: 'अहिले कुनै अपोइन्टमेन्ट छैन। बुकिङ सुविधा आगामी चरणमा जोडिनेछ।',
    medicinesTitle: 'औषधि रिमाइन्डर',
    medicinesEmpty: 'अहिले कुनै सक्रिय औषधि रिमाइन्डर छैन।',
    recordsTitle: 'मेडिकल रेकर्ड',
    recordsEmpty: 'अहिले कुनै अपलोड गरिएको रिपोर्ट छैन।',
    notificationsTitle: 'सूचनाहरू',
    notificationsEmpty: 'कुनै नयाँ सूचना छैन।',
    hospitalsShortcut: 'नजिकका अस्पतालहरू',
    aiShortcut: 'एआई सहायता',
    maternalShortcut: 'गर्भावस्था र आमा सेवा',
    doctorTitle: 'डाक्टर ड्यासबोर्ड',
    doctorVerificationLabel: 'प्रमाणीकरण स्थिति',
    doctorAvailabilityLabel: 'उपलब्धता स्थिति',
    doctorAppointmentsEmpty: 'अहिले कुनै तय गरिएको बिरामी अपोइन्टमेन्ट छैन।',
    doctorPatientsShortcut: 'बिरामी व्यवस्थापन (आगामी चरण)',
    doctorConsultationsShortcut: 'परामर्शहरू (आगामी चरण)',
    statusPending: 'प्रमाणीकरण बाँकी',
    statusUnderReview: 'समीक्षामा',
    statusVerified: 'प्रमाणित चिकित्सक',
    statusRejected: 'अस्वीकृत',
    adminTitle: 'प्रशासक कन्सोल',
    adminSubtitle: 'सुरक्षित प्रशासनिक आधार लेआउट।',
    adminOverview: 'प्लेटफर्म सारांश',
    adminMetricsNote: 'वास्तविक सङ्ख्याहरू प्रशासक अनुमतिसहित Supabase बाट लोड हुन्छन्।',
    adminUsers: 'दर्ता प्रोफाइलहरू',
    adminDoctors: 'स्वीकृत डाक्टरहरू',
    adminPendingDoctors: 'विचाराधीन आवेदनहरू',
    adminInquiries: 'सम्पर्क सन्देशहरू',
    adminNav: {
      overview: 'सारांश',
      patients: 'बिरामी व्यवस्थापन',
      doctors: 'डाक्टर व्यवस्थापन',
      doctorApplications: 'डाक्टर आवेदनहरू',
      verificationHistory: 'प्रमाणीकरण इतिहास',
      users: 'सबै खाता र भूमिका',
      hospitals: 'अस्पतालहरू',
      appointments: 'अपोइन्टमेन्ट',
      content: 'सामग्री',
      support: 'सहयोग',
      analytics: 'विश्लेषण',
      aiConfig: 'एआई सेटिङ',
      settings: 'सेटिङ',
    },
    adminPhaseNote: 'सबै प्रशासनिक कार्यहरू अपरिवर्तनीय प्रमाणीकरण र अडिट इतिहासमा सुरक्षित हुन्छन्।',
  },
  profile: {
    title: 'तपाईंको प्रोफाइल',
    subtitle: 'आफ्नो सामान्य व्यक्तिगत विवरण, नेपालको ठेगाना, आकस्मिक सम्पर्क र फोटो व्यवस्थापन गर्नुहोस्।',
    avatarHeading: 'प्रोफाइल फोटो',
    avatarHelp: 'स्वीकृत फर्म्याट: JPEG, PNG वा WebP (अधिकतम २ MB)। तपाईंको सुरक्षित फोल्डरमा राखिन्छ।',
    uploadAvatar: 'फोटो अपलोड गर्नुहोस्',
    uploading: 'अपलोड हुँदैछ...',
    avatarSaved: 'प्रोफाइल फोटो अद्यावधिक भयो।',
    personalHeading: 'व्यक्तिगत जानकारी',
    displayName: 'प्रदर्शन नाम',
    email: 'इमेल ठेगाना',
    phone: 'फोन नम्बर',
    dateOfBirth: 'जन्म मिति',
    address: 'ठेगाना / टोल',
    province: 'प्रदेश',
    district: 'जिल्ला',
    municipality: 'नगरपालिका / गाउँपालिका',
    selectProvince: 'प्रदेश छान्नुहोस्',
    emergencyName: 'आकस्मिक सम्पर्क नाम',
    emergencyPhone: 'आकस्मिक सम्पर्क फोन',
    preferredLanguage: 'मनपर्ने भाषा',
    saveProfile: 'प्रोफाइल सुरक्षित गर्नुहोस्',
    savedToast: 'प्रोफाइल विवरण सुरक्षित भयो।',
    doctorSectionTitle: 'डाक्टर व्यावसायिक प्रोफाइल',
    doctorFullName: 'पूरा चिकित्सकीय नाम',
    specialization: 'विशेषज्ञता',
    qualifications: 'शैक्षिक योग्यता',
    registrationNumber: 'व्यावसायिक दर्ता नम्बर',
    hospitalAffiliation: 'अस्पताल वा क्लिनिक',
    consultationInfo: 'परामर्श समय र विवरण',
    availabilityStatus: 'उपलब्धता स्थिति',
    availAvailable: 'उपलब्ध',
    availBusy: 'व्यस्त',
    availUnavailable: 'अनुपलब्ध',
    saveDoctorProfile: 'डाक्टर प्रोफाइल सुरक्षित गर्नुहोस्',
    unsignedNotice: 'व्यक्तिगत प्रोफाइल हेर्न र सच्याउन Supabase खाताबाट साइन इन गर्नुहोस्।',
    viewSettings: 'सेटिङ खोल्नुहोस्',
  },
  settings: {
    title: 'सेटिङ',
    subtitle: 'भाषा, थिम, रङ, सजिलो मोड, सूचना र गोपनीयता छनोट गर्नुहोस्।',
    accountSection: 'खाता र प्रोफाइल',
    appearanceSection: 'देखावट',
    themeLabel: 'थिम',
    lightMode: 'उज्यालो',
    darkMode: 'अँध्यारो',
    accentLabel: 'मुख्य रङ',
    accentBlue: 'स्वास्थ्य निलो',
    accentTeal: 'क्लिनिकल हरित-निलो',
    accentSlate: 'शान्त स्लेट',
    languageSection: 'भाषा',
    easyModeSection: 'सजिलो मोड (सरल प्रयोग सहयोग)',
    easyModeTitle: 'सजिलो मोड सुरु गर्नुहोस्',
    easyModeDesc: 'ठूला अक्षर, ठूला बटन, सरल शब्द, पढेर सुनाउने सुविधा र सधैं देखिने आकस्मिक पहुँच।',
    easyModeOn: 'सजिलो मोड सक्रिय छ',
    easyModeOff: 'सजिलो मोड बन्द छ',
    readAloudLabel: 'पढेर सुनाउने बटन देखाउनुहोस्',
    openEasyModePage: 'सजिलो मोड गृह खोल्नुहोस्',
    notificationsSection: 'सूचना छनोट',
    notifEmail: 'इमेल खाता अपडेट',
    notifAppointments: 'अपोइन्टमेन्ट रिमाइन्डर',
    notifMedications: 'औषधि रिमाइन्डर',
    notifMaternal: 'मातृ सेवा सूचनाहरू',
    notifAnnouncements: 'प्लेटफर्म सूचनाहरू',
    privacySection: 'गोपनीयता',
    privacyBody: 'Supabase जोडिएपछि तपाईंको व्यक्तिगत विवरण केवल तपाईंले मात्र हेर्न र सच्याउन सक्नुहुन्छ।',
    securitySection: 'सुरक्षा',
    securityBody: 'पासवर्ड Supabase Auth द्वारा सुरक्षित रूपमा राखिन्छ। प्रशासक र प्रमाणित डाक्टर भूमिका आफैं लिन सकिँदैन।',
    onboardingRow: 'सुरुआती मार्गनिर्देशन',
    restartOnboarding: 'सुरुआती परिचय पुनः चलाउनुहोस्',
    localPersistenceNote: 'यी सेटिङहरू ब्राउजरमा तुरुन्त सुरक्षित हुन्छन् र साइन इन हुँदा तपाईंको Supabase खातामा सिङ्क हुन्छन्।',
    supportLinks: 'सहयोग र खाता',
    savedToast: 'सेटिङ सुरक्षित भयो।',
  },
  easyMode: {
    bannerLabel: 'सजिलो मोड सक्रिय छ — ठूला अक्षर, सरल बटन र तुरुन्त आकस्मिक पहुँच।',
    exitButton: 'सजिलो मोड बन्द गर्नुहोस्',
    pageTitle: 'सजिलो मोड गृह',
    pageSubtitle: 'सरल र ठूला बटनहरू। चरणबद्ध अगाडि बढ्न तलको कुनै विकल्प थिच्नुहोस्।',
    enableLabel: 'सजिलो मोड सुरु गर्नुहोस्',
    disableLabel: 'सजिलो मोड बन्द गर्नुहोस्',
    readAloudButton: 'पढेर सुनाउनुहोस्',
    stopReadingButton: 'पढ्न रोक्नुहोस्',
    speechUnsupported: 'यो ब्राउजरमा पढेर सुनाउने सुविधा उपलब्ध छैन।',
    voiceInputTitle: 'आवाज सहयोग (ऐच्छिक)',
    voiceInputDesc: 'माइक्रोफोन अनुमति दिएमा मात्र आवाज प्रयोग गर्न सकिन्छ। ब्राउजरले पहिले अनुमति सोध्छ।',
    voiceStartButton: 'बोल्न सुरु गर्नुहोस्',
    voiceStopButton: 'सुन्न रोक्नुहोस्',
    voiceResultLabel: 'तपाईंले भन्नुभएको:',
    voiceUnsupported: 'यो ब्राउजरमा आवाज इनपुट उपलब्ध छैन।',
    emergencyTitle: 'तत्काल सहयोग चाहिन्छ?',
    emergencyDesc: 'गम्भीर खतरामा तुरुन्त नेपालको एम्बुलेन्स १०२ मा फोन गर्नुहोस्।',
    emergencyButton: '१०२ मा फोन — आकस्मिक',
    supportTitle: 'मानव सहयोग लिनुहोस्',
    supportDesc: 'सरल निर्देशन पढ्नुहोस् वा सन्देश पठाउनुहोस्।',
    supportButton: 'सहायता र सम्पर्क खोल्नुहोस्',
    confirmExitTitle: 'सजिलो मोड बन्द गर्ने?',
    confirmExitBody: 'अक्षर र बटनहरू सामान्य आकारमा फर्कनेछन्। तपाईंले सेटिङबाट फेरि सुरु गर्न सक्नुहुन्छ।',
    confirmYes: 'हो, बन्द गर्नुहोस्',
    confirmNo: 'सजिलो मोड राखिरहनुहोस्',
    actions: [
      { id: 'em', title: '१. आकस्मिक नम्बरहरू', description: '१०२ एम्बुलेन्स, १०० प्रहरी वा १०१ दमकल।', route: '/emergency' },
      { id: 'hosp', title: '२. अस्पतालहरू', description: 'अस्पताल खोजबारे जानकारी हेर्नुहोस्।', route: '/hospitals' },
      { id: 'doc', title: '३. डाक्टरहरू', description: 'डाक्टर खोजबारे जानकारी हेर्नुहोस्।', route: '/doctors' },
      { id: 'tour', title: '४. सुरुआती परिचय', description: 'स्वास्थ्य सेतु बुझ्ने सरल चरणहरू।', route: '/onboarding' },
      { id: 'help', title: '५. सहायता र सम्पर्क', description: 'सरल उत्तर पढ्नुहोस् वा सन्देश लेख्नुहोस्।', route: '/help' },
      { id: 'set', title: '६. भाषा र अक्षरको आकार', description: 'नेपाली/अङ्ग्रेजी वा उज्यालो/अँध्यारो थिम।', route: '/settings' },
    ],
  },
  onboarding: {
    pageTitle: 'सुरुआती परिचय',
    stepOf: 'चरण',
    skip: 'अहिले छोड्नुहोस्',
    back: 'पछाडि',
    next: 'अर्को चरण',
    finish: 'समाप्त गर्नुहोस्',
    completedTitle: 'परिचय पूरा भयो',
    completedBody: 'तपाईंको प्रगति सुरक्षित भयो। सहायता वा सेटिङबाट जुनसुकै बेला फेरि हेर्न सक्नुहुन्छ।',
    restartButton: 'फेरि सुरु गर्नुहोस्',
    enterDashboard: 'ड्यासबोर्डमा जानुहोस्',
    chooseLanguageLabel: 'आफ्नो मनपर्ने भाषा छान्नुहोस्',
    profileNameLabel: 'तपाईंको नाम (ऐच्छिक)',
    profileProvinceLabel: 'नेपालको प्रदेश (ऐच्छिक)',
    profileHelp: 'यो पछि प्रोफाइलमा गएर पनि राख्न वा बदल्न सक्नुहुन्छ।',
    readStepAloud: 'यो चरण पढेर सुनाउनुहोस्',
    steps: [
      { step: 1, title: 'स्वास्थ्य सेतु मा स्वागत छ', body: 'यो छोटो परिचयले स्वास्थ्य सेतु सरल भाषामा बुझाउँछ। तपाईंले जुनसुकै बेला पछाडि जान वा छोड्न सक्नुहुन्छ।', tip: 'करिब १ मिनेट लाग्छ।' },
      { step: 2, title: 'भाषा छान्नुहोस्', body: 'अङ्ग्रेजी वा नेपाली छान्नुहोस्। सेटिङ वा शीर्ष मेनुबाट जुनसुकै बेला भाषा बदल्न सकिन्छ।', tip: 'स्वतः सुरक्षित हुन्छ।' },
      { step: 3, title: 'तपाईंको स्वास्थ्य सहयोगी', body: 'स्वास्थ्य सेतु ले नेपालका बिरामी, डाक्टर र अस्पताललाई स्पष्ट उपकरणमार्फत जोड्ने लक्ष्य राखेको छ।', tip: 'मोबाइल र कम्प्युटर दुवैमा चल्छ।' },
      { step: 4, title: 'नजिकका अस्पतालहरू', body: 'आगामी चरणमा प्रदेश, जिल्ला र विशेषज्ञताअनुसार सहभागी अस्पताल खोज्न सकिनेछ।', tip: 'अप्रमाणित सूची देखाइँदैन।' },
      { step: 5, title: 'आकस्मिक पहुँच (सधैं उपलब्ध)', body: 'नेपालमा गम्भीर स्वास्थ्य आकस्मिक अवस्थामा १०२ (एम्बुलेन्स), १०० (प्रहरी) वा १०१ (दमकल) मा फोन गर्नुहोस्।', tip: 'स्वास्थ्य सेतु ले एम्बुलेन्स पठाउँदैन।' },
      { step: 6, title: 'अपोइन्टमेन्ट', body: 'चरण २ पछि प्रत्यक्ष खाता जडान भएर क्लिनिक भेट सजिलै बुक गर्न सकिनेछ।', tip: 'पुष्टि सूचना सहित।' },
      { step: 7, title: 'प्रेस्क्रिप्सन र रिमाइन्डर', body: 'भविष्यमा प्रेस्क्रिप्सन सुरक्षित राख्न र दैनिक औषधिको समय सम्झाउने सुविधा आउनेछ।', tip: 'परिवार र हेरचाहकर्ताका लागि उपयोगी।' },
      { step: 8, title: 'गर्भावस्था र आमा सेवा', body: 'गर्भवती महिला र परिवारका लागि जाँच तालिका, पोषण पठन र सावधानीका संकेतहरू आउनेछन्।', tip: 'द्विभाषी सहज पठन।' },
      { step: 9, title: 'एआई स्वास्थ्य जानकारी', body: 'सामान्य स्वास्थ्य विषय सरल भाषामा बुझाउन शैक्षिक सहायकको योजना छ — डाक्टरको विकल्प कहिल्यै होइन।', tip: 'शैक्षिक जानकारी मात्र।' },
      { step: 10, title: 'सामान्य प्रोफाइल विवरण', body: 'साइन इन भएपछि आफ्नो नाम, प्रदेश र आकस्मिक सम्पर्क थप्न सक्नुहुन्छ।', tip: 'थोरै आवश्यक विवरण मात्र।' },
      { step: 11, title: 'तपाईं तयार हुनुहुन्छ', body: 'अब ड्यासबोर्ड, सजिलो मोड वा स्वास्थ्य सेतु गृहपृष्ठमा जान सक्नुहुन्छ।', tip: 'सहायताबाट फेरि सुरु गर्न मिल्छ।' },
    ],
  },
};

export function getPhase2Copy(language: LanguageCode): Phase2Copy {
  return language === 'ne' ? PHASE2_NE : PHASE2_EN;
}
