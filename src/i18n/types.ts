import type { FaqCategory, ValidationMessageKeys } from '../utils/validation';
import type { RoutePath } from '../utils/router';

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  description: string;
  route: RoutePath;
  availabilityLabel: string;
  phaseNote: string;
}

export interface QuickAccessItem {
  id: string;
  title: string;
  description: string;
  route: RoutePath;
  statusLabel: string;
  tone: 'default' | 'emergency';
}

export interface FaqContentItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  question: string;
  answer: string;
  relatedRoute?: RoutePath;
  relatedLabel?: string;
}

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
}

export interface EmergencyContactItem {
  id: string;
  service: string;
  number: string;
  description: string;
  coverage: string;
}

export interface EducationTopicItem {
  id: string;
  topic: string;
  title: string;
  summary: string;
  route: RoutePath;
}

export interface StatMetricLabel {
  id: string;
  label: string;
  description: string;
  stateLabel: string;
}

export interface UpcomingModuleContent {
  title: string;
  summary: string;
  targetPhase: string;
  plannedCapabilities: string[];
}

export interface AppNavPreviewItem {
  id: string;
  label: string;
  description: string;
}

export interface TranslationDictionary {
  meta: {
    siteName: string;
    tagline: string;
  };
  common: {
    skipToContent: string;
    languageLabel: string;
    english: string;
    nepali: string;
    switchToLight: string;
    switchToDark: string;
    openMenu: string;
    closeMenu: string;
    backHome: string;
    learnMore: string;
    viewAll: string;
    comingSoonLabel: string;
    phase1NoteLabel: string;
    dismiss: string;
    loading: string;
    errorTitle: string;
    retry: string;
    clear: string;
    save: string;
    cancel: string;
    close: string;
    callNow: string;
  };
  nav: {
    home: string;
    about: string;
    hospitals: string;
    doctors: string;
    services: string;
    howItWorks: string;
    faq: string;
    help: string;
    contact: string;
    emergency: string;
    signIn: string;
    register: string;
    appFoundation: string;
    explore: string;
    primaryNavigation: string;
    mobileNavigation: string;
  };
  hero: {
    eyebrow: string;
    heading: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
    tertiaryCta: string;
    emergencyCta: string;
    aiCta: string;
    imageAlt: string;
    imageCaption: string;
  };
  servicesSection: {
    heading: string;
    description: string;
    viewAllLink: string;
    items: ServiceItem[];
  };
  quickAccess: {
    heading: string;
    description: string;
    items: QuickAccessItem[];
  };
  stats: {
    heading: string;
    description: string;
    honestyNotice: string;
    phaseLabel: string;
    metrics: StatMetricLabel[];
  };
  announcements: {
    heading: string;
    description: string;
    emptyTitle: string;
    emptyDescription: string;
    policyNote: string;
    categories: {
      updates: string;
      features: string;
      service: string;
      maintenance: string;
    };
  };
  aboutSection: {
    heading: string;
    description: string;
    paragraphs: string[];
    cta: string;
    imageAlt: string;
  };
  howItWorks: {
    heading: string;
    description: string;
    steps: HowItWorksStep[];
    cta: string;
  };
  whySwasthyaSetu: {
    heading: string;
    description: string;
    points: Array<{ title: string; description: string }>;
  };
  maternalSection: {
    heading: string;
    description: string;
    details: string;
    cta: string;
    imageAlt: string;
  };
  educationSection: {
    heading: string;
    description: string;
    notice: string;
    imageAlt: string;
    topics: EducationTopicItem[];
  };
  faqSection: {
    previewHeading: string;
    previewDescription: string;
    pageHeading: string;
    pageDescription: string;
    searchLabel: string;
    searchPlaceholder: string;
    categoryLabel: string;
    emptyTitle: string;
    emptyDescription: string;
    resetFilters: string;
    categories: Record<FaqCategory, string>;
    items: FaqContentItem[];
  };
  helpPage: {
    heading: string;
    description: string;
    gettingStartedHeading: string;
    gettingStartedSteps: HowItWorksStep[];
    instructionsHeading: string;
    instructions: Array<{ title: string; description: string }>;
    supportHeading: string;
    supportDescription: string;
    supportCta: string;
    accessibilityHeading: string;
    accessibilityDescription: string;
  };
  contactPage: {
    homeHeading: string;
    homeDescription: string;
    pageHeading: string;
    pageDescription: string;
    formHeading: string;
    persistenceNotice: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    subjectLabel: string;
    subjectPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    submitLabel: string;
    submittingLabel: string;
    successTitle: string;
    successMessage: string;
    referenceLabel: string;
    errorBannerTitle: string;
    savedHeading: string;
    savedDescription: string;
    savedEmpty: string;
    clearHistoryLabel: string;
    clearedToast: string;
    channelsHeading: string;
    channels: Array<{ label: string; value: string; note: string }>;
    validation: ValidationMessageKeys;
  };
  emergencyPage: {
    heading: string;
    description: string;
    disclaimerTitle: string;
    disclaimerBody: string;
    numbersHeading: string;
    numbersDescription: string;
    items: EmergencyContactItem[];
    guidanceHeading: string;
    guidanceSteps: string[];
    futureNoteTitle: string;
    futureNoteBody: string;
  };
  upcoming: {
    statusPrefix: string;
    honestyParagraph: string;
    whatToExpect: string;
    phase1ActionsTitle: string;
    browseHelp: string;
    contactTeam: string;
    viewEmergency: string;
    viewRoadmapPreview: string;
    modules: Record<
      'hospitals' | 'doctors' | 'appointments' | 'medicines' | 'maternal-care' | 'ai-assistant' | 'records' | 'signin' | 'register',
      UpcomingModuleContent
    >;
  };
  appPreviewPage: {
    heading: string;
    description: string;
    noticeTitle: string;
    noticeBody: string;
    navHeading: string;
    items: AppNavPreviewItem[];
  };
  legal: {
    privacyTitle: string;
    privacyUpdated: string;
    privacySections: Array<{ heading: string; body: string }>;
    termsTitle: string;
    termsUpdated: string;
    termsSections: Array<{ heading: string; body: string }>;
  };
  notFound: {
    code: string;
    heading: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
  };
  footer: {
    description: string;
    platformHeading: string;
    servicesHeading: string;
    supportHeading: string;
    legalHeading: string;
    privacy: string;
    terms: string;
    emergencyInfo: string;
    socialNote: string;
    copyright: string;
    phaseNote: string;
  };
}
