export interface Phase8Copy {
  portalGuide: {
    buttonLabel: string;
    title: string;
    subtitle: string;
    notMedicalBadge: string;
    welcomeMessage: string;
    inputPlaceholder: string;
    sendButton: string;
    expandButton: string;
    collapseButton: string;
    closeButton: string;
    quickPromptsTitle: string;
    quickPrompts: string[];
    humanSupportLink: string;
    aiHealthShortcut: string;
    emergencyLink: string;
  };
  aiAssistant: {
    tabTitle: string;
    subtitle: string;
    identityNotice: string;
    portalGuideRedirect: string;
    openPortalGuideBtn: string;
    emergencyBannerTitle: string;
    emergencyBannerBody: string;
    emergencyBtn: string;
    humanDoctorBtn: string;
    disclaimerTitle: string;
    disclaimerIntro: string;
    disclaimerRules: string[];
    disclaimerConfirmBtn: string;
    disclaimerSummary: string;
    newChatBtn: string;
    clearChatBtn: string;
    historyHeading: string;
    noHistory: string;
    suggestedHeading: string;
    suggestedQuestions: string[];
    inputLabel: string;
    inputPlaceholder: string;
    sendBtn: string;
    sendingBtn: string;
    signInGateTitle: string;
    signInGateBody: string;
    unconfiguredTitle: string;
    unconfiguredBody: string;
    disabledTitle: string;
    disabledBody: string;
    consentToggleLabel: string;
    consentBoxTitle: string;
    consentWhatShared: string;
    consentWhyNeeded: string;
    consentFieldsLabel: string;
    consentDoctorInstructionPlaceholder: string;
    consentDocTitlePlaceholder: string;
    consentConfirmCheck: string;
    consentCancelBtn: string;
    classifications: {
      general_health_info: string;
      doctor_provided_info: string;
      uncertain_or_unavailable: string;
      emergency_referral: string;
    };
    referencesHeading: string;
    doctorNoteDistinction: string;
  };
  admin: {
    usersTab: {
      searchPlaceholder: string;
      allRoles: string;
      allStatuses: string;
      activeStatus: string;
      suspendedStatus: string;
      emptyList: string;
      assignRoleLabel: string;
      suspendBtn: string;
      reactivateBtn: string;
      reasonPrompt: string;
      privacyNotice: string;
    };
    appointmentsTab: {
      title: string;
      subtitle: string;
      filterAll: string;
      conflictsDetected: string;
      resolveCancel: string;
      markCompleted: string;
      emptyList: string;
    };
    contentTab: {
      announcementsHeading: string;
      faqsHeading: string;
      helpArticlesHeading: string;
      createBtn: string;
      publishBtn: string;
      unpublishBtn: string;
      emptyAnnouncements: string;
      emptyFaqs: string;
      emptyArticles: string;
    };
    supportTab: {
      title: string;
      privacyBoundary: string;
      statusAll: string;
      replyLabel: string;
      saveReplyBtn: string;
      emptyTickets: string;
    };
    analyticsTab: {
      title: string;
      privacyNotice: string;
      cards: {
        users: string;
        verifiedDoctors: string;
        hospitals: string;
        appointments: string;
        completed: string;
        reminders: string;
        openSupport: string;
        announcements: string;
      };
    };
    aiConfigTab: {
      title: string;
      subtitle: string;
      securityNote: string;
      providerLabel: string;
      displayNameLabel: string;
      modelLabel: string;
      endpointLabel: string;
      apiKeyLabel: string;
      apiKeyHintSaved: string;
      enableToggle: string;
      saveBtn: string;
      testBtn: string;
      deleteBtn: string;
      envFallbackNote: string;
      lastTestLabel: string;
      encryptionMissingNotice: string;
    };
    auditTab: {
      title: string;
      subtitle: string;
      filterAll: string;
      emptyLogs: string;
      securityChecklistTitle: string;
      securityChecklistItems: string[];
    };
    integrationsTab: {
      title: string;
      subtitle: string;
      refreshBtn: string;
      testBtn: string;
      overallReadyLabel: string;
      readyText: string;
      actionRequiredText: string;
      migrationsHeading: string;
      bucketsHeading: string;
      statusLabels: {
        configured: string;
        partial: string;
        missing: string;
        unverified: string;
        not_implemented: string;
      };
      missingVarsLabel: string;
      ownerActionLabel: string;
      lastCheckedLabel: string;
    };
  };
}

