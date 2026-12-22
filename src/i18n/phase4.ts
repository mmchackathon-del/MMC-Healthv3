export interface Phase4Copy {
  directory: {
    eyebrow: string;
    title: string;
    subtitle: string;
    searchLabel: string;
    searchPlaceholder: string;
    specializationLabel: string;
    hospitalLabel: string;
    locationLabel: string;
    methodLabel: string;
    allOption: string;
    methodInPerson: string;
    methodRemote: string;
    availableOnlyLabel: string;
    clearFilters: string;
    verifiedBadge: string;
    viewProfile: string;
    bookShortcut: string;
    feePrefix: string;
    feeUnavailable: string;
    emptyTitle: string;
    emptyBody: string;
    emptyFilteredBody: string;
    schemaPendingNotice: string;
    doctorRegisterCta: string;
    myAppointmentsCta: string;
    resultsCount: string;
  };
  profile: {
    backToDirectory: string;
    notFoundTitle: string;
    notFoundBody: string;
    verifiedBadge: string;
    notVerifiedNotice: string;
    qualificationsHeading: string;
    registrationHeading: string;
    affiliationHeading: string;
    bioHeading: string;
    methodsHeading: string;
    instructionsHeading: string;
    unavailable: string;
    feeLabel: string;
    languagesLabel: string;
    bookingHeading: string;
    bookingTimezoneNote: string;
    selectDateLabel: string;
    selectMethodLabel: string;
    selectSlotLabel: string;
    noSlotsForDate: string;
    occupiedLabel: string;
    pastLabel: string;
    remotePhase7Notice: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    questionsLabel: string;
    questionsPlaceholder: string;
    confirmBookingCta: string;
    confirmModalTitle: string;
    confirmModalBody: string;
    signInToBook: string;
    bookingSuccessTitle: string;
    bookingSuccessBody: string;
  };
  appointments: {
    eyebrow: string;
    title: string;
    subtitle: string;
    upcomingTab: string;
    pastTab: string;
    statusFilterLabel: string;
    allStatuses: string;
    findDoctorsCta: string;
    emptyTitle: string;
    emptyBody: string;
    viewDetails: string;
    cancelButton: string;
    rescheduleButton: string;
    acceptButton: string;
    rejectButton: string;
    completeButton: string;
    notificationsHeading: string;
    notificationsEmpty: string;
    markRead: string;
    remoteNotice: string;
    detailTitle: string;
    backToList: string;
    preparationHeading: string;
    questionsLabel: string;
    saveQuestions: string;
    documentsHeading: string;
    uploadDocument: string;
    documentHint: string;
    noDocuments: string;
    viewFile: string;
    medicalRecordsNote: string;
    historyHeading: string;
    followUpHeading: string;
    followUpRequiredLabel: string;
    followUpDateLabel: string;
    followUpInstructionsLabel: string;
    saveFollowUp: string;
    cancelModalTitle: string;
    cancelReasonLabel: string;
    confirmCancel: string;
    rescheduleModalTitle: string;
    confirmReschedule: string;
    statusLabels: {
      pending: string;
      confirmed: string;
      rejected: string;
      cancelled: string;
      completed: string;
      rescheduled: string;
    };
  };
  doctorWorkspace: {
    tabOverview: string;
    tabRequests: string;
    tabAvailability: string;
    tabCredentials: string;
    availabilityHeading: string;
    availabilityNote: string;
    entryTypeLabel: string;
    typeRecurring: string;
    typeOneTime: string;
    typeException: string;
    typeBreak: string;
    dayLabel: string;
    dateLabel: string;
    startTimeLabel: string;
    endTimeLabel: string;
    durationLabel: string;
    addRuleButton: string;
    existingRulesHeading: string;
    noRules: string;
    removeButton: string;
    credentialsHeading: string;
    credentialsNote: string;
    credTypeLabel: string;
    credTitleLabel: string;
    credAuthorityLabel: string;
    credNumberLabel: string;
    credFileLabel: string;
    submitCredential: string;
    noCredentials: string;
    requestsHeading: string;
    noRequests: string;
  };
  adminDoctors: {
    title: string;
    subtitle: string;
    filterAll: string;
    emptyList: string;
    notesLabel: string;
    notesPlaceholder: string;
    markUnderReview: string;
    verifyButton: string;
    requestInfoButton: string;
    rejectButton: string;
    suspendButton: string;
    credentialsHeading: string;
    noCredentials: string;
    openDocument: string;
    statusLabels: {
      pending: string;
      under_review: string;
      verified: string;
      rejected: string;
      suspended: string;
    };
  };
}

