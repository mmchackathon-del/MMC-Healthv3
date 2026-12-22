import type { TranslationDictionary } from './types';

export const en: TranslationDictionary = {
  meta: {
    siteName: 'SwasthyaSetu',
    tagline: 'Connecting You to Better Healthcare',
  },
  common: {
    skipToContent: 'Skip to main content',
    languageLabel: 'Language',
    english: 'English',
    nepali: 'नेपाली',
    switchToLight: 'Switch to light theme',
    switchToDark: 'Switch to dark theme',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    backHome: 'Back to Home',
    learnMore: 'Learn more',
    viewAll: 'View all',
    comingSoonLabel: 'Planned for upcoming phase',
    phase1NoteLabel: 'Phase 1 foundation',
    dismiss: 'Dismiss notification',
    loading: 'Loading...',
    errorTitle: 'Something went wrong',
    retry: 'Try again',
    clear: 'Clear',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    callNow: 'Dial number',
  },
  nav: {
    home: 'Home',
    about: 'About',
    hospitals: 'Hospitals',
    doctors: 'Doctors',
    services: 'Services',
    howItWorks: 'How It Works',
    faq: 'FAQ',
    help: 'Help',
    contact: 'Contact',
    emergency: 'Emergency',
    signIn: 'Sign In',
    register: 'Register',
    appFoundation: 'App Structure',
    explore: 'Explore',
    primaryNavigation: 'Primary navigation',
    mobileNavigation: 'Mobile navigation',
  },
  hero: {
    eyebrow: 'SwasthyaSetu Nepal · Complete Healthcare Platform',
    heading: 'Clearer access to healthcare across Nepal, in one welcoming place.',
    description:
      'SwasthyaSetu connects patients, verified doctors, hospitals, and families with trustworthy health coordination, maternal care, medical records, realtime consultations, and bilingual guidance in English and Nepali.',
    primaryCta: 'Find Hospitals',
    secondaryCta: 'Find Doctors',
    tertiaryCta: 'Book Appointment',
    emergencyCta: 'Emergency Access',
    aiCta: 'AI Assistance',
    imageAlt:
      'A calm, sunlit modern healthcare clinic lobby in Kathmandu with natural wood seating, teal accents, and Himalayan mountains visible through tall windows.',
    imageCaption: 'Designed for patients, doctors, and clinics across Nepal.',
  },
  servicesSection: {
    heading: 'Healthcare Services',
    description:
      'Explore the nine core capabilities inside SwasthyaSetu. Every service clearly reflects real database or provider configuration status—never simulated output.',
    viewAllLink: 'Explore all services',
    items: [
      {
        id: 'hospital-discovery',
        number: '01',
        title: 'Hospital Discovery',
        description:
          'Search verified hospitals, clinics, and diagnostic centers by province, district, specialty, and facility services.',
        route: '/hospitals',
        availabilityLabel: 'Directory & Map',
        phaseNote: 'NHFR-referenced search and proximity sorting',
      },
      {
        id: 'doctor-consultations',
        number: '02',
        title: 'Doctor Consultations',
        description:
          'Browse qualified physicians with clear credentials, clinic hours, spoken languages, and in-person or remote options.',
        route: '/doctors',
        availabilityLabel: 'Verified Directory',
        phaseNote: 'Only admin-verified doctors appear publicly',
      },
      {
        id: 'appointment-booking',
        number: '03',
        title: 'Appointment Booking',
        description:
          'Schedule visits with participating hospitals and doctors, receive visit confirmations, and manage rescheduling cleanly.',
        route: '/appointments',
        availabilityLabel: 'Nepal Time Slots',
        phaseNote: 'Double-booking protected booking workflow',
      },
      {
        id: 'prescription-management',
        number: '04',
        title: 'Prescription Management',
        description:
          'Keep digital copies of clinician-issued prescriptions organized with dosage guidance and refill context.',
        route: '/medicines',
        availabilityLabel: 'Doctor-Issued',
        phaseNote: 'Immutable clinical orders linked to records',
      },
      {
        id: 'medication-reminders',
        number: '05',
        title: 'Medication Reminders',
        description:
          'Set gentle, time-zone aware schedules for daily medicines and follow-up doses with caregiver awareness.',
        route: '/medicines',
        availabilityLabel: 'Daily Schedules',
        phaseNote: 'Quiet hours and privacy-redacted notifications',
      },
      {
        id: 'maternal-care',
        number: '06',
        title: 'Pregnancy & Maternal Care',
        description:
          'Support expectant mothers and families with antenatal checkup timelines, nutrition checklists, and warning-sign literacy.',
        route: '/maternal-care',
        availabilityLabel: 'Maternal Portal',
        phaseNote: 'Optional profile, newborn checkups & caregiver permissions',
      },
      {
        id: 'medical-records',
        number: '07',
        title: 'Medical Records',
        description:
          'Store lab reports, immunization histories, and consultation summaries securely with patient-controlled sharing.',
        route: '/records',
        availabilityLabel: 'Private Vault',
        phaseNote: 'Private encrypted storage with short-lived URLs',
      },
      {
        id: 'human-consultations',
        number: '08',
        title: 'Messaging & Calls',
        description:
          'Direct chat, voice notes, document sharing, and WebRTC audio/video consultations with authorized clinicians.',
        route: '/messages',
        availabilityLabel: 'Chat & Calls',
        phaseNote: 'Authorized patient-doctor conversations',
      },
      {
        id: 'ai-health-info',
        number: '09',
        title: 'AI Health Information',
        description:
          'Plain-language educational guidance designed to complement—never replace—qualified medical evaluation.',
        route: '/ai-assistant',
        availabilityLabel: 'Safety-Gated AI',
        phaseNote: 'Requires disclaimer acceptance and admin AI setup',
      },
    ],
  },
  quickAccess: {
    heading: 'Quick Access',
    description:
      'Jump directly to essential SwasthyaSetu services. Account-backed or provider-configured modules show clear real status rather than simulated data.',
    items: [
      {
        id: 'qa-hospitals',
        title: 'Nearby Hospitals',
        description: 'Hospital directory and location discovery.',
        route: '/hospitals',
        statusLabel: 'Live',
        tone: 'default',
      },
      {
        id: 'qa-ambulance',
        title: 'Emergency Ambulance',
        description: 'Nepal emergency numbers including 102.',
        route: '/emergency',
        statusLabel: 'Available now',
        tone: 'emergency',
      },
      {
        id: 'qa-doctors',
        title: 'Find Doctors',
        description: 'Verified practitioner profiles and specialties.',
        route: '/doctors',
        statusLabel: 'Live',
        tone: 'default',
      },
      {
        id: 'qa-appointment',
        title: 'Book Appointment',
        description: 'Clinic and consultation scheduling.',
        route: '/appointments',
        statusLabel: 'Live',
        tone: 'default',
      },
      {
        id: 'qa-medicine',
        title: 'Medicine Reminders',
        description: 'Prescription tracking and daily schedules.',
        route: '/medicines',
        statusLabel: 'Live',
        tone: 'default',
      },
      {
        id: 'qa-maternal',
        title: 'Pregnancy & Mother Care',
        description: 'Antenatal guidance and family care plans.',
        route: '/maternal-care',
        statusLabel: 'Live',
        tone: 'default',
      },
      {
        id: 'qa-ai',
        title: 'AI Health Assistant',
        description: 'Educational health information tool.',
        route: '/ai-assistant',
        statusLabel: 'Open tool',
        tone: 'default',
      },
      {
        id: 'qa-records',
        title: 'Medical Records',
        description: 'Personal reports and health timeline.',
        route: '/records',
        statusLabel: 'Private Vault',
        tone: 'default',
      },
      {
        id: 'qa-help',
        title: 'Help & Support',
        description: 'Guides, FAQs, and contact inquiry form.',
        route: '/help',
        statusLabel: 'Available now',
        tone: 'default',
      },
    ],
  },
  stats: {
    heading: 'Platform Statistics',
    description:
      'SwasthyaSetu reports verified aggregate database metrics only. No placeholder numbers or inflated counts are ever shown.',
    honestyNotice:
      'Counts display live aggregates when connected to Supabase with applied migrations, or remain hidden (—) until database seeding completes.',
    phaseLabel: 'Verified aggregate metrics',
    metrics: [
      {
        id: 'stat-patients',
        label: 'Registered Patients',
        description: 'Active registered patient accounts on the platform.',
        stateLabel: 'Live DB aggregate',
      },
      {
        id: 'stat-doctors',
        label: 'Verified Doctors',
        description: 'Licensed practitioners reviewed and verified by admins.',
        stateLabel: 'Live DB aggregate',
      },
      {
        id: 'stat-hospitals',
        label: 'Listed Hospitals',
        description: 'Participating hospitals, clinics, and health posts.',
        stateLabel: 'Live DB aggregate',
      },
      {
        id: 'stat-consultations',
        label: 'Completed Consultations',
        description: 'Confirmed visits recorded through SwasthyaSetu.',
        stateLabel: 'Live DB aggregate',
      },
      {
        id: 'stat-activity',
        label: 'Service Status',
        description: 'Public access, emergency numbers, and Portal Guide.',
        stateLabel: 'Operational · EN/NE',
      },
    ],
  },
  announcements: {
    heading: 'Platform Updates & Announcements',
    description:
      'Official updates, newly released features, service notices, and scheduled maintenance alerts published by platform administrators.',
    emptyTitle: 'No published announcements yet',
    emptyDescription:
      'Published platform notices managed from the Admin Console appear here automatically when created.',
    policyNote: 'We never populate this feed with fictional news or simulated dates.',
    categories: {
      updates: 'Platform updates',
      features: 'New features',
      service: 'Service notices',
      maintenance: 'Maintenance',
    },
  },
  aboutSection: {
    heading: 'About SwasthyaSetu',
    description:
      'A calm, reliable healthcare coordination layer designed for Nepal first and structured to scale responsibly across regions and languages.',
    paragraphs: [
      'Accessing timely healthcare across Nepal often means piecing together phone calls, paper prescriptions, and scattered hospital directories. SwasthyaSetu is being developed to bring these workflows into one accessible, bilingual interface that works equally well on basic Android phones and desktop computers.',
      'We build transparently in eight structured phases. Phase 1 focuses purely on the public website foundation, accessible navigation, bilingual English/Nepali readiness, emergency access guidance, searchable help resources, and honest communication about what is live versus upcoming.',
    ],
    cta: 'Read more about our approach',
    imageAlt:
      'A Nepali physician in a clean white coat seated at a wooden desk in a sunlit clinic room reviewing notes on a tablet with mountain hills outside the window.',
  },
  howItWorks: {
    heading: 'How It Works',
    description:
      'A clear roadmap for how patients, doctors, and hospitals will coordinate care once Phase 2 and later modules go live.',
    steps: [
      {
        number: '01',
        title: 'Discover Trusted Care',
        description:
          'Browse hospitals, clinics, and verified doctors by location, specialty, and language with transparent service details.',
      },
      {
        number: '02',
        title: 'Coordinate Appointments & Visits',
        description:
          'Book appointments, keep prescriptions and reminders organized, and receive clear follow-up instructions.',
      },
      {
        number: '03',
        title: 'Manage Family Health Safely',
        description:
          'Store medical records, follow maternal care milestones, and access bilingual health information whenever needed.',
      },
    ],
    cta: 'See full workflow guide',
  },
  whySwasthyaSetu: {
    heading: 'Why SwasthyaSetu',
    description: 'Built around trust, accessibility, and practical realities for patients and clinicians.',
    points: [
      {
        title: 'Nepal-First Context',
        description:
          'Designed with Nepali language support, local public emergency numbers, and mobile-first bandwidth restraint.',
      },
      {
        title: 'Honest, Transparent Status',
        description:
          'We clearly distinguish live features from planned phases instead of hiding behind fabricated metrics or mock bookings.',
      },
      {
        title: 'Accessible by Design',
        description:
          'High contrast, clear typography, keyboard navigation, large touch targets, and light/dark themes target WCAG 2.2 AA.',
      },
      {
        title: 'Privacy & Safety Mindset',
        description:
          'Input validation, clear non-emergency disclaimers, and a security-first architecture ready for managed backend integration.',
      },
    ],
  },
  maternalSection: {
    heading: 'Pregnancy & Maternal Care',
    description:
      'Dedicated digital support for expectant mothers, new parents, and community health workers is a central pillar of SwasthyaSetu.',
    details:
      'Upcoming phases will introduce structured antenatal visit checklists, bilingual educational reading, iron and nutrition reminders, and clear guidance on when to contact a qualified health facility immediately.',
    cta: 'View maternal care overview',
    imageAlt:
      'A compassionate South Asian female doctor in a white coat smiling and holding hands reassuringly with an expectant Nepali mother in a sunlit modern clinic room.',
  },
  educationSection: {
    heading: 'Healthcare Education Preview',
    description:
      'Plain-language, evidence-oriented topics planned for families in English and Nepali. Educational summaries will be clinically reviewed prior to full publication.',
    notice: 'Full reviewed health library arrives in later phases.',
    imageAlt:
      'A multi-generational Nepali family reading a wellness booklet together on a sofa beside a bright sunlit window surrounded by green plants.',
    topics: [
      {
        id: 'edu-emergency',
        topic: 'Preparedness',
        title: 'Knowing When to Call Emergency Services',
        summary: 'Key Nepal emergency telephone numbers and basic steps while awaiting ambulance support.',
        route: '/emergency',
      },
      {
        id: 'edu-maternal',
        topic: 'Maternal Health',
        title: 'Preparing for Regular Antenatal Checkups',
        summary: 'How scheduled checkups help monitor mother and baby wellness across each trimester.',
        route: '/maternal-care',
      },
      {
        id: 'edu-records',
        topic: 'Care Continuity',
        title: 'Organizing Prescriptions & Lab Reports',
        summary: 'Why keeping dated health records makes follow-up consultations clearer for every doctor.',
        route: '/records',
      },
    ],
  },
  faqSection: {
    previewHeading: 'Frequently Asked Questions',
    previewDescription: 'Straightforward answers about SwasthyaSetu, Phase 1 availability, and upcoming features.',
    pageHeading: 'Frequently Asked Questions',
    pageDescription:
      'Search questions or filter by category to learn how SwasthyaSetu works today and what is scheduled for future phases.',
    searchLabel: 'Search FAQs',
    searchPlaceholder: 'Search by keyword (e.g., emergency, Nepali, Phase 2)...',
    categoryLabel: 'Filter by category',
    emptyTitle: 'No matching questions found',
    emptyDescription: 'Try clearing your search term or selecting a different category.',
    resetFilters: 'Reset filters',
    categories: {
      all: 'All Topics',
      general: 'General',
      appointments: 'Care & Booking',
      privacy: 'Privacy & Data',
      emergency: 'Emergency',
      roadmap: 'Roadmap',
    },
    items: [
      {
        id: 'faq-what-is',
        category: 'general',
        question: 'What is SwasthyaSetu?',
        answer:
          'SwasthyaSetu is a Nepal-first, globally extensible healthcare platform being built in eight phases to connect patients, doctors, hospitals, and families with clearer healthcare coordination in English and Nepali.',
        relatedRoute: '/about',
        relatedLabel: 'About SwasthyaSetu',
      },
      {
        id: 'faq-phase1',
        category: 'roadmap',
        question: 'What works right now in Phase 1?',
        answer:
          'Phase 1 delivers the public website foundation: responsive layout, light and dark themes, English and Nepali translation structure, Nepal emergency reference numbers, searchable FAQs, help documentation, and a validated contact form with local browser persistence.',
        relatedRoute: '/help',
        relatedLabel: 'Open Help Centre',
      },
      {
        id: 'faq-book-now',
        category: 'appointments',
        question: 'Can I book a doctor or hospital appointment yet?',
        answer:
          'Not yet. Hospital directories, verified doctor profiles, user accounts, and appointment booking require our backend database and authentication foundation, which is scheduled to begin in Phase 2.',
        relatedRoute: '/appointments',
        relatedLabel: 'Appointment status',
      },
      {
        id: 'faq-stats',
        category: 'roadmap',
        question: 'Why are platform statistics currently unavailable?',
        answer:
          'We do not display fabricated or placeholder counts. Once live patient, doctor, and hospital records are connected to managed backend storage in Phase 2, verified totals will appear automatically.',
        relatedRoute: '/',
        relatedLabel: 'Return to homepage',
      },
      {
        id: 'faq-emergency',
        category: 'emergency',
        question: 'Should I use SwasthyaSetu during a medical emergency?',
        answer:
          'No. SwasthyaSetu does not dispatch ambulances or provide emergency triage. In any urgent or life-threatening situation in Nepal, call 102 (Ambulance), 100 (Police), or 101 (Fire), or go directly to the nearest emergency room.',
        relatedRoute: '/emergency',
        relatedLabel: 'View Emergency Numbers',
      },
      {
        id: 'faq-contact-storage',
        category: 'privacy',
        question: 'Where is my contact form message stored right now?',
        answer:
          'During Phase 1, validated contact submissions are saved only inside your own browser storage (localStorage) so you can confirm the workflow and retain a reference code without a live backend server. They are not transmitted to an external server until Phase 2 backend integration is connected.',
        relatedRoute: '/contact',
        relatedLabel: 'Go to Contact Form',
      },
      {
        id: 'faq-language',
        category: 'general',
        question: 'Which languages does SwasthyaSetu support?',
        answer:
          'The initial interface foundation supports English and Nepali (नेपाली). You can switch languages anytime from the header or footer, and your preference is remembered in your browser.',
        relatedRoute: '/help',
        relatedLabel: 'Getting started guide',
      },
      {
        id: 'faq-ai-safety',
        category: 'privacy',
        question: 'Is the AI Health Assistant active, and can it replace a doctor?',
        answer:
          'The AI Health Assistant is not active in Phase 1. When introduced in a future phase, it will provide educational health information only and will never replace diagnosis, prescribing, or care from a licensed clinician.',
        relatedRoute: '/ai-assistant',
        relatedLabel: 'AI Assistant status',
      },
    ],
  },
  helpPage: {
    heading: 'Help Centre',
    description:
      'Practical guidance for navigating the SwasthyaSetu Phase 1 public website, switching languages or themes, and understanding what comes next.',
    gettingStartedHeading: 'Getting Started',
    gettingStartedSteps: [
      {
        number: '01',
        title: 'Choose Your Language & Theme',
        description:
          'Use the language selector to switch between English and Nepali, and toggle light or dark theme from the top bar for comfortable reading.',
      },
      {
        number: '02',
        title: 'Explore Services & Quick Access',
        description:
          'Open any Quick Access shortcut or Services page entry to see its planned scope and whether it is available today or scheduled for a future phase.',
      },
      {
        number: '03',
        title: 'Find Emergency Numbers Fast',
        description:
          'Select the Emergency link in the navigation or footer at any time for verified Nepal emergency telephone numbers and preparation steps.',
      },
    ],
    instructionsHeading: 'Using the Foundation Features',
    instructions: [
      {
        title: 'Searchable FAQ',
        description:
          'Visit the FAQ page to search by keyword or filter topics by category. Every question opens inline using keyboard-accessible controls.',
      },
      {
        title: 'Contact Form',
        description:
          'Submit inquiries through the Contact page. During Phase 1, validated inquiries are stored locally in your browser with a reference number until Phase 2 connects managed cloud storage.',
      },
      {
        title: 'Keyboard & Screen Reader Navigation',
        description:
          'Press Tab to jump via the "Skip to main content" link, move across menus with clear focus indicators, and press Escape to close open menus or drawers.',
      },
      {
        title: 'Planned Application Navigation',
        description:
          'Inspect the upcoming authenticated portal structure (Dashboard, Appointments, Hospitals, Doctors, Medicines, Medical Records, Messages, AI Assistant, Pregnancy & Mother Care, Help, Settings) on the App Structure page.',
      },
    ],
    supportHeading: 'Need Additional Help?',
    supportDescription:
      'Use our FAQ to find immediate answers, or send an inquiry via the Contact page. Official support email and telephone hours will be published upon operational launch.',
    supportCta: 'Open Contact Form',
    accessibilityHeading: 'Accessibility Commitment',
    accessibilityDescription:
      'SwasthyaSetu is built toward WCAG 2.2 AA standards with semantic HTML, high contrast light and dark themes, 44px minimum mobile touch targets, reduced-motion compliance, and full keyboard operation.',
  },
  contactPage: {
    homeHeading: 'Contact & Inquiries',
    homeDescription:
      'Have feedback on SwasthyaSetu or questions about upcoming hospital and clinician onboarding? Send us an inquiry through the contact page.',
    pageHeading: 'Contact SwasthyaSetu',
    pageDescription:
      'Send feedback, partnership inquiries, or general questions. All fields are validated before submission.',
    formHeading: 'Send a Message',
    persistenceNotice:
      'Phase 1 storage notice: Without a connected backend server yet, submitted messages are validated, sanitized, and stored locally inside your browser with a reference ID. No message leaves your device until managed database integration is added in Phase 2.',
    nameLabel: 'Full Name',
    namePlaceholder: 'Enter your full name',
    emailLabel: 'Email Address',
    emailPlaceholder: 'you@example.com',
    subjectLabel: 'Subject',
    subjectPlaceholder: 'What is your inquiry about?',
    messageLabel: 'Message',
    messagePlaceholder: 'Write your message or feedback (at least 15 characters)...',
    submitLabel: 'Send Inquiry',
    submittingLabel: 'Saving inquiry...',
    successTitle: 'Inquiry saved locally',
    successMessage:
      'Your validated message has been recorded in this browser for Phase 1. Keep your reference ID below for when cloud submission launches.',
    referenceLabel: 'Reference ID',
    errorBannerTitle: 'Unable to save inquiry',
    savedHeading: 'Locally Saved Inquiries',
    savedDescription: 'Messages you submitted in this browser session and prior visits on this device.',
    savedEmpty: 'You have not submitted any inquiries on this browser yet.',
    clearHistoryLabel: 'Clear local history',
    clearedToast: 'Locally saved inquiries cleared.',
    channelsHeading: 'Platform Information',
    channels: [
      {
        label: 'Primary Focus',
        value: 'Nepal (Globally Extensible)',
        note: 'Bilingual English and Nepali interface foundation.',
      },
      {
        label: 'Operational Support Line',
        value: 'Announced in a future phase',
        note: 'No unverified phone number is published during pre-launch.',
      },
      {
        label: 'Medical Emergencies',
        value: 'Dial 102 (Ambulance)',
        note: 'Do not use this form for urgent medical situations.',
      },
    ],
    validation: {
      nameRequired: 'Please enter your full name.',
      nameShort: 'Name must be at least 2 characters.',
      nameLong: 'Name must be 100 characters or fewer.',
      emailRequired: 'Please enter your email address.',
      emailInvalid: 'Please enter a valid email address.',
      subjectRequired: 'Please enter a subject for your inquiry.',
      subjectShort: 'Subject must be at least 3 characters.',
      subjectLong: 'Subject must be 140 characters or fewer.',
      messageRequired: 'Please enter your message.',
      messageShort: 'Message must be at least 15 characters.',
      messageLong: 'Message must be 2,000 characters or fewer.',
    },
  },
  emergencyPage: {
    heading: 'Emergency Information (Nepal)',
    description:
      'Immediate public emergency telephone numbers for Nepal. If someone is in immediate danger or experiencing a severe medical event, call directly using your phone.',
    disclaimerTitle: 'Important non-dispatch notice',
    disclaimerBody:
      'SwasthyaSetu is not an emergency dispatch service and cannot send an ambulance or evaluate medical emergencies. Always contact official public emergency services or visit the nearest hospital emergency department directly.',
    numbersHeading: 'Verified Public Emergency Numbers',
    numbersDescription: 'Tap any number on a mobile device to open your phone dialer.',
    items: [
      {
        id: 'em-ambulance',
        service: 'Ambulance',
        number: '102',
        description: 'Medical emergency ambulance services in Nepal.',
        coverage: 'National public hotline',
      },
      {
        id: 'em-police',
        service: 'Nepal Police',
        number: '100',
        description: 'Immediate police assistance and public safety emergencies.',
        coverage: 'National public hotline',
      },
      {
        id: 'em-fire',
        service: 'Fire Brigade',
        number: '101',
        description: 'Fire and rescue emergency response.',
        coverage: 'National public hotline',
      },
      {
        id: 'em-traffic',
        service: 'Traffic Police',
        number: '103',
        description: 'Road accidents and emergency traffic assistance.',
        coverage: 'National public hotline',
      },
      {
        id: 'em-helpline',
        service: 'Women & Support Helpline',
        number: '1115',
        description: 'Toll-free support helpline operated for urgent protection and assistance.',
        coverage: 'Toll-free public line',
      },
    ],
    guidanceHeading: 'When Calling Emergency Services',
    guidanceSteps: [
      'State your exact location, landmark, ward or district, and a callback phone number first.',
      'Briefly describe what happened and how many people need help.',
      'Keep the line open and follow instructions from the responder until help arrives.',
      'Do not drive yourself if experiencing chest pain, severe bleeding, dizziness, or difficulty breathing.',
    ],
    futureNoteTitle: 'Planned Emergency Enhancements',
    futureNoteBody:
      'Future SwasthyaSetu phases aim to add verified district hospital emergency department directories and local ambulance provider contacts once verified data integration is ready.',
  },
  upcoming: {
    statusPrefix: 'Module status:',
    honestyParagraph:
      'This route is intentionally reserved in Phase 1 so navigation remains honest and complete. No mock records, fake availability, or simulated bookings are displayed here.',
    whatToExpect: 'Planned capabilities for this module',
    phase1ActionsTitle: 'What you can do right now',
    browseHelp: 'Read Help Centre',
    contactTeam: 'Send feedback',
    viewEmergency: 'Emergency Numbers',
    viewRoadmapPreview: 'View App Structure Blueprint',
    modules: {
      hospitals: {
        title: 'Hospital Discovery',
        summary: 'Search and compare participating hospitals, clinics, and emergency departments across Nepal.',
        targetPhase: 'Scheduled after Phase 2 backend foundation',
        plannedCapabilities: [
          'Filter by province, district, specialty, and available facilities.',
          'View verified operating hours, contact lines, and emergency readiness.',
          'Connect directly with hospital appointment booking once onboarded.',
        ],
      },
      doctors: {
        title: 'Find Doctors',
        summary: 'Browse licensed practitioners with verified credentials, specialties, and spoken languages.',
        targetPhase: 'Scheduled after Phase 2 backend foundation',
        plannedCapabilities: [
          'Search by specialty, hospital affiliation, city, and language.',
          'Review authentic verification details and consultation modes.',
          'See real-time slot availability connected to clinic calendars.',
        ],
      },
      appointments: {
        title: 'Appointment Booking',
        summary: 'Schedule, confirm, and manage upcoming in-person or remote healthcare visits.',
        targetPhase: 'Requires Phase 2 authentication and database setup',
        plannedCapabilities: [
          'Select verified hospitals, doctors, and available consultation times.',
          'Receive appointment confirmations and reschedule notifications.',
          'Keep visit history linked securely to your patient profile.',
        ],
      },
      medicines: {
        title: 'Prescriptions & Medicine Reminders',
        summary: 'Organize active prescriptions and set clear daily dosage reminders.',
        targetPhase: 'Scheduled after Phase 2 patient account setup',
        plannedCapabilities: [
          'Track clinician-issued prescriptions and dosage durations.',
          'Receive time-zone aware reminders for daily medications.',
          'Review past medication records during follow-up visits.',
        ],
      },
      'maternal-care': {
        title: 'Pregnancy & Mother Care',
        summary: 'Dedicated maternal health timelines, reminders, and bilingual guidance for families.',
        targetPhase: 'Scheduled in dedicated maternal module phase',
        plannedCapabilities: [
          'Track recommended antenatal checkup milestones.',
          'Read clinically reviewed English and Nepali nutrition and wellness guides.',
          'Highlight urgent warning signs requiring immediate clinical evaluation.',
        ],
      },
      'ai-assistant': {
        title: 'AI Health Assistant',
        summary: 'A safety-reviewed educational assistant providing plain-language health literacy.',
        targetPhase: 'Scheduled for a dedicated future phase',
        plannedCapabilities: [
          'Answer general health literacy questions in English and Nepali.',
          'Always include clear boundaries emphasizing licensed medical evaluation.',
          'Never diagnose conditions, prescribe medicines, or replace emergency care.',
        ],
      },
      records: {
        title: 'Medical Records',
        summary: 'Secure, patient-controlled storage for lab reports, immunizations, and visit summaries.',
        targetPhase: 'Requires encrypted Phase 2+ storage and authentication',
        plannedCapabilities: [
          'Upload and organize diagnostic reports chronologically.',
          'Control who can view shared documents during consultations.',
          'Download personal health summaries when visiting new clinics.',
        ],
      },
      signin: {
        title: 'Sign In',
        summary: 'Patient, doctor, and hospital account sign-in is not yet enabled in Phase 1.',
        targetPhase: 'Authentication launches in Phase 2',
        plannedCapabilities: [
          'Role-aware secure sign-in for patients, doctors, and hospital staff.',
          'Strict session protection and recovery workflows.',
          'No demo or fake login credentials are accepted during Phase 1.',
        ],
      },
      register: {
        title: 'Create Account',
        summary: 'Account registration will open once managed authentication and data protection are live.',
        targetPhase: 'Authentication launches in Phase 2',
        plannedCapabilities: [
          'Simple mobile-friendly registration in English and Nepali.',
          'Explicit privacy consent and account verification.',
          'Immediate access to upcoming booking and records modules once live.',
        ],
      },
    },
  },
  appPreviewPage: {
    heading: 'Authenticated App Navigation Foundation',
    description:
      'Phase 1 establishes the structural blueprint for the logged-in SwasthyaSetu portal. Full authentication, data storage, and live module pages will be built in Phase 2 and later phases.',
    noticeTitle: 'Blueprint only — not an active session',
    noticeBody:
      'No user is signed in and no patient data exists in this preview. Every item below reflects the agreed navigation architecture for future authenticated phases.',
    navHeading: 'Planned Workspace Sections',
    items: [
      { id: 'app-dashboard', label: 'Dashboard', description: 'Personal overview of upcoming visits, reminders, and notices.' },
      { id: 'app-appointments', label: 'Appointments', description: 'Scheduled, past, and rescheduled consultations.' },
      { id: 'app-hospitals', label: 'Hospitals', description: 'Saved and searchable verified healthcare facilities.' },
      { id: 'app-doctors', label: 'Doctors', description: 'Care team and specialty practitioner directory.' },
      { id: 'app-medicines', label: 'Medicines', description: 'Active prescriptions and daily medication reminders.' },
      { id: 'app-records', label: 'Medical Records', description: 'Lab reports, immunizations, and visit summaries.' },
      { id: 'app-messages', label: 'Messages', description: 'Direct threads with clinics and care coordinators.' },
      { id: 'app-ai', label: 'AI Assistant', description: 'Educational health information companion.' },
      { id: 'app-maternal', label: 'Pregnancy & Mother Care', description: 'Maternal timelines and antenatal checklists.' },
      { id: 'app-help', label: 'Help', description: 'Support resources, FAQs, and platform guides.' },
      { id: 'app-settings', label: 'Settings', description: 'Language, theme, privacy, and notification controls.' },
    ],
  },
  legal: {
    privacyTitle: 'Privacy Policy (Phase 1 Draft)',
    privacyUpdated: 'Updated for Phase 1 Foundation Release',
    privacySections: [
      {
        heading: '1. Data Collection in Phase 1',
        body: 'SwasthyaSetu Phase 1 is a public informational website foundation. It does not operate user accounts, collect medical records, or send personal data to an external backend database.',
      },
      {
        heading: '2. Browser Local Storage',
        body: 'Your selected theme (light or dark), language preference (English or Nepali), and any contact form inquiries you choose to submit are stored solely in your own browser storage (localStorage). You can clear saved inquiries directly from the Contact page at any time.',
      },
      {
        heading: '3. Future Backend Integration',
        body: 'Before Phase 2 activates managed database storage and authentication, this policy will be updated with full details on data retention, encryption, user consent, and regional healthcare privacy safeguards.',
      },
    ],
    termsTitle: 'Terms of Service (Phase 1 Draft)',
    termsUpdated: 'Updated for Phase 1 Foundation Release',
    termsSections: [
      {
        heading: '1. Informational Scope',
        body: 'The Phase 1 website provides platform introduction, roadmap transparency, help guides, and publicly available Nepal emergency telephone references. It does not provide medical diagnosis, treatment, or appointment scheduling.',
      },
      {
        heading: '2. Emergency Disclaimer',
        body: 'In any urgent medical or safety emergency in Nepal, contact official emergency services immediately (102 Ambulance, 100 Police, 101 Fire) or go to the nearest emergency room.',
      },
      {
        heading: '3. Ongoing Development',
        body: 'Features labeled as upcoming are planned for future phases and may evolve based on clinical review, regulatory guidance, and community feedback.',
      },
    ],
  },
  notFound: {
    code: '404',
    heading: 'Page not found',
    description:
      'The link you followed may be outdated or the page does not exist in SwasthyaSetu Phase 1.',
    primaryCta: 'Return to Homepage',
    secondaryCta: 'Visit Help Centre',
  },
  footer: {
    description:
      'A Nepal-first, globally extensible healthcare platform built transparently across eight phases.',
    platformHeading: 'Platform',
    servicesHeading: 'Healthcare Services',
    supportHeading: 'Support',
    legalHeading: 'Legal & Access',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    emergencyInfo: 'Emergency Information',
    socialNote: 'Official social channels will be linked once verified and configured.',
    copyright: '© 2026 SwasthyaSetu. All rights reserved.',
    phaseNote: 'Phase 8 of 8 · AI, Administration & Security',
  },
};
