export interface Phase5Copy {
  records: {
    eyebrow: string;
    title: string;
    subtitle: string;
    uploadButton: string;
    openMedicines: string;
    searchPlaceholder: string;
    dateFromLabel: string;
    dateToLabel: string;
    clearFilters: string;
    allCategories: string;
    categories: {
      history: string;
      allergy: string;
      prescription: string;
      lab_report: string;
      test_result: string;
      document: string;
      consultation_summary: string;
      previous_visit: string;
      follow_up: string;
    };
    privacyBanner: string;
    schemaPendingNotice: string;
    emptyTitle: string;
    emptyBody: string;
    authorDoctor: string;
    authorPatient: string;
    previewButton: string;
    downloadButton: string;
    downloadCopy: string;
    bookFollowUp: string;
    uploadModalTitle: string;
    titleLabel: string;
    categoryLabel: string;
    dateLabel: string;
    providerLabel: string;
    facilityLabel: string;
    descriptionLabel: string;
    fileLabel: string;
    fileHint: string;
    saveRecord: string;
    followUpsHeading: string;
    summariesHeading: string;
    prescriptionsHeading: string;
    noFollowUps: string;
    noSummaries: string;
    noPrescriptions: string;
  };
  medicines: {
    eyebrow: string;
    title: string;
    subtitle: string;
    boundaryNotice: string;
    tabs: {
      today: string;
      prescriptions: string;
      history: string;
      refills: string;
      settings: string;
    };
    periods: {
      morning: string;
      afternoon: string;
      evening: string;
      custom: string;
    };
    statuses: {
      upcoming: string;
      due: string;
      taken: string;
      skipped: string;
      snoozed: string;
      expired: string;
    };
    actions: {
      taken: string;
      skipped: string;
      snooze: string;
      instructions: string;
      downloadRx: string;
      savePrefs: string;
      requestPermission: string;
      markRefillRequested: string;
      markRefillCompleted: string;
    };
    emptyTodayTitle: string;
    emptyTodayBody: string;
    emptyRxTitle: string;
    emptyRxBody: string;
    emptyHistory: string;
    emptyRefills: string;
    schemaPendingNotice: string;
    instructionsModalTitle: string;
    doctorSourceNote: string;
    deliveryHonestyNote: string;
    prefs: {
      inAppLabel: string;
      pushLabel: string;
      privacyPreviewLabel: string;
      privacyPreviewHelp: string;
      morningTime: string;
      afternoonTime: string;
      eveningTime: string;
      quietStart: string;
      quietEnd: string;
      snoozeMinutes: string;
      refillLeadDays: string;
      permissionLabel: string;
      enablePush: string;
      disablePush: string;
      testPush: string;
      pushServerReady: string;
      pushServerMissing: string;
      activeDevicesLabel: string;
    };
    refillLabels: {
      not_due: string;
      due_soon: string;
      requested: string;
      completed: string;
      pharmacyPlaceholder: string;
      enableReminder: string;
      noEndDate: string;
    };
  };
  clinical: {
    tabLabel: string;
    issueRxHeading: string;
    amendRxHeading: string;
    medicineNameLabel: string;
    instructionsLabel: string;
    frequencyLabel: string;
    durationLabel: string;
    startDateLabel: string;
    endDateLabel: string;
    periodsLabel: string;
    customTimesLabel: string;
    addItem: string;
    removeItem: string;
    generalNotesLabel: string;
    amendReasonLabel: string;
    pharmacyContactLabel: string;
    submitRx: string;
    amendButton: string;
    summaryHeading: string;
    summaryLabel: string;
    recommendationsLabel: string;
    followUpToggle: string;
    followUpDateLabel: string;
    followUpInstructionsLabel: string;
    saveSummary: string;
    notesHeading: string;
    doctorNoteBadge: string;
    patientNoteBadge: string;
    addNotePlaceholder: string;
    saveNote: string;
    noNotes: string;
    downloadSummary: string;
  };
}