export const PHASE4_EN: Phase4Copy = {
  directory: {
    eyebrow: 'Doctor Directory · Verified Clinicians',
    title: 'Find Verified Doctors Across Nepal',
    subtitle:
      'Search licensed practitioners by name, specialization, hospital affiliation, location, and consultation method. Only admin-verified doctors appear here and can accept bookings.',
    searchLabel: 'Search doctors',
    searchPlaceholder: 'Name, specialization, qualification, or hospital...',
    specializationLabel: 'Specialization',
    hospitalLabel: 'Hospital / Clinic',
    locationLabel: 'Location (Province / District)',
    methodLabel: 'Consultation type',
    allOption: 'All',
    methodInPerson: 'In-person consultation',
    methodRemote: 'Remote consultation (video calls in Phase 7)',
    availableOnlyLabel: 'Available status only',
    clearFilters: 'Clear filters',
    verifiedBadge: 'Verified Doctor',
    viewProfile: 'View Profile & Slots',
    bookShortcut: 'Book Appointment',
    feePrefix: 'NPR',
    feeUnavailable: 'Consultation fee not listed',
    emptyTitle: 'No verified doctors listed yet',
    emptyBody:
      'SwasthyaSetu only displays doctors whose professional credentials and licenses have been verified by an authorized administrator. No fabricated doctors or licenses are shown.',
    emptyFilteredBody:
      'No verified doctors matched your selected filters. Try clearing one or more filters.',
    schemaPendingNotice:
      'The Phase 4 doctor directory and appointment tables are not initialized on the connected database yet. Apply migration 0003_phase4_doctors_appointments.sql to enable live verification, schedules, and booking.',
    doctorRegisterCta: 'Doctor Registration',
    myAppointmentsCta: 'My Appointments',
    resultsCount: 'verified doctors',
  },
  profile: {
    backToDirectory: 'Back to Doctor Directory',
    notFoundTitle: 'Doctor profile not found',
    notFoundBody:
      'This practitioner profile does not exist or has not completed administrator verification yet.',
    verifiedBadge: 'Admin-Verified Clinician',
    notVerifiedNotice:
      'This doctor account is not currently verified and cannot accept patient appointments.',
    qualificationsHeading: 'Qualifications',
    registrationHeading: 'Professional Registration / License',
    affiliationHeading: 'Hospital Affiliation',
    bioHeading: 'Professional Introduction',
    methodsHeading: 'Consultation Methods',
    instructionsHeading: 'Consultation Instructions',
    unavailable: 'Not provided',
    feeLabel: 'Consultation fee',
    languagesLabel: 'Spoken languages',
    bookingHeading: 'Check Availability & Book Appointment',
    bookingTimezoneNote: 'All times are shown in Nepal Standard Time (Asia/Kathmandu, UTC+05:45).',
    selectDateLabel: 'Select date',
    selectMethodLabel: 'Appointment type',
    selectSlotLabel: 'Select an available slot',
    noSlotsForDate: 'No available consultation slots on this date.',
    occupiedLabel: 'Booked',
    pastLabel: 'Past',
    remotePhase7Notice:
      'Remote video calling launches in Phase 7. You may request a remote slot now, but no live call button is active yet.',
    reasonLabel: 'Reason for visit (optional)',
    reasonPlaceholder: 'Briefly describe what you would like to discuss...',
    questionsLabel: 'Questions for the doctor (optional)',
    questionsPlaceholder: 'List symptoms, medicines, or questions to prepare...',
    confirmBookingCta: 'Review & Request Appointment',
    confirmModalTitle: 'Confirm appointment request',
    confirmModalBody:
      'Your request will be checked atomically against double-booking rules and sent to the doctor for confirmation.',
    signInToBook: 'Sign in as a patient to request an appointment.',
    bookingSuccessTitle: 'Appointment requested',
    bookingSuccessBody: 'Your request has been saved and the doctor has been notified.',
  },
  appointments: {
    eyebrow: 'Care Coordination · Asia/Kathmandu (NPT)',
    title: 'Appointments',
    subtitle:
      'Track upcoming requests, past visits, consultation preparation notes, private supporting documents, and follow-up instructions.',
    upcomingTab: 'Upcoming',
    pastTab: 'History',
    statusFilterLabel: 'Status',
    allStatuses: 'All statuses',
    findDoctorsCta: 'Find Doctors',
    emptyTitle: 'No appointments found',
    emptyBody: 'Verified appointment bookings and requests will appear here once scheduled.',
    viewDetails: 'Prepare / Details',
    cancelButton: 'Cancel',
    rescheduleButton: 'Reschedule',
    acceptButton: 'Accept',
    rejectButton: 'Reject',
    completeButton: 'Mark Completed',
    notificationsHeading: 'Appointment Notifications',
    notificationsEmpty: 'No recent appointment or verification notifications.',
    markRead: 'Mark read',
    remoteNotice:
      'Remote consultation calling will use the communication system introduced in Phase 7. No video call button is enabled yet.',
    detailTitle: 'Appointment Preparation & Details',
    backToList: 'Back to Appointments',
    preparationHeading: 'Questions for Your Doctor',
    questionsLabel: 'Notes or questions to bring to the consultation',
    saveQuestions: 'Save Notes',
    documentsHeading: 'Authorized Supporting Documents',
    uploadDocument: 'Upload Document',
    documentHint: 'Private bucket (PDF, JPEG, PNG, WebP · max 10 MB). Accessible only to appointment participants.',
    noDocuments: 'No supporting documents uploaded yet.',
    viewFile: 'Open Private File',
    medicalRecordsNote:
      'Full linked medical record browsing and prescription continuity expand in Phase 5.',
    historyHeading: 'Status History',
    followUpHeading: 'Follow-Up Plan (Phase 5 Preview)',
    followUpRequiredLabel: 'Follow-up consultation recommended',
    followUpDateLabel: 'Recommended follow-up date',
    followUpInstructionsLabel: 'Doctor instructions for follow-up',
    saveFollowUp: 'Save Follow-Up Plan',
    cancelModalTitle: 'Cancel appointment?',
    cancelReasonLabel: 'Reason for cancellation (optional)',
    confirmCancel: 'Confirm Cancellation',
    rescheduleModalTitle: 'Reschedule appointment',
    confirmReschedule: 'Confirm New Slot',
    statusLabels: {
      pending: 'Pending',
      confirmed: 'Confirmed',
      rejected: 'Rejected',
      cancelled: 'Cancelled',
      completed: 'Completed',
      rescheduled: 'Rescheduled',
    },
  },
  doctorWorkspace: {
    tabOverview: 'Overview',
    tabRequests: 'Appointments & Requests',
    tabAvailability: 'Availability Schedule',
    tabCredentials: 'Credentials & Verification',
    availabilityHeading: 'Manage Working Hours & Availability (Asia/Kathmandu)',
    availabilityNote:
      'Add recurring weekly hours, one-time consultation windows, breaks, or unavailable dates. Bookings outside these windows or overlapping breaks are blocked at the database level.',
    entryTypeLabel: 'Schedule rule type',
    typeRecurring: 'Recurring weekly hours',
    typeOneTime: 'One-time extra window',
    typeException: 'Unavailable date / time exception',
    typeBreak: 'Break window',
    dayLabel: 'Weekday',
    dateLabel: 'Specific date',
    startTimeLabel: 'Start time (NPT)',
    endTimeLabel: 'End time (NPT)',
    durationLabel: 'Slot duration (minutes)',
    addRuleButton: 'Add Schedule Rule',
    existingRulesHeading: 'Active Schedule Rules',
    noRules: 'No availability rules added yet. Patients cannot book until working hours are configured.',
    removeButton: 'Remove',
    credentialsHeading: 'Credentials & Supporting Documents',
    credentialsNote:
      'Upload licenses, degrees, and affiliation proofs to a private encrypted bucket visible only to you and authorized administrators.',
    credTypeLabel: 'Credential type',
    credTitleLabel: 'Document title',
    credAuthorityLabel: 'Issuing council / institution',
    credNumberLabel: 'License / registration number',
    credFileLabel: 'Attach proof (PDF/JPEG/PNG/WebP · max 5 MB)',
    submitCredential: 'Submit Credential',
    noCredentials: 'No credential documents submitted yet.',
    requestsHeading: 'Incoming Requests & Upcoming Visits',
    noRequests: 'No patient appointment requests yet.',
  },
  adminDoctors: {
    title: 'Doctor Verification Queue',
    subtitle:
      'Inspect submitted doctor credentials and private documents before granting verified privileges, requesting more information, rejecting, or suspending access.',
    filterAll: 'All statuses',
    emptyList: 'No doctor profiles available yet.',
    notesLabel: 'Review note / explanation',
    notesPlaceholder: 'Document your verification rationale or requested follow-up...',
    markUnderReview: 'Mark Under Review',
    verifyButton: 'Verify Doctor',
    requestInfoButton: 'Request Info',
    rejectButton: 'Reject',
    suspendButton: 'Suspend',
    credentialsHeading: 'Submitted Credentials',
    noCredentials: 'No supporting documents uploaded by this doctor.',
    openDocument: 'Inspect File',
    statusLabels: {
      pending: 'Pending',
      under_review: 'Under Review',
      verified: 'Verified',
      rejected: 'Rejected',
      suspended: 'Suspended',
    },
  },
};