export const PHASE8_EN: Phase8Copy = {
  portalGuide: {
    buttonLabel: 'Portal Guide',
    title: 'SwasthyaSetu Portal Guide',
    subtitle: 'Gemini-powered navigation & FAQ help · No medical advice',
    notMedicalBadge: 'Navigation & FAQ Assistant only — not a medical assistant',
    welcomeMessage:
      'Welcome to SwasthyaSetu! Ask how to register, search hospitals or verified doctors, book an appointment, manage medicines, or find Nepal emergency numbers.',
    inputPlaceholder: 'Ask how to use SwasthyaSetu...',
    sendButton: 'Ask Guide',
    expandButton: 'Expand view',
    collapseButton: 'Compact view',
    closeButton: 'Close Portal Guide',
    quickPromptsTitle: 'Common questions',
    quickPrompts: [
      'How do I book an appointment?',
      'Find nearby hospitals',
      'Medicine reminders',
      'Pregnancy & mother care',
      'Emergency 102 access',
    ],
    humanSupportLink: 'Contact Human Support',
    aiHealthShortcut: 'Open AI Health Assistant',
    emergencyLink: 'Emergency (102)',
  },
  aiAssistant: {
    tabTitle: 'AI Health Assistant',
    subtitle:
      'Educational health companion to explain medical terms, prepare clinic questions, and simplify instructions you choose to share.',
    identityNotice: 'AI-Generated Educational Information · Not a Doctor or Clinical Assessment',
    portalGuideRedirect: 'Looking for help using this website instead?',
    openPortalGuideBtn: 'Open Portal Guide',
    emergencyBannerTitle: 'Not for medical emergencies',
    emergencyBannerBody:
      'Never wait for an AI reply during urgent symptoms. Call Nepal Ambulance Service 102 or visit the nearest emergency hospital immediately.',
    emergencyBtn: 'Emergency 102',
    humanDoctorBtn: 'Find a Verified Doctor',
    disclaimerTitle: 'Before Using the AI Health Assistant',
    disclaimerIntro:
      'SwasthyaSetu AI Health Assistant provides general health education only. Please read and confirm these safety boundaries before continuing:',
    disclaimerRules: [
      'This tool is an automated AI system, never a licensed doctor or nurse.',
      'It never diagnoses conditions, prescribes medicines, recommends dosages, or adjusts your doctor’s instructions.',
      'It never modifies your prescriptions or updates your medical records automatically.',
      'Your private records are never transmitted automatically—you explicitly choose and approve any snippet you share.',
    ],
    disclaimerConfirmBtn: 'I Understand — Continue to AI Health Assistant',
    disclaimerSummary: 'AI Safety Boundaries Active',
    newChatBtn: 'New Topic',
    clearChatBtn: 'Clear Chat',
    historyHeading: 'Recent Conversations',
    noHistory: 'No saved conversations yet.',
    suggestedHeading: 'Suggested Educational Topics',
    suggestedQuestions: [
      'What does hemoglobin A1C measure in simple words?',
      'What questions should I prepare before an antenatal checkup?',
      'How can I organize my prescriptions safely for a follow-up visit?',
      'Explain common preventive steps for seasonal respiratory infections.',
    ],
    inputLabel: 'Ask an educational health question',
    inputPlaceholder: 'Ask about a medical term, preventive topic, or question for your doctor...',
    sendBtn: 'Ask AI',
    sendingBtn: 'Thinking...',
    signInGateTitle: 'Sign in to use the AI Health Assistant',
    signInGateBody:
      'Your educational health conversations stay private to your signed-in account and require explicit consent for any shared context.',
    unconfiguredTitle: 'Connect Your Personal Gemini API Key',
    unconfiguredBody:
      'The AI Health Assistant uses Google Gemini exclusively with your own optional API key (held in memory for this session only, never saved or logged). Open AI Settings → Connect My Gemini API Key to get started. SwasthyaSetu never silently falls back to the site owner’s key.',
    disabledTitle: 'AI Health Assistant Currently Unavailable',
    disabledBody:
      'Connect your personal Google Gemini API key under AI Settings, or consult a verified doctor and browse our reviewed Health Education library.',
    consentToggleLabel: 'Optionally share a brief doctor note or document topic with explicit consent',
    consentBoxTitle: 'Explicit Privacy Consent Required Before Sharing',
    consentWhatShared:
      'What is shared: Only the brief note or document title you enter below—nothing else from your vault.',
    consentWhyNeeded:
      'Why it is shared: Sent once to the configured server AI provider so the assistant can explain terms in plain language.',
    consentFieldsLabel: 'Minimal doctor instruction or topic to clarify (optional)',
    consentDoctorInstructionPlaceholder: 'e.g., Doctor wrote "Take with warm water after food for 5 days"',
    consentDocTitlePlaceholder: 'e.g., Complete Blood Count (CBC) terminology',
    consentConfirmCheck: 'I explicitly consent to share only the text above with the configured AI provider.',
    consentCancelBtn: 'Cancel & Keep Private',
    classifications: {
      general_health_info: 'General Health Education (AI)',
      doctor_provided_info: 'Explaining Doctor-Provided Info (AI)',
      uncertain_or_unavailable: 'Uncertain / Verify with Doctor',
      emergency_referral: 'Immediate Emergency Referral',
    },
    referencesHeading: 'Reliable References',
    doctorNoteDistinction:
      'Always follow the written instructions from your licensed physician. Never change or stop prescribed treatment based on AI output.',
  },
  admin: {
    usersTab: {
      searchPlaceholder: 'Search by name, email, province, or district...',
      allRoles: 'All roles',
      allStatuses: 'All statuses',
      activeStatus: 'Active',
      suspendedStatus: 'Suspended',
      emptyList: 'No matching registered accounts found.',
      assignRoleLabel: 'Role management',
      suspendBtn: 'Suspend account',
      reactivateBtn: 'Reactivate account',
      reasonPrompt: 'Optional status reason (no medical info)',
      privacyNotice: 'Administrators can manage roles and account access without automatic exposure to private patient clinical files.',
    },
    appointmentsTab: {
      title: 'Platform Appointments & Conflict Review',
      subtitle: 'Monitor scheduled visits, spot overlapping time conflicts, and manage administrative cancellations.',
      filterAll: 'All statuses',
      conflictsDetected: 'Overlapping doctor booking conflict detected',
      resolveCancel: 'Cancel conflict',
      markCompleted: 'Mark completed',
      emptyList: 'No appointments recorded yet.',
    },
    contentTab: {
      announcementsHeading: 'Platform Announcements (Connected to Homepage)',
      faqsHeading: 'Bilingual FAQs (Connected to /faq & Portal Guide)',
      helpArticlesHeading: 'Help Centre Articles',
      createBtn: 'Save Entry',
      publishBtn: 'Publish',
      unpublishBtn: 'Unpublish',
      emptyAnnouncements: 'No platform announcements created yet.',
      emptyFaqs: 'No custom CMS FAQs added yet (static bilingual FAQs remain active).',
      emptyArticles: 'No custom help articles added yet.',
    },
    supportTab: {
      title: 'Support Requests & Contact Inquiries',
      privacyBoundary: 'Support workflows strictly show inquiry messages only—support staff do not receive access to patient medical records.',
      statusAll: 'All tickets',
      replyLabel: 'Official administrative reply',
      saveReplyBtn: 'Save Status & Reply',
      emptyTickets: 'No support inquiries stored in the database yet.',
    },
    analyticsTab: {
      title: 'Privacy-Respecting Platform Analytics',
      privacyNotice: 'Displays aggregate service metrics only. Individual patient records, diagnoses, or private messages are never surfaced in analytics.',
      cards: {
        users: 'Registered Users',
        verifiedDoctors: 'Verified Doctors',
        hospitals: 'Listed Hospitals',
        appointments: 'Total Appointments',
        completed: 'Completed Consultations',
        reminders: 'Active Medication Schedules',
        openSupport: 'Open Support Tickets',
        announcements: 'Published Announcements',
      },
    },
    aiConfigTab: {
      title: 'Google Gemini Configuration Status',
      subtitle: 'SwasthyaSetu uses Google Gemini exclusively via the official @google/genai SDK. Portal Guide uses the single server-side GEMINI_API_KEY; AI Health Assistant accepts each patient’s optional session-only Gemini key.',
      securityNote: 'All Gemini requests run strictly through the backend server with rate limits, timeout guards, key redaction, and medical safety rules.',
      providerLabel: 'AI Provider',
      displayNameLabel: 'Configuration Label',
      modelLabel: 'Active Gemini Model',
      endpointLabel: 'Endpoint',
      apiKeyLabel: 'Server API Key',
      apiKeyHintSaved: 'Current server key:',
      enableToggle: 'Server Gemini enabled',
      saveBtn: 'Save Configuration',
      testBtn: 'Test Server Connection',
      deleteBtn: 'Delete Key',
      envFallbackNote: 'Configure GEMINI_API_KEY (and optional free-tier AI_DEFAULT_MODEL: gemini-helium or gemini-3.5-flash-lite) in server environment variables / Secrets.',
      lastTestLabel: 'Last connection test',
      encryptionMissingNotice: 'No database key encryption is needed—GEMINI_API_KEY stays strictly in server environment variables.',
    },
    auditTab: {
      title: 'Platform Audit Logs & Security Readiness',
      subtitle: 'Tracks role changes, doctor verifications, medical record access, prescription mutations, caregiver changes, and AI settings without logging secrets.',
      filterAll: 'All audit categories',
      emptyLogs: 'No audit events recorded yet (or Phase 8 migration pending).',
      securityChecklistTitle: 'Production Security Safeguards Active',
      securityChecklistItems: [
        'Row Level Security enabled across patient vaults, prescriptions, maternal care, and private chat media.',
        'Server-only secrets (SUPABASE_SERVICE_ROLE_KEY, TURN credentials, AI API keys) are excluded from the browser bundle.',
        'AI Health Assistant enforces mandatory disclaimer, emergency 102 short-circuit, and opt-in context consent.',
      ],
    },
    integrationsTab: {
      title: 'Infrastructure & Integration Readiness',
      subtitle: 'Live non-secret diagnostics across Supabase migrations, private buckets, WebRTC TURN, Web Push VAPID, AI keys, Maps, and hosting runtime.',
      refreshBtn: 'Refresh Status',
      testBtn: 'Test Connection',
      overallReadyLabel: 'Production launch readiness',
      readyText: 'All required production services verified',
      actionRequiredText: 'Owner configuration or migrations still pending',
      migrationsHeading: 'Database Migrations (0001–0007)',
      bucketsHeading: 'Storage Buckets (1 Public · 4 Private)',
      statusLabels: {
        configured: 'Configured',
        partial: 'Partial',
        missing: 'Missing',
        unverified: 'Verify in Dashboard',
        not_implemented: 'Not Implemented',
      },
      missingVarsLabel: 'Missing / Pending',
      ownerActionLabel: 'Next step',
      lastCheckedLabel: 'Last checked',
    },
  },
};