export const PHASE5_EN: Phase5Copy = {
  records: {
    eyebrow: 'Private Medical Records',
    title: 'Medical Records & Visit History',
    subtitle:
      'Organize medical history, allergies, doctor-issued prescriptions, lab reports, test results, consultation summaries, and follow-up recommendations in one private vault.',
    uploadButton: 'Upload Record',
    openMedicines: 'My Medicines',
    searchPlaceholder: 'Search title, provider, facility, tags, or filename...',
    dateFromLabel: 'From date',
    dateToLabel: 'To date',
    clearFilters: 'Clear filters',
    allCategories: 'All',
    categories: {
      history: 'Medical History',
      allergy: 'Allergies',
      prescription: 'Prescriptions',
      lab_report: 'Lab Reports',
      test_result: 'Test Results',
      document: 'Documents',
      consultation_summary: 'Visit Summaries',
      previous_visit: 'Previous Visits',
      follow_up: 'Follow-ups',
    },
    privacyBanner:
      'All medical documents are stored in private encrypted Supabase Storage. Public URLs are never generated; access uses short-lived signed links logged to your audit history.',
    schemaPendingNotice:
      'Phase 5 medical records and prescription tables are not initialized on the connected database yet. Apply migration 0004_phase5_records_prescriptions_medications.sql to enable private storage and live persistence.',
    emptyTitle: 'No medical records uploaded yet',
    emptyBody:
      'SwasthyaSetu never inserts fabricated medical histories, lab results, or prescriptions. Upload an authentic document or wait for an authorized doctor to issue a visit summary or prescription.',
    authorDoctor: 'Doctor-authored',
    authorPatient: 'Patient-added',
    previewButton: 'Preview',
    downloadButton: 'Download',
    downloadCopy: 'Download copy',
    bookFollowUp: 'Book Follow-Up',
    uploadModalTitle: 'Upload Private Medical Record',
    titleLabel: 'Record title',
    categoryLabel: 'Category',
    dateLabel: 'Record date',
    providerLabel: 'Doctor / Provider (optional)',
    facilityLabel: 'Hospital / Lab (optional)',
    descriptionLabel: 'Notes or context (optional)',
    fileLabel: 'Supporting document (PDF, JPEG, PNG, WebP)',
    fileHint: 'Max 15 MB. Stored strictly privately — never public.',
    saveRecord: 'Save Record Privately',
    followUpsHeading: 'Pending & Past Follow-Ups',
    summariesHeading: 'After-Visit Summaries',
    prescriptionsHeading: 'Doctor-Issued Prescriptions',
    noFollowUps: 'No follow-up tasks recorded yet.',
    noSummaries: 'No doctor-authored visit summaries yet.',
    noPrescriptions: 'No doctor-issued prescriptions recorded yet.',
  },
  medicines: {
    eyebrow: 'Medication Management & Reminders',
    title: 'My Medicines & Daily Schedule',
    subtitle:
      'View active doctor-issued prescriptions, follow clinician-provided instructions, confirm reminders, track refills, and control notification privacy.',
    boundaryNotice:
      'All prescriptions and dosing instructions come strictly from authorized verified doctors. Neither patients nor automated assistants can alter a prescription, infer dosage, or change frequency.',
    tabs: {
      today: "Today's Schedule",
      prescriptions: 'Current Prescriptions',
      history: 'Reminder History',
      refills: 'Refill Tracking',
      settings: 'Reminder Settings',
    },
    periods: {
      morning: 'Morning',
      afternoon: 'Afternoon',
      evening: 'Evening',
      custom: 'Custom Times',
    },
    statuses: {
      upcoming: 'Upcoming',
      due: 'Due',
      taken: 'Taken',
      skipped: 'Skipped',
      snoozed: 'Snoozed',
      expired: 'Expired',
    },
    actions: {
      taken: 'Taken',
      skipped: 'Skipped',
      snooze: 'Snooze',
      instructions: 'View Instructions',
      downloadRx: 'Download Copy',
      savePrefs: 'Save Reminder Preferences',
      requestPermission: 'Enable Browser Notifications',
      markRefillRequested: 'Mark Refill Requested',
      markRefillCompleted: 'Mark Refilled',
    },
    emptyTodayTitle: 'No medications scheduled for today',
    emptyTodayBody:
      'When an authorized doctor issues an active prescription with morning, afternoon, evening, or custom reminder times, your daily schedule appears here automatically.',
    emptyRxTitle: 'No prescriptions issued yet',
    emptyRxBody:
      'Prescriptions can only be issued by a verified SwasthyaSetu doctor linked to your consultation. History is permanently preserved when amended or replaced.',
    emptyHistory: 'No reminder actions logged yet.',
    emptyRefills: 'No active prescriptions with end dates to track for refills yet.',
    schemaPendingNotice:
      'Phase 5 medication, prescription, and reminder tables are not initialized on the connected database yet. Apply migration 0004_phase5_records_prescriptions_medications.sql to enable live schedules.',
    instructionsModalTitle: 'Doctor-Provided Instructions',
    doctorSourceNote: 'Source: Authorized doctor-issued prescription (read-only).',
    deliveryHonestyNote:
      'Honest delivery note: Browser notifications only display when permission is granted and supported by your device. True background push when this tab is closed requires server-side VAPID scheduling (Supabase Edge Function + cron). SwasthyaSetu never marks a notification delivered unless delivery is confirmed.',
    prefs: {
      inAppLabel: 'In-app medication reminders',
      pushLabel: 'Optional browser push notifications',
      privacyPreviewLabel: 'Hide medicine names in lock-screen push previews',
      privacyPreviewHelp:
        'Recommended for privacy. Shows a neutral reminder prompt without exposing prescription details.',
      morningTime: 'Morning default (NPT)',
      afternoonTime: 'Afternoon default (NPT)',
      eveningTime: 'Evening default (NPT)',
      quietStart: 'Quiet hours start (optional)',
      quietEnd: 'Quiet hours end (optional)',
      snoozeMinutes: 'Snooze duration (minutes)',
      refillLeadDays: 'Refill reminder lead days',
      permissionLabel: 'Browser permission status',
      enablePush: 'Enable Push Notifications',
      disablePush: 'Disable Push',
      testPush: 'Send Test Push',
      pushServerReady: 'Background VAPID Web Push is configured on the server.',
      pushServerMissing:
        'Browser alerts work while this tab is open; closed-tab background push requires VAPID keys configured on the server.',
      activeDevicesLabel: 'Active device subscriptions',
    },
    refillLabels: {
      not_due: 'Not due yet',
      due_soon: 'Due soon',
      requested: 'Requested',
      completed: 'Completed',
      pharmacyPlaceholder: 'Preferred pharmacy phone or note (optional)',
      enableReminder: 'Enable refill reminder',
      noEndDate: 'No prescription end date set by doctor.',
    },
  },
  clinical: {
    tabLabel: 'Prescriptions & Summaries',
    issueRxHeading: 'Issue Authorized Prescription',
    amendRxHeading: 'Amend / Replace Prescription',
    medicineNameLabel: 'Medicine name',
    instructionsLabel: 'Doctor-entered instructions (required)',
    frequencyLabel: 'Frequency (doctor-entered, e.g., Twice daily after food)',
    durationLabel: 'Duration (days, optional)',
    startDateLabel: 'Start date',
    endDateLabel: 'End date (optional)',
    periodsLabel: 'Schedule periods',
    customTimesLabel: 'Custom times (comma-separated HH:MM, optional)',
    addItem: 'Add Medicine',
    removeItem: 'Remove',
    generalNotesLabel: 'General prescription notes (optional)',
    amendReasonLabel: 'Reason for amendment / replacement (required for amendment)',
    pharmacyContactLabel: 'Suggested pharmacy contact (optional)',
    submitRx: 'Issue Prescription',
    amendButton: 'Amend / Replace',
    summaryHeading: 'After-Visit Summary',
    summaryLabel: 'Doctor-authored consultation summary',
    recommendationsLabel: 'Recommendations (optional)',
    followUpToggle: 'Recommend a follow-up visit',
    followUpDateLabel: 'Suggested follow-up date',
    followUpInstructionsLabel: 'Follow-up instructions',
    saveSummary: 'Save Visit Summary',
    notesHeading: 'Consultation Notes (Separated by Author)',
    doctorNoteBadge: 'Doctor Clinical Note',
    patientNoteBadge: 'Patient Personal Note',
    addNotePlaceholder: 'Write a clear note...',
    saveNote: 'Add Note',
    noNotes: 'No notes added for this consultation yet.',
    downloadSummary: 'Download Summary',
  },
};