export const PHASE4_NE: Phase4Copy = {
  directory: {
    eyebrow: 'डाक्टर निर्देशिका · प्रमाणित चिकित्सकहरू',
    title: 'नेपालभरका प्रमाणित डाक्टरहरू खोज्नुहोस्',
    subtitle:
      'नाम, विशेषज्ञता, अस्पताल, स्थान र परामर्श विधिअनुसार दर्ता चिकित्सक खोज्नुहोस्। प्रशासकद्वारा प्रमाणित डाक्टरहरू मात्र यहाँ देखिन्छन् र अपोइन्टमेन्ट स्वीकार गर्न सक्छन्।',
    searchLabel: 'डाक्टर खोज्नुहोस्',
    searchPlaceholder: 'नाम, विशेषज्ञता, योग्यता वा अस्पताल...',
    specializationLabel: 'विशेषज्ञता',
    hospitalLabel: 'अस्पताल / क्लिनिक',
    locationLabel: 'स्थान (प्रदेश / जिल्ला)',
    methodLabel: 'परामर्श विधि',
    allOption: 'सबै',
    methodInPerson: 'प्रत्यक्ष परामर्श',
    methodRemote: 'अनलाइन परामर्श (भिडियो कल चरण ७ मा)',
    availableOnlyLabel: 'उपलब्ध स्थिति मात्र',
    clearFilters: 'फिल्टर हटाउनुहोस्',
    verifiedBadge: 'प्रमाणित डाक्टर',
    viewProfile: 'प्रोफाइल र समय हेर्नुहोस्',
    bookShortcut: 'अपोइन्टमेन्ट बुक गर्नुहोस्',
    feePrefix: 'रु.',
    feeUnavailable: 'परामर्श शुल्क उल्लेख गरिएको छैन',
    emptyTitle: 'अहिले कुनै प्रमाणित डाक्टर सूचीबद्ध छैनन्',
    emptyBody:
      'स्वास्थ्य सेतु ले अधिकृत प्रशासकद्वारा प्रमाणित गरिएका डाक्टरहरू मात्र देखाउँछ। काल्पनिक डाक्टर वा नक्कली लाइसेन्स कहिल्यै राखिँदैन।',
    emptyFilteredBody:
      'छानिएका फिल्टरअनुसार कुनै प्रमाणित डाक्टर भेटिएन। कृपया फिल्टर हटाएर पुनः प्रयास गर्नुहोस्।',
    schemaPendingNotice:
      'जडान गरिएको Supabase डाटाबेसमा चरण ४ डाक्टर तथा अपोइन्टमेन्ट तालिकाहरू अझै सेटअप भएका छैनन्। प्रत्यक्ष बुकिङ र प्रमाणीकरणका लागि 0003_phase4_doctors_appointments.sql माइग्रेसन चलाउनुहोस्।',
    doctorRegisterCta: 'डाक्टर दर्ता',
    myAppointmentsCta: 'मेरा अपोइन्टमेन्टहरू',
    resultsCount: 'प्रमाणित डाक्टरहरू',
  },
  profile: {
    backToDirectory: 'डाक्टर निर्देशिकामा फर्कनुहोस्',
    notFoundTitle: 'डाक्टर प्रोफाइल भेटिएन',
    notFoundBody: 'यो प्रोफाइल उपलब्ध छैन वा अझै प्रशासक प्रमाणीकरण पूरा भएको छैन।',
    verifiedBadge: 'प्रशासकद्वारा प्रमाणित चिकित्सक',
    notVerifiedNotice:
      'यो डाक्टर खाता हाल प्रमाणित छैन र बिरामी अपोइन्टमेन्ट स्वीकार गर्न सक्दैन।',
    qualificationsHeading: 'योग्यताहरू',
    registrationHeading: 'पेशागत दर्ता / लाइसेन्स',
    affiliationHeading: 'सम्बद्ध अस्पताल',
    bioHeading: 'पेशागत परिचय',
    methodsHeading: 'परामर्श विधिहरू',
    instructionsHeading: 'परामर्श निर्देशनहरू',
    unavailable: 'उल्लेख गरिएको छैन',
    feeLabel: 'परामर्श शुल्क',
    languagesLabel: 'भाषाहरू',
    bookingHeading: 'उपलब्ध समय हेर्नुहोस् र बुक गर्नुहोस्',
    bookingTimezoneNote: 'सबै समय नेपाल समय (Asia/Kathmandu, UTC+05:45) मा देखाइएको छ।',
    selectDateLabel: 'मिति छान्नुहोस्',
    selectMethodLabel: 'परामर्श प्रकार',
    selectSlotLabel: 'उपलब्ध समय छान्नुहोस्',
    noSlotsForDate: 'यस मितिमा उपलब्ध परामर्श समय छैन।',
    occupiedLabel: 'बुक भएको',
    pastLabel: 'बितेको',
    remotePhase7Notice:
      'अनलाइन भिडियो कल सुविधा चरण ७ मा सुरु हुनेछ। अहिले समय अनुरोध गर्न सकिन्छ, तर भिडियो कल बटन सक्रिय छैन।',
    reasonLabel: 'भेटको कारण (ऐच्छिक)',
    reasonPlaceholder: 'परामर्श गर्न चाहेको विषय छोटकरीमा लेख्नुहोस्...',
    questionsLabel: 'डाक्टरका लागि प्रश्नहरू (ऐच्छिक)',
    questionsPlaceholder: 'लक्षण, औषधि वा सोध्न चाहेको प्रश्न लेख्नुहोस्...',
    confirmBookingCta: 'समीक्षा र अपोइन्टमेन्ट अनुरोध',
    confirmModalTitle: 'अपोइन्टमेन्ट अनुरोध पुष्टि गर्नुहोस्',
    confirmModalBody:
      'तपाईंको अनुरोध दोहोरो बुकिङ रोक्ने नियमअनुसार जाँचेर डाक्टरकहाँ पठाइनेछ।',
    signInToBook: 'अपोइन्टमेन्ट अनुरोध गर्न बिरामी खाताबाट साइन इन गर्नुहोस्।',
    bookingSuccessTitle: 'अपोइन्टमेन्ट अनुरोध पठाइयो',
    bookingSuccessBody: 'तपाईंको अनुरोध सुरक्षित भयो र डाक्टरलाई सूचना पठाइयो।',
  },
  appointments: {
    eyebrow: 'सेवा समन्वय · Asia/Kathmandu (NPT)',
    title: 'अपोइन्टमेन्टहरू',
    subtitle:
      'आगामी अनुरोध, पूरा भएका भेट, तयारी नोट, निजी कागजात र फलो-अप निर्देशनहरू व्यवस्थित राख्नुहोस्।',
    upcomingTab: 'आगामी',
    pastTab: 'इतिहास',
    statusFilterLabel: 'स्थिति',
    allStatuses: 'सबै स्थिति',
    findDoctorsCta: 'डाक्टर खोज्नुहोस्',
    emptyTitle: 'कुनै अपोइन्टमेन्ट भेटिएन',
    emptyBody: 'बुक गरिएका वा अनुरोध गरिएका अपोइन्टमेन्टहरू यहाँ देखिनेछन्।',
    viewDetails: 'तयारी / विवरण',
    cancelButton: 'रद्द गर्नुहोस्',
    rescheduleButton: 'समय बदल्नुहोस्',
    acceptButton: 'स्वीकार गर्नुहोस्',
    rejectButton: 'अस्वीकार गर्नुहोस्',
    completeButton: 'सम्पन्न भयो',
    notificationsHeading: 'अपोइन्टमेन्ट सूचनाहरू',
    notificationsEmpty: 'अहिले कुनै नयाँ सूचना छैन।',
    markRead: 'पढेको चिन्ह लगाउनुहोस्',
    remoteNotice:
      'अनलाइन भिडियो परामर्श कल चरण ७ को सञ्चार प्रणालीबाट सुरु हुनेछ। अहिले भिडियो कल बटन सक्रिय छैन।',
    detailTitle: 'अपोइन्टमेन्ट तयारी र विवरण',
    backToList: 'अपोइन्टमेन्ट सूचीमा फर्कनुहोस्',
    preparationHeading: 'डाक्टरका लागि प्रश्नहरू',
    questionsLabel: 'परामर्शमा सोध्न चाहेको नोट वा प्रश्न',
    saveQuestions: 'नोट सुरक्षित गर्नुहोस्',
    documentsHeading: 'अधिकृत सहायक कागजातहरू',
    uploadDocument: 'कागजात अपलोड गर्नुहोस्',
    documentHint: 'निजी भण्डारण (PDF, JPEG, PNG, WebP · अधिकतम १० MB)। सहभागीहरूले मात्र हेर्न सक्छन्।',
    noDocuments: 'अहिले कुनै कागजात अपलोड गरिएको छैन।',
    viewFile: 'निजी फाइल खोल्नुहोस्',
    medicalRecordsNote:
      'पूर्ण मेडिकल रेकर्ड र प्रेस्क्रिप्सन समन्वय चरण ५ मा विस्तार हुनेछ।',
    historyHeading: 'स्थिति इतिहास',
    followUpHeading: 'फलो-अप योजना (चरण ५ पूर्वझलक)',
    followUpRequiredLabel: 'फलो-अप परामर्श आवश्यक छ',
    followUpDateLabel: 'सिफारिस गरिएको फलो-अप मिति',
    followUpInstructionsLabel: 'फलो-अपका लागि डाक्टरको निर्देशन',
    saveFollowUp: 'फलो-अप सुरक्षित गर्नुहोस्',
    cancelModalTitle: 'अपोइन्टमेन्ट रद्द गर्ने?',
    cancelReasonLabel: 'रद्द गर्ने कारण (ऐच्छिक)',
    confirmCancel: 'रद्द पुष्टि गर्नुहोस्',
    rescheduleModalTitle: 'अपोइन्टमेन्ट समय बदल्नुहोस्',
    confirmReschedule: 'नयाँ समय पुष्टि गर्नुहोस्',
    statusLabels: {
      pending: 'प्रतीक्षारत',
      confirmed: 'पुष्टि भएको',
      rejected: 'अस्वीकृत',
      cancelled: 'रद्द',
      completed: 'सम्पन्न',
      rescheduled: 'समय बदलिएको',
    },
  },
  doctorWorkspace: {
    tabOverview: 'सारांश',
    tabRequests: 'अपोइन्टमेन्ट र अनुरोधहरू',
    tabAvailability: 'उपलब्ध समय तालिका',
    tabCredentials: 'कागजात र प्रमाणीकरण',
    availabilityHeading: 'काम गर्ने समय र उपलब्धता (Asia/Kathmandu)',
    availabilityNote:
      'साप्ताहिक नियमित समय, एकपटकको समय, विश्राम वा बिदा मिति थप्नुहोस्। तालिका बाहिरको वा विश्राम समयको बुकिङ डाटाबेस स्तरमै रोकिन्छ।',
    entryTypeLabel: 'तालिका नियम प्रकार',
    typeRecurring: 'नियमित साप्ताहिक समय',
    typeOneTime: 'एकपटकको अतिरिक्त समय',
    typeException: 'अनुपलब्ध मिति / समय',
    typeBreak: 'विश्राम समय',
    dayLabel: 'बार',
    dateLabel: 'विशेष मिति',
    startTimeLabel: 'सुरु समय (NPT)',
    endTimeLabel: 'समाप्ति समय (NPT)',
    durationLabel: 'परामर्श अवधि (मिनेट)',
    addRuleButton: 'तालिका नियम थप्नुहोस्',
    existingRulesHeading: 'सक्रिय तालिका नियमहरू',
    noRules: 'कुनै उपलब्धता नियम थपिएको छैन। समय सेट नगर्दासम्म बिरामीले बुक गर्न सक्दैनन्।',
    removeButton: 'हटाउनुहोस्',
    credentialsHeading: 'कागजात र प्रमाणपत्रहरू',
    credentialsNote:
      'लाइसेन्स, डिग्री र सम्बद्धता प्रमाणहरू निजी भण्डारणमा अपलोड गर्नुहोस् (प्रशासक र तपाईंले मात्र हेर्न मिल्छ)।',
    credTypeLabel: 'कागजात प्रकार',
    credTitleLabel: 'कागजातको शीर्षक',
    credAuthorityLabel: 'जारी गर्ने परिषद् / संस्था',
    credNumberLabel: 'लाइसेन्स / दर्ता नम्बर',
    credFileLabel: 'प्रमाण फाइल (PDF/JPEG/PNG/WebP · अधिकतम ५ MB)',
    submitCredential: 'कागजात पेश गर्नुहोस्',
    noCredentials: 'अहिले कुनै प्रमाणपत्र पेश गरिएको छैन।',
    requestsHeading: 'प्राप्त अनुरोध र आगामी भेटहरू',
    noRequests: 'अहिले कुनै बिरामी अपोइन्टमेन्ट अनुरोध छैन।',
  },
  adminDoctors: {
    title: 'डाक्टर प्रमाणीकरण सूची',
    subtitle:
      'प्रमाणित अधिकार दिनुअघि पेश गरिएका कागजात र निजी फाइलहरू समीक्षा गर्नुहोस्। आवश्यक परे जानकारी माग्न, अस्वीकार गर्न वा निलम्बन गर्न सकिन्छ।',
    filterAll: 'सबै स्थिति',
    emptyList: 'अहिले कुनै डाक्टर प्रोफाइल उपलब्ध छैन।',
    notesLabel: 'समीक्षा टिप्पणी / कारण',
    notesPlaceholder: 'प्रमाणीकरणको कारण वा आवश्यक विवरण लेख्नुहोस्...',
    markUnderReview: 'समीक्षाधीन बनाउनुहोस्',
    verifyButton: 'प्रमाणित गर्नुहोस्',
    requestInfoButton: 'थप जानकारी माग्नुहोस्',
    rejectButton: 'अस्वीकार गर्नुहोस्',
    suspendButton: 'निलम्बन गर्नुहोस्',
    credentialsHeading: 'पेश गरिएका प्रमाणपत्रहरू',
    noCredentials: 'यस डाक्टरले कुनै सहायक कागजात अपलोड गर्नुभएको छैन।',
    openDocument: 'फाइल हेर्नुहोस्',
    statusLabels: {
      pending: 'प्रतीक्षारत',
      under_review: 'समीक्षाधीन',
      verified: 'प्रमाणित',
      rejected: 'अस्वीकृत',
      suspended: 'निलम्बित',
    },
  },
};

export function getPhase4Copy(language: 'en' | 'ne'): Phase4Copy {
  return language === 'ne' ? PHASE4_NE : PHASE4_EN;
}