export const PHASE8_NE: Phase8Copy = {
  portalGuide: {
    buttonLabel: 'पोर्टल गाइड',
    title: 'स्वास्थ्य सेतु पोर्टल गाइड',
    subtitle: 'Gemini द्वारा सञ्चालित नेभिगेसन र FAQ सहायता · चिकित्सा सल्लाह होइन',
    notMedicalBadge: 'नेभिगेसन र FAQ सहायक मात्र — चिकित्सा सहायक होइन',
    welcomeMessage:
      'स्वास्थ्य सेतु मा स्वागत छ! खाता दर्ता, अस्पताल वा प्रमाणित डाक्टर खोज्न, अपोइन्टमेन्ट बुक गर्न, औषधि रिमाइन्डर वा नेपाल आकस्मिक १०२ बारे सोध्नुहोस्।',
    inputPlaceholder: 'स्वास्थ्य सेतु प्रयोग गर्ने तरिका सोध्नुहोस्...',
    sendButton: 'गाइड सोध्नुहोस्',
    expandButton: 'ठूलो पार्नुहोस्',
    collapseButton: 'सानो पार्नुहोस्',
    closeButton: 'पोर्टल गाइड बन्द गर्नुहोस्',
    quickPromptsTitle: 'प्रमुख प्रश्नहरू',
    quickPrompts: [
      'अपोइन्टमेन्ट कसरी बुक गर्ने?',
      'नजिकका अस्पताल खोज्नुहोस्',
      'औषधि रिमाइन्डर',
      'गर्भावस्था र आमा सेवा',
      'आकस्मिक १०२ सेवा',
    ],
    humanSupportLink: 'मानव सपोर्ट सम्पर्क',
    aiHealthShortcut: 'एआई स्वास्थ्य सहायक खोल्नुहोस्',
    emergencyLink: 'आकस्मिक (१०२)',
  },
  aiAssistant: {
    tabTitle: 'एआई स्वास्थ्य सहायक',
    subtitle:
      'चिकित्सीय शब्दहरू सरल भाषामा बुझ्न, अपोइन्टमेन्टका प्रश्न तयार पार्न र सामान्य स्वास्थ्य शिक्षा लिनका लागि शैक्षिक सहयोगी।',
    identityNotice: 'एआईद्वारा तयार पारिएको शैक्षिक जानकारी · डाक्टर वा चिकित्सकीय परीक्षण होइन',
    portalGuideRedirect: 'वेबसाइट प्रयोग गर्ने तरिका खोज्दै हुनुहुन्छ?',
    openPortalGuideBtn: 'पोर्टल गाइड खोल्नुहोस्',
    emergencyBannerTitle: 'आकस्मिक अवस्थाका लागि होइन',
    emergencyBannerBody:
      'तत्काल गम्भीर लक्षण देखिएमा एआईको जवाफ नपर्खी नेपाल एम्बुलेन्स सेवा १०२ मा फोन गर्नुहोस् वा नजिकैको अस्पताल जानुहोस्।',
    emergencyBtn: 'आकस्मिक १०२',
    humanDoctorBtn: 'प्रमाणित डाक्टर खोज्नुहोस्',
    disclaimerTitle: 'एआई स्वास्थ्य सहायक प्रयोग गर्नुअघि',
    disclaimerIntro:
      'स्वास्थ्य सेतु एआई स्वास्थ्य सहायक सामान्य स्वास्थ्य शिक्षाका लागि मात्र हो। कृपया जारी राख्नुअघि यी सुरक्षा सीमाहरू पढेर पुष्टि गर्नुहोस्:',
    disclaimerRules: [
      'यो स्वचालित एआई प्रणाली हो, प्रमाणित डाक्टर वा नर्स होइन।',
      'यसले रोग निदान गर्दैन, औषधि लेख्दैन, मात्रा तोक्दैन वा डाक्टरको निर्देशन बदल्दैन।',
      'यसले तपाईंको प्रेसक्रिप्सन वा मेडिकल रेकर्ड आफैं परिवर्तन गर्दैन।',
      'तपाईंका निजी रेकर्ड स्वतः पठाइँदैनन्—तपाईंले स्पष्ट सहमति दिएर छानेको अंश मात्र पठाइन्छ।',
    ],
    disclaimerConfirmBtn: 'मैले बुझें — एआई स्वास्थ्य सहायक खोल्नुहोस्',
    disclaimerSummary: 'एआई सुरक्षा सीमा सक्रिय छ',
    newChatBtn: 'नयाँ विषय',
    clearChatBtn: 'च्याट खाली गर्नुहोस्',
    historyHeading: 'अघिल्ला कुराकानीहरू',
    noHistory: 'अहिले कुनै सुरक्षित कुराकानी छैन।',
    suggestedHeading: 'सुझाव गरिएका शैक्षिक प्रश्नहरू',
    suggestedQuestions: [
      'रगत जाँचको HbA1c ले सरल भाषामा के देखाउँछ?',
      'गर्भवती जाँचमा जानुअघि डाक्टरलाई सोध्न सकिने प्रश्नहरू के हुन्?',
      'फलो-अप भ्रमणका लागि मेरा प्रेसक्रिप्सन र रिपोर्ट कसरी व्यवस्थित राख्न सकिन्छ?',
      'मौसमी श्वासप्रश्वास संक्रमणबाट बच्ने सामान्य उपायहरू बताउनुहोस्।',
    ],
    inputLabel: 'शैक्षिक स्वास्थ्य प्रश्न सोध्नुहोस्',
    inputPlaceholder: 'चिकित्सीय शब्द, स्वास्थ्य शिक्षा वा डाक्टरलाई सोध्ने प्रश्न लेख्नुहोस्...',
    sendBtn: 'सोध्नुहोस्',
    sendingBtn: 'तयार हुँदैछ...',
    signInGateTitle: 'एआई स्वास्थ्य सहायक प्रयोग गर्न साइन इन गर्नुहोस्',
    signInGateBody:
      'तपाईंको एआई कुराकानी इतिहास तपाईंको खातामा मात्र निजी रहन्छ र कुनै सन्दर्भ पठाउनुअघि स्पष्ट सहमति आवश्यक पर्छ।',
    unconfiguredTitle: 'आफ्नो व्यक्तिगत Gemini API कुञ्जी जडान गर्नुहोस्',
    unconfiguredBody:
      'एआई स्वास्थ्य सहायकले तपाईंको व्यक्तिगत Google Gemini API कुञ्जी मात्र प्रयोग गर्छ (यस सत्रको मेमोरीमा मात्र रहन्छ, कहिल्यै सेभ हुँदैन)। सुरु गर्न AI Settings → Connect My Gemini API Key खोल्नुहोस्। यसले मालिकको कुञ्जी कहिल्यै प्रयोग गर्दैन।',
    disabledTitle: 'एआई स्वास्थ्य सहायक हाल उपलब्ध छैन',
    disabledBody:
      'कृपया AI Settings मा आफ्नो Gemini API कुञ्जी जडान गर्नुहोस् वा प्रमाणित चिकित्सकसँग सम्पर्क गर्नुहोस्।',
    consentToggleLabel: 'ऐच्छिक: स्पष्ट सहमतिसहित डाक्टरको छोटो निर्देशन वा कागजात विषय साझा गर्नुहोस्',
    consentBoxTitle: 'साझा गर्नुअघि स्पष्ट गोपनीयता सहमति आवश्यक छ',
    consentWhatShared: 'के साझा हुन्छ: तल तपाईंले लेख्नुभएको छोटो अंश मात्र—तपाईंको अन्य रेकर्ड होइन।',
    consentWhyNeeded: 'किन आवश्यक छ: सरल भाषामा बुझाउन सर्भरमा सेट गरिएको एआई प्रदायकसम्म एकपटक पठाउन।',
    consentFieldsLabel: 'स्पष्ट पार्न चाहेको छोटो निर्देशन वा विषय',
    consentDoctorInstructionPlaceholder: 'उदाहरण: खाना खाएपछि मनतातो पानीसँग ५ दिन खाने',
    consentDocTitlePlaceholder: 'उदाहरण: Complete Blood Count (CBC) शब्दको अर्थ',
    consentConfirmCheck: 'म माथि लेखिएको अंश मात्र एआई प्रदायकसँग साझा गर्न स्पष्ट सहमति दिन्छु।',
    consentCancelBtn: 'रद्द गर्नुहोस्',
    classifications: {
      general_health_info: 'सामान्य स्वास्थ्य शिक्षा (एआई)',
      doctor_provided_info: 'डाक्टरको निर्देशनको सरल व्याख्या (एआई)',
      uncertain_or_unavailable: 'निश्चित नभएको / डाक्टरसँग पुष्टि गर्नुहोस्',
      emergency_referral: 'तत्काल आकस्मिक सन्दर्भ',
    },
    referencesHeading: 'विश्वसनीय सन्दर्भहरू',
    doctorNoteDistinction:
      'सधैं प्रमाणित चिकित्सकको लिखित निर्देशन पालना गर्नुहोस्। एआईको आधारमा औषधि नबदल्नुहोस्।',
  },
  admin: {
    usersTab: {
      searchPlaceholder: 'नाम, इमेल, प्रदेश वा जिल्लाद्वारा खोज्नुहोस्...',
      allRoles: 'सबै भूमिका',
      allStatuses: 'सबै स्थिति',
      activeStatus: 'सक्रिय',
      suspendedStatus: 'निलम्बित',
      emptyList: 'मिल्ने खाता फेला परेन।',
      assignRoleLabel: 'भूमिका व्यवस्थापन',
      suspendBtn: 'खाता निलम्बन गर्नुहोस्',
      reactivateBtn: 'खाता सक्रिय गर्नुहोस्',
      reasonPrompt: 'स्थितिको कारण (चिकित्सीय विवरण नराख्नुहोस्)',
      privacyNotice: 'प्रशासकले निजी बिरामी फाइल नखोली भूमिका र खाता स्थिति व्यवस्थापन गर्न सक्छन्।',
    },
    appointmentsTab: {
      title: 'अपोइन्टमेन्ट र समय विवाद व्यवस्थापन',
      subtitle: 'तय भएका भेटहरू हेर्नुहोस्, समय जुधेको पत्ता लगाउनुहोस् र व्यवस्थापन गर्नुहोस्।',
      filterAll: 'सबै स्थिति',
      conflictsDetected: 'डाक्टरको समय जुधेको पत्ता लाग्यो',
      resolveCancel: 'रद्द गर्नुहोस्',
      markCompleted: 'पूर्ण चिन्ह लगाउनुहोस्',
      emptyList: 'अहिले कुनै अपोइन्टमेन्ट दर्ता छैन।',
    },
    contentTab: {
      announcementsHeading: 'प्लेटफर्म सूचनाहरू (गृहपृष्ठसँग जोडिएको)',
      faqsHeading: 'द्विभाषी FAQ व्यवस्थापन (/faq र पोर्टल गाइड)',
      helpArticlesHeading: 'सहायता लेखहरू',
      createBtn: 'सुरक्षित गर्नुहोस्',
      publishBtn: 'प्रकाशित गर्नुहोस्',
      unpublishBtn: 'अप्रकाशित गर्नुहोस्',
      emptyAnnouncements: 'कुनै प्लेटफर्म सूचना थपिएको छैन।',
      emptyFaqs: 'कुनै अतिरिक्त FAQ थपिएको छैन।',
      emptyArticles: 'कुनै अतिरिक्त सहायता लेख छैन।',
    },
    supportTab: {
      title: 'सपोर्ट अनुरोध र सम्पर्क सन्देशहरू',
      privacyBoundary: 'सपोर्ट टोलीले सोधपुछ सन्देश मात्र देख्छन्—बिरामी मेडिकल रेकर्डमा पहुँच हुँदैन।',
      statusAll: 'सबै अनुरोध',
      replyLabel: 'आधिकारिक जवाफ',
      saveReplyBtn: 'स्थिति र जवाफ सुरक्षित गर्नुहोस्',
      emptyTickets: 'कुनै सपोर्ट अनुरोध फेला परेन।',
    },
    analyticsTab: {
      title: 'गोपनीयता-सुरक्षित प्लेटफर्म विश्लेषण',
      privacyNotice: 'केवल समग्र संख्या देखाइन्छ। व्यक्तिगत बिरामी वा स्वास्थ्य विवरण कहिल्यै देखाइँदैन।',
      cards: {
        users: 'दर्ता प्रयोगकर्ता',
        verifiedDoctors: 'प्रमाणित डाक्टर',
        hospitals: 'सूचीकृत अस्पताल',
        appointments: 'कुल अपोइन्टमेन्ट',
        completed: 'सम्पन्न परामर्श',
        reminders: 'सक्रिय औषधि तालिका',
        openSupport: 'बाँकी सपोर्ट अनुरोध',
        announcements: 'प्रकाशित सूचना',
      },
    },
    aiConfigTab: {
      title: 'Google Gemini सेटिङ स्थिति',
      subtitle: 'स्वास्थ्य सेतु ले आधिकारिक @google/genai SDK मार्फत Google Gemini मात्र प्रयोग गर्छ। पोर्टल गाइडले सर्भरको GEMINI_API_KEY प्रयोग गर्छ; एआई स्वास्थ्य सहायकले बिरामीको ऐच्छिक सत्र-सीमित कुञ्जी प्रयोग गर्छ।',
      securityNote: 'सबै Gemini अनुरोध सर्भरमै दर सीमा, समय सीमा, कुञ्जी सुरक्षा र चिकित्सा सुरक्षा नियमसहित चल्छन्।',
      providerLabel: 'एआई प्रदायक',
      displayNameLabel: 'सेटिङ नाम',
      modelLabel: 'सक्रिय Gemini मोडेल',
      endpointLabel: 'एन्डपोइन्ट',
      apiKeyLabel: 'सर्भर API कुञ्जी',
      apiKeyHintSaved: 'हालको सर्भर कुञ्जी:',
      enableToggle: 'सर्भर Gemini सक्रिय छ',
      saveBtn: 'सेटिङ सुरक्षित गर्नुहोस्',
      testBtn: 'सर्भर जडान परीक्षण गर्नुहोस्',
      deleteBtn: 'कुञ्जी हटाउनुहोस्',
      envFallbackNote: 'सर्भर environment / Secrets मा GEMINI_API_KEY (र ऐच्छिक AI_DEFAULT_MODEL: gemini-helium वा gemini-3.5-flash-lite) राख्नुहोस्।',
      lastTestLabel: 'अन्तिम जडान परीक्षण',
      encryptionMissingNotice: 'डाटाबेस कुञ्जी इन्क्रिप्सन आवश्यक छैन—GEMINI_API_KEY सर्भर environment मा मात्र सुरक्षित रहन्छ।',
    },
    auditTab: {
      title: 'प्लेटफर्म अडिट लग र सुरक्षा स्थिति',
      subtitle: 'भूमिका परिवर्तन, डाक्टर प्रमाणीकरण, रेकर्ड पहुँच, प्रेसक्रिप्सन र एआई सेटिङ परिवर्तनहरूको लग।',
      filterAll: 'सबै श्रेणी',
      emptyLogs: 'अडिट लग अभिलेख खाली छ।',
      securityChecklistTitle: 'प्रमुख सुरक्षा व्यवस्थाहरू',
      securityChecklistItems: [
        'बिरामी रेकर्ड, प्रेसक्रिप्सन, मातृ सेवा र सन्देशहरूमा कडा Row Level Security लागू छ।',
        'सर्भर कुञ्जीहरू ब्राउजर कोडबाट पूर्ण रूपमा अलग राखिएका छन्।',
        'एआई स्वास्थ्य सहायकमा सुरक्षा अस्वीकरण र १०२ आकस्मिक सन्दर्भ अनिवार्य छ।',
      ],
    },
    integrationsTab: {
      title: 'पूर्वाधार र एकीकरण तयारी अवस्था',
      subtitle: 'Supabase माइग्रेसन, निजी बकेट, WebRTC TURN, वेब पुस VAPID, एआई कुञ्जी र होस्टिङ अवस्थाको प्रत्यक्ष जाँच।',
      refreshBtn: 'स्थिति ताजा पार्नुहोस्',
      testBtn: 'जडान परीक्षण गर्नुहोस्',
      overallReadyLabel: 'उत्पादन तयारी अवस्था',
      readyText: 'सबै आवश्यक सेवाहरू प्रमाणित छन्',
      actionRequiredText: 'मालिकको सेटिङ वा माइग्रेसन अझै बाँकी छ',
      migrationsHeading: 'डाटाबेस माइग्रेसन (0001–0007)',
      bucketsHeading: 'भण्डारण बकेट (१ सार्वजनिक · ४ निजी)',
      statusLabels: {
        configured: 'सेटअप भएको',
        partial: 'आंशिक',
        missing: 'छैन / बाँकी',
        unverified: 'ड्यासबोर्डमा जाँच गर्नुहोस्',
        not_implemented: 'लागू नभएको',
      },
      missingVarsLabel: 'बाँकी विवरण',
      ownerActionLabel: 'अर्को कदम',
      lastCheckedLabel: 'अन्तिम जाँच',
    },
  },
};

export function getPhase8Copy(language: 'en' | 'ne'): Phase8Copy {
  return language === 'ne' ? PHASE8_NE : PHASE8_EN;
}