export const PHASE5_NE: Phase5Copy = {
  records: {
    eyebrow: 'निजी मेडिकल रेकर्ड',
    title: 'मेडिकल रेकर्ड र परामर्श इतिहास',
    subtitle:
      'तपाईंको स्वास्थ्य इतिहास, एलर्जी, डाक्टरको प्रेस्क्रिप्सन, ल्याब रिपोर्ट, परीक्षण नतिजा, परामर्श सारांश र फलो-अप सुझावहरू सुरक्षित रूपमा राख्नुहोस्।',
    uploadButton: 'रेकर्ड अपलोड गर्नुहोस्',
    openMedicines: 'मेरा औषधिहरू',
    searchPlaceholder: 'शीर्षक, डाक्टर, संस्था, ट्याग वा फाइल नाम खोज्नुहोस्...',
    dateFromLabel: 'सुरु मिति',
    dateToLabel: 'अन्तिम मिति',
    clearFilters: 'फिल्टर हटाउनुहोस्',
    allCategories: 'सबै',
    categories: {
      history: 'स्वास्थ्य इतिहास',
      allergy: 'एलर्जी',
      prescription: 'प्रेस्क्रिप्सन',
      lab_report: 'ल्याब रिपोर्ट',
      test_result: 'परीक्षण नतिजा',
      document: 'कागजातहरू',
      consultation_summary: 'परामर्श सारांश',
      previous_visit: 'अघिल्ला भ्रमण',
      follow_up: 'फलो-अप',
    },
    privacyBanner:
      'सबै मेडिकल कागजातहरू निजी इन्क्रिप्टेड Supabase Storage मा सुरक्षित रहन्छन्। सार्वजनिक URL कहिल्यै बनाइँदैन; पहुँच छोटो अवधिको साइन गरिएको लिङ्कमार्फत मात्र हुन्छ।',
    schemaPendingNotice:
      'जडान गरिएको डाटाबेसमा चरण ५ का मेडिकल रेकर्ड र प्रेस्क्रिप्सन तालिकाहरू अझै सेटअप भएका छैनन्। प्रत्यक्ष भण्डारणका लागि 0004_phase5_records_prescriptions_medications.sql माइग्रेसन चलाउनुहोस्।',
    emptyTitle: 'अहिले कुनै मेडिकल रेकर्ड अपलोड गरिएको छैन',
    emptyBody:
      'स्वास्थ्य सेतु ले काल्पनिक स्वास्थ्य इतिहास वा ल्याब रिपोर्ट कहिल्यै राख्दैन। आधिकारिक कागजात अपलोड गर्नुहोस् वा प्रमाणित डाक्टरको सारांश पर्खनुहोस्।',
    authorDoctor: 'डाक्टरद्वारा लिखित',
    authorPatient: 'बिरामीद्वारा थपिएको',
    previewButton: 'हेर्नुहोस्',
    downloadButton: 'डाउनलोड',
    downloadCopy: 'प्रतिलिपि डाउनलोड',
    bookFollowUp: 'फलो-अप बुक गर्नुहोस्',
    uploadModalTitle: 'निजी मेडिकल रेकर्ड अपलोड गर्नुहोस्',
    titleLabel: 'रेकर्ड शीर्षक',
    categoryLabel: 'श्रेणी',
    dateLabel: 'रेकर्ड मिति',
    providerLabel: 'डाक्टर / प्रदायक (ऐच्छिक)',
    facilityLabel: 'अस्पताल / ल्याब (ऐच्छिक)',
    descriptionLabel: 'टिप्पणी (ऐच्छिक)',
    fileLabel: 'कागजात (PDF, JPEG, PNG, WebP)',
    fileHint: 'अधिकतम १५ MB। पूर्ण रूपमा निजी भण्डारण।',
    saveRecord: 'निजी रूपमा सुरक्षित गर्नुहोस्',
    followUpsHeading: 'बाँकी र अघिल्ला फलो-अपहरू',
    summariesHeading: 'परामर्श पछिका सारांशहरू',
    prescriptionsHeading: 'डाक्टरद्वारा जारी प्रेस्क्रिप्सन',
    noFollowUps: 'अहिले कुनै फलो-अप कार्य छैन।',
    noSummaries: 'अहिले कुनै डाक्टर लिखित सारांश छैन।',
    noPrescriptions: 'अहिले कुनै डाक्टर लिखित प्रेस्क्रिप्सन छैन।',
  },
  medicines: {
    eyebrow: 'औषधि व्यवस्थापन र रिमाइन्डर',
    title: 'मेरा औषधि र दैनिक तालिका',
    subtitle:
      'प्रमाणित डाक्टरको प्रेस्क्रिप्सन, निर्देशन, दैनिक रिमाइन्डर, रिफिल अवस्था र सूचना गोपनीयता यहाँबाट व्यवस्थापन गर्नुहोस्।',
    boundaryNotice:
      'सबै प्रेस्क्रिप्सन र निर्देशन अधिकृत प्रमाणित डाक्टरबाट मात्र आउँछन्। बिरामी वा स्वचालित सहायकले डोज परिवर्तन गर्न वा प्रेस्क्रिप्सन सच्याउन सक्दैनन्।',
    tabs: {
      today: 'आजको तालिका',
      prescriptions: 'हालका प्रेस्क्रिप्सन',
      history: 'रिमाइन्डर इतिहास',
      refills: 'रिफिल ट्र्याकिङ',
      settings: 'रिमाइन्डर सेटिङ',
    },
    periods: {
      morning: 'बिहान',
      afternoon: 'दिउँसो',
      evening: 'बेलुका',
      custom: 'अनुकूल समय',
    },
    statuses: {
      upcoming: 'आउँदैछ',
      due: 'समय भयो',
      taken: 'खाइसकियो',
      skipped: 'छोडिएको',
      snoozed: 'पछि सारिएको',
      expired: 'म्याद सकिएको',
    },
    actions: {
      taken: 'खाइसकियो',
      skipped: 'छोडियो',
      snooze: 'पछि सार्नुहोस्',
      instructions: 'निर्देशन हेर्नुहोस्',
      downloadRx: 'प्रतिलिपि डाउनलोड',
      savePrefs: 'सेटिङ सुरक्षित गर्नुहोस्',
      requestPermission: 'ब्राउजर सूचना सक्षम गर्नुहोस्',
      markRefillRequested: 'रिफिल अनुरोध गरियो',
      markRefillCompleted: 'रिफिल सम्पन्न',
    },
    emptyTodayTitle: 'आजका लागि कुनै औषधि तालिका छैन',
    emptyTodayBody:
      'अधिकृत डाक्टरले बिहान, दिउँसो, बेलुका वा अनुकूल समयसहितको प्रेस्क्रिप्सन जारी गरेपछि तपाईंको दैनिक तालिका यहाँ स्वतः देखिन्छ।',
    emptyRxTitle: 'अहिले कुनै प्रेस्क्रिप्सन जारी गरिएको छैन',
    emptyRxBody:
      'प्रमाणित डाक्टरले मात्र प्रेस्क्रिप्सन जारी गर्न सक्छन्। संशोधन गर्दा पुरानो इतिहास सुरक्षित रहन्छ।',
    emptyHistory: 'अहिले कुनै रिमाइन्डर इतिहास छैन।',
    emptyRefills: 'रिफिल ट्र्याक गर्न मिल्ने अन्तिम मिति सहितको सक्रिय प्रेस्क्रिप्सन छैन।',
    schemaPendingNotice:
      'जडान गरिएको डाटाबेसमा चरण ५ का औषधि र रिमाइन्डर तालिकाहरू अझै सेटअप भएका छैनन्। प्रत्यक्ष तालिकाका लागि 0004_phase5_records_prescriptions_medications.sql माइग्रेसन चलाउनुहोस्।',
    instructionsModalTitle: 'डाक्टरको निर्देशन',
    doctorSourceNote: 'स्रोत: अधिकृत डाक्टरको प्रेस्क्रिप्सन (पढ्न मात्र मिल्ने)।',
    deliveryHonestyNote:
      'सूचना सीमाबारे स्पष्ट जानकारी: ब्राउजर सूचना अनुमति दिएमा मात्र देखिन्छ। ट्याब बन्द हुँदा पृष्ठभूमि पुस सूचना पठाउन सर्भर-साइड VAPID तालिका आवश्यक हुन्छ। पुष्टि नभएसम्म सूचना डेलिभर भएको दाबी गरिँदैन।',
    prefs: {
      inAppLabel: 'एप भित्रको औषधि रिमाइन्डर',
      pushLabel: 'ऐच्छिक ब्राउजर पुस सूचना',
      privacyPreviewLabel: 'लक-स्क्रिन सूचनामा औषधिको नाम लुकाउनुहोस्',
      privacyPreviewHelp:
        'गोपनीयताका लागि सिफारिस गरिएको। औषधि विवरण नदेखाई सामान्य सूचना मात्र पठाउँछ।',
      morningTime: 'बिहानको समय (NPT)',
      afternoonTime: 'दिउँसोको समय (NPT)',
      eveningTime: 'बेलुकाको समय (NPT)',
      quietStart: 'शान्त समय सुरु (ऐच्छिक)',
      quietEnd: 'शान्त समय अन्त्य (ऐच्छिक)',
      snoozeMinutes: 'स्नुज अवधि (मिनेट)',
      refillLeadDays: 'रिफिल रिमाइन्डर अघिका दिन',
      permissionLabel: 'ब्राउजर अनुमति स्थिति',
      enablePush: 'पुस सूचना सक्रिय गर्नुहोस्',
      disablePush: 'पुस बन्द गर्नुहोस्',
      testPush: 'परीक्षण पुस पठाउनुहोस्',
      pushServerReady: 'सर्भरमा पृष्ठभूमि VAPID वेब पुस सक्रिय छ।',
      pushServerMissing:
        'यो ट्याब खुला हुँदा ब्राउजर सूचना चल्छ; ट्याब बन्द हुँदा पठाउन सर्भरमा VAPID कुञ्जी आवश्यक छ।',
      activeDevicesLabel: 'सक्रिय डिभाइस सदस्यता',
    },
    refillLabels: {
      not_due: 'अहिले बेला भएको छैन',
      due_soon: 'चाँडै रिफिल आवश्यक',
      requested: 'अनुरोध गरियो',
      completed: 'सम्पन्न',
      pharmacyPlaceholder: 'फार्मेसी फोन वा टिप्पणी (ऐच्छिक)',
      enableReminder: 'रिफिल रिमाइन्डर सक्षम गर्नुहोस्',
      noEndDate: 'डाक्टरले अन्तिम मिति तोक्नुभएको छैन।',
    },
  },
  clinical: {
    tabLabel: 'प्रेस्क्रिप्सन र सारांश',
    issueRxHeading: 'अधिकृत प्रेस्क्रिप्सन जारी गर्नुहोस्',
    amendRxHeading: 'प्रेस्क्रिप्सन संशोधन / प्रतिस्थापन',
    medicineNameLabel: 'औषधिको नाम',
    instructionsLabel: 'डाक्टरको निर्देशन (अनिवार्य)',
    frequencyLabel: 'कति पटक खाने (डाक्टरद्वारा लिखित)',
    durationLabel: 'अवधि (दिन, ऐच्छिक)',
    startDateLabel: 'सुरु मिति',
    endDateLabel: 'अन्तिम मिति (ऐच्छिक)',
    periodsLabel: 'तालिका समय',
    customTimesLabel: 'अनुकूल समय (HH:MM, ऐच्छिक)',
    addItem: 'औषधि थप्नुहोस्',
    removeItem: 'हटाउनुहोस्',
    generalNotesLabel: 'सामान्य टिप्पणी (ऐच्छिक)',
    amendReasonLabel: 'संशोधनको कारण',
    pharmacyContactLabel: 'फार्मेसी सम्पर्क (ऐच्छिक)',
    submitRx: 'प्रेस्क्रिप्सन जारी गर्नुहोस्',
    amendButton: 'संशोधन / प्रतिस्थापन',
    summaryHeading: 'परामर्श पछिको सारांश',
    summaryLabel: 'डाक्टर लिखित परामर्श सारांश',
    recommendationsLabel: 'सुझावहरू (ऐच्छिक)',
    followUpToggle: 'फलो-अप सिफारिस गर्नुहोस्',
    followUpDateLabel: 'सुझाव गरिएको फलो-अप मिति',
    followUpInstructionsLabel: 'फलो-अप निर्देशन',
    saveSummary: 'सारांश सुरक्षित गर्नुहोस्',
    notesHeading: 'परामर्श टिप्पणीहरू (लेखक अनुसार छुट्याइएको)',
    doctorNoteBadge: 'डाक्टरको क्लिनिकल टिप्पणी',
    patientNoteBadge: 'बिरामीको व्यक्तिगत टिप्पणी',
    addNotePlaceholder: 'स्पष्ट टिप्पणी लेख्नुहोस्...',
    saveNote: 'टिप्पणी थप्नुहोस्',
    noNotes: 'अहिले कुनै टिप्पणी थपिएको छैन।',
    downloadSummary: 'सारांश डाउनलोड गर्नुहोस्',
  },
};

export function getPhase5Copy(language: 'en' | 'ne'): Phase5Copy {
  return language === 'ne' ? PHASE5_NE : PHASE5_EN;
}
