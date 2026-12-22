import type { LanguageCode } from '../types/database';

export interface Phase3Copy {
  directory: {
    eyebrow: string;
    title: string;
    subtitle: string;
    dataSourceTitle: string;
    dataSourceBody: string;
    dataSourceLinkLabel: string;
    coverageNote: string;
    lastUpdatedLabel: string;
    notSyncedYet: string;
    searchLabel: string;
    searchPlaceholder: string;
    provinceLabel: string;
    districtLabel: string;
    municipalityLabel: string;
    facilityTypeLabel: string;
    serviceLabel: string;
    specializationLabel: string;
    sortLabel: string;
    allOption: string;
    sortNameAsc: string;
    sortNameDesc: string;
    sortDistance: string;
    sortRecentlyVerified: string;
    emergencyVerifiedOnly: string;
    verifiedOnly: string;
    clearFilters: string;
    listView: string;
    mapView: string;
    useMyLocation: string;
    locatingLocation: string;
    refreshLocation: string;
    clearLocation: string;
    radiusLabel: string;
    allDistancesOption: string;
    distanceAwaySuffix: string;
    distanceUnavailableNote: string;
    coordsReadoutPrefix: string;
    coordsMappedSummary: string;
    nearbySearchPrompt: string;
    nearbySearchActiveHint: string;
    locationExplainTitle: string;
    locationExplainBody: string;
    locationAllowButton: string;
    locationCancelButton: string;
    locationActiveLabel: string;
    locationDeniedError: string;
    locationUnsupportedError: string;
    emptyTitle: string;
    emptyBody: string;
    emptyFilteredBody: string;
    emptyAdminCta: string;
    resultsCount: string;
    viewDetails: string;
    directions: string;
    callFacility: string;
    unavailable: string;
    emergencyVerifiedBadge: string;
    statusVerified: string;
    statusRegistered: string;
    statusUnverified: string;
    statusDisputed: string;
    mapFallbackTitle: string;
    mapFallbackBody: string;
    mapTileWarning: string;
    retryMapTiles: string;
    mapNonEmergencyNote: string;
    noCoordsOnMap: string;
    mapAttributionNote: string;
    mapPinsListTitle: string;
    mapFitBoundsButton: string;
    sourceLabel: string;
    sourceAll: string;
    sourceDirectory: string;
    sourceOsm: string;
    sourceDirectoryBadge: string;
    sourceOsmBadge: string;
    osmDiscoveryTitle: string;
    osmLoadingLabel: string;
    osmSearchAgain: string;
    osmCachedBadge: string;
    osmDisclaimer: string;
    osmIncompleteBadge: string;
    osmCategoryLabel: string;
    osmCategoryAll: string;
    osmCategoryHospital: string;
    osmCategoryClinic: string;
    osmCategoryDoctor: string;
    osmCategoryOther: string;
    osmOpeningHoursLabel: string;
    osmSpecialityLabel: string;
    osmViewRecordLink: string;
    osmDedupeNote: string;
    osmRetryButton: string;
    osmFocusOnMap: string;
    osmUnverifiedTag: string;
    manualLocationLabel: string;
    manualLocationPlaceholder: string;
    manualLocationButton: string;
    manualLocationActiveLabel: string;
    manualLocationQuickCities: string;
    expandDirectoryLink: string;
    mapListView: string;
    openHoursDisclaimer: string;
    previousPage: string;
    nextPage: string;
    pageOf: string;
    countryLabel: string;
    countryNotConfiguredTitle: string;
    countryNotConfiguredBody: string;
  };
  detail: {
    backToDirectory: string;
    notFoundTitle: string;
    notFoundBody: string;
    contactHeading: string;
    locationHeading: string;
    servicesHeading: string;
    departmentsHeading: string;
    specializationsHeading: string;
    facilityInfoHeading: string;
    sourceHeading: string;
    ownershipLabel: string;
    authorityLabel: string;
    bedsLabel: string;
    identifiersLabel: string;
    officialWebsite: string;
    noWebsite: string;
    noPhone: string;
    noServices: string;
    noDepartments: string;
    noCoords: string;
    openDirections: string;
    lastVerifiedLabel: string;
    lastUpdatedLabel: string;
    notVerifiedYet: string;
  };
  admin: {
    title: string;
    subtitle: string;
    addFacility: string;
    editFacility: string;
    importCsvTab: string;
    listTab: string;
    downloadTemplate: string;
    uploadCsvLabel: string;
    csvHelp: string;
    previewTitle: string;
    validRowsLabel: string;
    issuesLabel: string;
    commitImportButton: string;
    importReadOnlyNote: string;
    saveFacilityButton: string;
    cancelButton: string;
    markVerified: string;
    markUnverified: string;
    deactivate: string;
    reactivate: string;
    inactiveBadge: string;
    noFacilitiesYet: string;
    fields: {
      name: string;
      facilityType: string;
      countryCode: string;
      ownership: string;
      authorityLevel: string;
      province: string;
      district: string;
      municipality: string;
      ward: string;
      address: string;
      phone: string;
      officialWebsite: string;
      latitude: string;
      longitude: string;
      bedCapacity: string;
      externalIdType: string;
      externalId: string;
      services: string;
      departments: string;
      specializations: string;
      emergencyVerified: string;
    };
  };
  emergency: {
    countrySelectorLabel: string;
    primaryAmbulanceHeading: string;
    dialerNote: string;
    verifiedSourceLabel: string;
    verifiedDateLabel: string;
    otherCountryTitle: string;
    otherCountryBody: string;
    shareLocationTitle: string;
    shareLocationBody: string;
    getCoordinatesButton: string;
    clearCoordinatesButton: string;
    copyCoordinatesButton: string;
    coordinatesCopied: string;
    personalContactHeading: string;
    personalContactEmpty: string;
    nearbyHospitalsCta: string;
  };
}

export const PHASE3_EN: Phase3Copy = {
  directory: {
    eyebrow: 'Hospital Directory · Nepal',
    title: 'Find Healthcare Facilities Across Nepal',
    subtitle:
      'Search authorized registry records by name, province, district, municipality, facility type, services, and distance. Unverified entries are always labeled honestly.',
    dataSourceTitle: 'Primary Registry Reference: Nepal NHFR (MoHP)',
    dataSourceBody:
      'SwasthyaSetu references the Ministry of Health and Population National Health Facility Registry (nhfr.mohp.gov.np). Because programmatic bulk API access requires developer sign-up and authorization, no websites are scraped and no fake hospitals are shown.',
    dataSourceLinkLabel: 'Open NHFR Portal',
    coverageNote:
      'Coverage notice: SwasthyaSetu does not claim to list every hospital in Nepal until authorized imports are verified and synced.',
    lastUpdatedLabel: 'Last updated:',
    notSyncedYet: 'No facility dataset synced yet',
    searchLabel: 'Search facilities',
    searchPlaceholder: 'Hospital name, district, municipality, service, or NHFR code',
    provinceLabel: 'Province',
    districtLabel: 'District',
    municipalityLabel: 'Municipality',
    facilityTypeLabel: 'Facility type',
    serviceLabel: 'Service',
    specializationLabel: 'Specialization',
    sortLabel: 'Sort by',
    allOption: 'All',
    sortNameAsc: 'Name (A–Z)',
    sortNameDesc: 'Name (Z–A)',
    sortDistance: 'Nearest first',
    sortRecentlyVerified: 'Recently verified',
    emergencyVerifiedOnly: 'Verified emergency services only',
    verifiedOnly: 'Independently verified only',
    clearFilters: 'Clear filters',
    listView: 'List View',
    mapView: 'Map & List',
    useMyLocation: 'Find Hospitals Near Me',
    locatingLocation: 'Detecting location...',
    refreshLocation: 'Refresh location',
    clearLocation: 'Clear location',
    radiusLabel: 'Distance radius',
    allDistancesOption: 'All distances',
    distanceAwaySuffix: 'away',
    distanceUnavailableNote: 'Distance unavailable (no verified coordinates)',
    coordsReadoutPrefix: 'Approx. temporary coordinates:',
    coordsMappedSummary: 'with coordinates',
    nearbySearchPrompt:
      'To sort nearby locations nearest first, allow temporary browser location access (never saved).',
    nearbySearchActiveHint:
      'Showing all locations sorted nearest first from your temporary browser location.',
    locationExplainTitle: 'Allow browser location access?',
    locationExplainBody:
      'Your location is used temporarily inside your browser only to calculate estimated straight-line distances to facilities with verified coordinates. SwasthyaSetu never stores your location history or shares it publicly.',
    locationAllowButton: 'Allow Location',
    locationCancelButton: 'Cancel — Search Manually',
    locationActiveLabel: 'Sorting distances from your current browser location (temporary, not saved).',
    locationDeniedError: 'Location permission was declined. You can search manually by province, district, or municipality.',
    locationUnsupportedError: 'Your browser does not support geolocation. Use the manual location filters instead.',
    emptyTitle: 'No healthcare facilities available yet',
    emptyBody:
      'Connect Supabase with authorized NHFR/MoHP CSV imports in the Admin Console to populate live verified hospital records. SwasthyaSetu never displays fabricated hospitals, phone numbers, or addresses.',
    emptyFilteredBody: 'No facilities match your current search and filter criteria.',
    emptyAdminCta: 'Open Admin Hospital Manager',
    resultsCount: 'facilities found',
    viewDetails: 'View Details',
    directions: 'Directions',
    callFacility: 'Call',
    unavailable: 'Not available',
    emergencyVerifiedBadge: 'Emergency verified',
    statusVerified: 'Verified',
    statusRegistered: 'Registered (unverified contact)',
    statusUnverified: 'Unverified',
    statusDisputed: 'Under review',
    mapFallbackTitle: 'Interactive map tiles temporarily unavailable',
    mapFallbackBody:
      'Map tiles could not be loaded right now. Facility markers, nearby results, searchable hospital listings, and OpenStreetMap directions remain fully usable.',
    mapTileWarning:
      'Map background tiles experienced a loading issue. Facility locations and the hospital list are still active.',
    retryMapTiles: 'Retry Map Tiles',
    mapNonEmergencyNote:
      'Map view is for non-emergency directory discovery and directions only — never for emergency ambulance dispatch. In an emergency, dial 102.',
    noCoordsOnMap: 'No matching facilities have verified map coordinates yet.',
    mapAttributionNote: 'Map styles by OpenFreeMap · Geographic data © OpenStreetMap contributors.',
    mapPinsListTitle: 'Mapped facilities (keyboard accessible)',
    mapFitBoundsButton: 'Fit all pins',
    sourceLabel: 'Data source',
    sourceAll: 'All sources (Directory + OSM)',
    sourceDirectory: 'SwasthyaSetu Directory',
    sourceOsm: 'OpenStreetMap Live Nearby',
    sourceDirectoryBadge: 'Directory',
    sourceOsmBadge: 'OpenStreetMap Live',
    osmDiscoveryTitle: 'Live OpenStreetMap Nearby Healthcare',
    osmLoadingLabel: 'Searching nearby OpenStreetMap healthcare locations...',
    osmSearchAgain: 'Search Again',
    osmCachedBadge: 'Cached session result',
    osmDisclaimer:
      'Community-contributed OpenStreetMap records via Overpass API. Coverage and opening hours may be incomplete — verify details directly with the facility.',
    osmIncompleteBadge: 'Limited OSM details',
    osmCategoryLabel: 'OSM facility type',
    osmCategoryAll: 'All nearby types',
    osmCategoryHospital: 'Hospitals',
    osmCategoryClinic: 'Clinics & Health Centres',
    osmCategoryDoctor: "Doctor's Offices",
    osmCategoryOther: 'Other Healthcare',
    osmOpeningHoursLabel: 'Hours:',
    osmSpecialityLabel: 'Speciality:',
    osmViewRecordLink: 'View on OpenStreetMap',
    osmDedupeNote: 'already matched in SwasthyaSetu Directory',
    osmRetryButton: 'Retry Live Search',
    osmFocusOnMap: 'Show on Map',
    osmUnverifiedTag: 'Community-mapped · Unverified',
    manualLocationLabel: 'Or search by city, district, or area',
    manualLocationPlaceholder: 'e.g. Kathmandu, Pokhara, Biratnagar, Patan...',
    manualLocationButton: 'Search Area',
    manualLocationActiveLabel: 'Searching nearby healthcare around selected location (temporary, not saved):',
    manualLocationQuickCities: 'Quick cities:',
    expandDirectoryLink: 'Show all verified directory hospitals nationwide',
    mapListView: 'Map & List',
    openHoursDisclaimer:
      'Opening hours and live emergency bed availability are not verified in real time. Call ahead or dial 102 for emergencies.',
    previousPage: 'Previous',
    nextPage: 'Next',
    pageOf: 'Page',
    countryLabel: 'Country registry',
    countryNotConfiguredTitle: 'Country directory not yet configured',
    countryNotConfiguredBody:
      'No authorized facility registry is connected for this country yet. Nepal records and Nepal emergency numbers are never reused for other countries.',
  },
  detail: {
    backToDirectory: 'Back to Hospitals',
    notFoundTitle: 'Facility record not found',
    notFoundBody:
      'This facility could not be loaded from the connected directory database, or it may have been deactivated.',
    contactHeading: 'Contact & Website',
    locationHeading: 'Location & Map',
    servicesHeading: 'Healthcare Services',
    departmentsHeading: 'Departments',
    specializationsHeading: 'Specializations',
    facilityInfoHeading: 'Facility Information',
    sourceHeading: 'Data Source & Verification',
    ownershipLabel: 'Ownership',
    authorityLabel: 'Authority Level',
    bedsLabel: 'Reported Bed Capacity',
    identifiersLabel: 'Registry Identifiers',
    officialWebsite: 'Visit official website',
    noWebsite: 'Official website not available',
    noPhone: 'Phone number not available',
    noServices: 'No service list published for this facility yet.',
    noDepartments: 'No departments listed yet.',
    noCoords: 'Verified coordinates are not available for this facility.',
    openDirections: 'Open Directions on OpenStreetMap',
    lastVerifiedLabel: 'Last verified:',
    lastUpdatedLabel: 'Last updated:',
    notVerifiedYet: 'Not independently verified yet',
  },
  admin: {
    title: 'Hospital Directory Manager',
    subtitle:
      'Add individual facility records, review CSV imports from authorized sources (such as NHFR), catch duplicates, verify records, and safely deactivate outdated entries.',
    addFacility: 'Add Facility',
    editFacility: 'Edit Facility',
    importCsvTab: 'CSV Import & Duplicate Check',
    listTab: 'Facility Records',
    downloadTemplate: 'Download Blank CSV Template',
    uploadCsvLabel: 'Upload authorized CSV file',
    csvHelp:
      'Accepts UTF-8 CSV exports with header columns matching the template (name, facility_type, province, district, municipality required). Duplicate identifiers or matching name + district + municipality rows are flagged before import. No destructive bulk deletes are performed.',
    previewTitle: 'Import Validation Preview',
    validRowsLabel: 'Ready to import',
    issuesLabel: 'Errors / duplicates flagged',
    commitImportButton: 'Import Valid Rows to Database',
    importReadOnlyNote:
      'Supabase is not configured yet, so CSV validation and duplicate detection run in dry-run preview mode without saving fake records.',
    saveFacilityButton: 'Save Facility',
    cancelButton: 'Cancel',
    markVerified: 'Mark Verified',
    markUnverified: 'Mark Unverified',
    deactivate: 'Deactivate',
    reactivate: 'Reactivate',
    inactiveBadge: 'Inactive',
    noFacilitiesYet: 'No facility records found in the connected database.',
    fields: {
      name: 'Facility Name',
      facilityType: 'Facility Type',
      countryCode: 'Country Code (ISO)',
      ownership: 'Ownership',
      authorityLevel: 'Authority Level',
      province: 'Province',
      district: 'District',
      municipality: 'Municipality',
      ward: 'Ward',
      address: 'Street Address / Tole',
      phone: 'Phone Number',
      officialWebsite: 'Official Website (https://)',
      latitude: 'Latitude',
      longitude: 'Longitude',
      bedCapacity: 'Bed Capacity',
      externalIdType: 'Source ID Type (e.g. NHFR)',
      externalId: 'Source Identifier Code',
      services: 'Services (semicolon-separated)',
      departments: 'Departments (semicolon-separated)',
      specializations: 'Specializations (semicolon-separated)',
      emergencyVerified: 'Emergency services independently verified',
    },
  },
  emergency: {
    countrySelectorLabel: 'Select country for verified emergency numbers',
    primaryAmbulanceHeading: 'Primary Ambulance Dispatch',
    dialerNote:
      'Tapping Call opens your phone dialer. SwasthyaSetu does not book, track, or dispatch ambulances automatically.',
    verifiedSourceLabel: 'Verification source:',
    verifiedDateLabel: 'Verified on:',
    otherCountryTitle: 'No emergency numbers configured for this country',
    otherCountryBody:
      'SwasthyaSetu never reuses Nepal emergency numbers for another country. Please dial your local official national emergency number.',
    shareLocationTitle: 'Optional: Read Your Location to the Operator',
    shareLocationBody:
      'Only if you choose, fetch your current coordinates right in your browser so you can read or copy them to the 102 operator. Coordinates are never saved to SwasthyaSetu servers.',
    getCoordinatesButton: 'Show My Coordinates',
    clearCoordinatesButton: 'Clear Coordinates',
    copyCoordinatesButton: 'Copy Coordinates',
    coordinatesCopied: 'Coordinates copied.',
    personalContactHeading: 'Your Personal Emergency Contact',
    personalContactEmpty:
      'Sign in and add an emergency contact in your Profile to view it here during emergencies.',
    nearbyHospitalsCta: 'Find Nearby Hospitals',
  },
};

export const PHASE3_NE: Phase3Copy = {
  directory: {
    eyebrow: 'अस्पताल निर्देशिका · नेपाल',
    title: 'नेपालभरका स्वास्थ्य संस्था खोज्नुहोस्',
    subtitle:
      'नाम, प्रदेश, जिल्ला, नगरपालिका, संस्थाको प्रकार, सेवा र दूरीअनुसार अधिकृत विवरण खोज्नुहोस्। अप्रमाणित जानकारी स्पष्ट रूपमा चिनाइन्छ।',
    dataSourceTitle: 'प्राथमिक स्रोत सन्दर्भ: नेपाल NHFR (MoHP)',
    dataSourceBody:
      'स्वास्थ्य सेतु ले स्वास्थ्य तथा जनसङ्ख्या मन्त्रालयको राष्ट्रिय स्वास्थ्य संस्था रजिस्ट्री (nhfr.mohp.gov.np) लाई सन्दर्भ बनाउँछ। बल्क API का लागि आधिकारिक दर्ता आवश्यक पर्ने हुँदा कुनै वेबसाइट स्क्र्याप गरिँदैन र काल्पनिक अस्पताल देखाइँदैन।',
    dataSourceLinkLabel: 'NHFR पोर्टल खोल्नुहोस्',
    coverageNote:
      'कभरेज सूचना: अधिकृत डाटाबेस आयात र प्रमाणित नभएसम्म नेपालका सबै अस्पताल सूचीबद्ध भएको दाबी गरिँदैन।',
    lastUpdatedLabel: 'पछिल्लो अद्यावधिक:',
    notSyncedYet: 'अहिले कुनै अस्पताल डाटासेट सिङ्क भएको छैन',
    searchLabel: 'स्वास्थ्य संस्था खोज्नुहोस्',
    searchPlaceholder: 'अस्पतालको नाम, जिल्ला, नगरपालिका, सेवा वा NHFR कोड',
    provinceLabel: 'प्रदेश',
    districtLabel: 'जिल्ला',
    municipalityLabel: 'नगरपालिका',
    facilityTypeLabel: 'संस्थाको प्रकार',
    serviceLabel: 'सेवा',
    specializationLabel: 'विशेषज्ञता',
    sortLabel: 'क्रमबद्ध गर्नुहोस्',
    allOption: 'सबै',
    sortNameAsc: 'नाम (A–Z)',
    sortNameDesc: 'नाम (Z–A)',
    sortDistance: 'नजिकैको पहिले',
    sortRecentlyVerified: 'भर्खर प्रमाणित',
    emergencyVerifiedOnly: 'प्रमाणित आकस्मिक सेवा मात्र',
    verifiedOnly: 'स्वतन्त्र रूपमा प्रमाणित मात्र',
    clearFilters: 'फिल्टर हटाउनुहोस्',
    listView: 'सूची दृश्य',
    mapView: 'नक्सा र सूची',
    useMyLocation: 'मेरो नजिकका अस्पताल खोज्नुहोस्',
    locatingLocation: 'स्थान पत्ता लगाउँदै...',
    refreshLocation: 'स्थान ताजा पार्नुहोस्',
    clearLocation: 'स्थान हटाउनुहोस्',
    radiusLabel: 'दूरी दायरा',
    allDistancesOption: 'सबै दूरी',
    distanceAwaySuffix: 'टाढा',
    distanceUnavailableNote: 'दूरी उपलब्ध छैन (प्रमाणित निर्देशांक छैन)',
    coordsReadoutPrefix: 'अनुमानित अस्थायी निर्देशांक:',
    coordsMappedSummary: 'मा निर्देशांक उपलब्ध',
    nearbySearchPrompt:
      'नजिकका स्थानहरू नजिकको क्रममा देखाउन अस्थायी ब्राउजर स्थान अनुमति दिनुहोस् (सुरक्षित हुँदैन)।',
    nearbySearchActiveHint:
      'तपाईंको अस्थायी ब्राउजर स्थानबाट सबै मिल्दा स्थानहरू नजिकको क्रममा देखाइँदैछ।',
    locationExplainTitle: 'ब्राउजर स्थान अनुमति दिने?',
    locationExplainBody:
      'तपाईंको स्थान अनुमानित दूरी निकाल्न मात्र अस्थायी रूपमा ब्राउजरमा प्रयोग हुन्छ। स्वास्थ्य सेतु ले स्थान इतिहास राख्दैन वा सार्वजनिक गर्दैन।',
    locationAllowButton: 'स्थान अनुमति दिनुहोस्',
    locationCancelButton: 'रद्द गर्नुहोस् — म्यानुअल खोज',
    locationActiveLabel: 'तपाईंको हालको स्थानबाट दूरी क्रमबद्ध गरिएको छ (अस्थायी, सुरक्षित हुँदैन)।',
    locationDeniedError: 'स्थान अनुमति अस्वीकार गरियो। प्रदेश, जिल्ला वा नगरपालिकाबाट म्यानुअल खोज्नुहोस्।',
    locationUnsupportedError: 'तपाईंको ब्राउजरमा स्थान सेवा उपलब्ध छैन। म्यानुअल फिल्टर प्रयोग गर्नुहोस्।',
    emptyTitle: 'अहिले कुनै स्वास्थ्य संस्था उपलब्ध छैन',
    emptyBody:
      'वास्तविक प्रमाणित अस्पताल हेर्न प्रशासक कन्सोलमार्फत Supabase मा अधिकृत NHFR/MoHP CSV आयात गर्नुहोस्। स्वास्थ्य सेतु ले काल्पनिक अस्पताल वा फोन नम्बर देखाउँदैन।',
    emptyFilteredBody: 'तपाईंको खोज र फिल्टरसँग मिल्ने कुनै संस्था भेटिएन।',
    emptyAdminCta: 'प्रशासक अस्पताल व्यवस्थापन खोल्नुहोस्',
    resultsCount: 'संस्थाहरू भेटिए',
    viewDetails: 'विवरण हेर्नुहोस्',
    directions: 'दिशा-निर्देशन',
    callFacility: 'फोन गर्नुहोस्',
    unavailable: 'उपलब्ध छैन',
    emergencyVerifiedBadge: 'आकस्मिक प्रमाणित',
    statusVerified: 'प्रमाणित',
    statusRegistered: 'दर्ता (सम्पर्क अप्रमाणित)',
    statusUnverified: 'अप्रमाणित',
    statusDisputed: 'समीक्षामा',
    mapFallbackTitle: 'अन्तर्क्रियात्मक नक्सा टाइल अस्थायी रूपमा उपलब्ध छैन',
    mapFallbackBody:
      'नक्सा टाइल लोड हुन सकेन। संस्थाका पिन, नजिकको खोज नतिजा, अस्पताल सूची र OpenStreetMap दिशा-निर्देशन प्रयोग गर्न सकिन्छ।',
    mapTileWarning:
      'नक्सा टाइल लोड हुन समस्या आयो, तर संस्थाका पिन र अस्पताल सूची सक्रिय छन्।',
    retryMapTiles: 'नक्सा टाइल पुनः प्रयास',
    mapNonEmergencyNote:
      'नक्सा सामान्य अस्पताल खोज र दिशा-निर्देशनका लागि मात्र हो — एम्बुलेन्स डिस्प्याचका लागि होइन। आकस्मिक अवस्थामा १०२ मा फोन गर्नुहोस्।',
    noCoordsOnMap: 'मिल्दा संस्थाहरूमा प्रमाणित नक्सा निर्देशांक उपलब्ध छैन।',
    mapAttributionNote: 'OpenFreeMap शैली · भौगोलिक डाटा © OpenStreetMap योगदानकर्ताहरू।',
    mapPinsListTitle: 'नक्सामा देखाइएका संस्थाहरू (किबोर्ड पहुँचयोग्य)',
    mapFitBoundsButton: 'सबै पिन देखाउनुहोस्',
    sourceLabel: 'डाटा स्रोत',
    sourceAll: 'सबै स्रोत (निर्देशिका + OSM)',
    sourceDirectory: 'स्वास्थ्य सेतु निर्देशिका',
    sourceOsm: 'OpenStreetMap प्रत्यक्ष नजिक',
    sourceDirectoryBadge: 'निर्देशिका',
    sourceOsmBadge: 'OpenStreetMap प्रत्यक्ष',
    osmDiscoveryTitle: 'प्रत्यक्ष OpenStreetMap नजिकका स्वास्थ्य संस्था',
    osmLoadingLabel: 'नजिकका OpenStreetMap स्वास्थ्य संस्था खोजिँदैछ...',
    osmSearchAgain: 'पुनः खोज्नुहोस्',
    osmCachedBadge: 'सत्र क्यास नतिजा',
    osmDisclaimer:
      'Overpass API बाट प्राप्त समुदाय-योगदानित OpenStreetMap विवरण। विवरण वा खुल्ने समय अधुरो हुन सक्छ — संस्थासँग सिधै पुष्टि गर्नुहोस्।',
    osmIncompleteBadge: 'अधुरो OSM विवरण',
    osmCategoryLabel: 'OSM संस्थाको प्रकार',
    osmCategoryAll: 'नजिकका सबै प्रकार',
    osmCategoryHospital: 'अस्पतालहरू',
    osmCategoryClinic: 'क्लिनिक र स्वास्थ्य केन्द्र',
    osmCategoryDoctor: 'डाक्टर क्लिनिक',
    osmCategoryOther: 'अन्य स्वास्थ्य संस्था',
    osmOpeningHoursLabel: 'खुल्ने समय:',
    osmSpecialityLabel: 'विशेषज्ञता:',
    osmViewRecordLink: 'OpenStreetMap मा हेर्नुहोस्',
    osmDedupeNote: 'स्वास्थ्य सेतु निर्देशिकामा पहिले नै मिलेको',
    osmRetryButton: 'प्रत्यक्ष खोज पुनः प्रयास',
    osmFocusOnMap: 'नक्सामा हेर्नुहोस्',
    osmUnverifiedTag: 'समुदाय-नक्साङ्कित · अप्रमाणित',
    manualLocationLabel: 'वा सहर, जिल्ला वा क्षेत्रअनुसार खोज्नुहोस्',
    manualLocationPlaceholder: 'जस्तै: काठमाडौँ, पोखरा, विराटनगर, पाटन...',
    manualLocationButton: 'क्षेत्र खोज्नुहोस्',
    manualLocationActiveLabel: 'छानिएको स्थान वरिपरिका स्वास्थ्य संस्थाहरू (अस्थायी, सुरक्षित हुँदैन):',
    manualLocationQuickCities: 'मुख्य सहरहरू:',
    expandDirectoryLink: 'देशभरका सबै प्रमाणित निर्देशिका अस्पतालहरू हेर्नुहोस्',
    mapListView: 'नक्सा र सूची',
    openHoursDisclaimer:
      'खुल्ने समय र तत्काल बेड उपलब्धता प्रत्यक्ष प्रमाणित हुँदैन। आकस्मिक अवस्थामा पहिले फोन गर्नुहोस् वा १०२ मा डायल गर्नुहोस्।',
    previousPage: 'अघिल्लो',
    nextPage: 'अर्को',
    pageOf: 'पृष्ठ',
    countryLabel: 'देशको रजिस्ट्री',
    countryNotConfiguredTitle: 'यो देशको निर्देशिका अझै सेटअप भएको छैन',
    countryNotConfiguredBody:
      'यो देशका लागि अधिकृत रजिस्ट्री जोडिएको छैन। नेपालका नम्बर वा विवरण अन्य देशमा कहिल्यै दोहोर्याइँदैन।',
  },
  detail: {
    backToDirectory: 'अस्पताल सूचीमा फर्कनुहोस्',
    notFoundTitle: 'संस्थाको विवरण भेटिएन',
    notFoundBody: 'यो स्वास्थ्य संस्था डाटाबेसमा उपलब्ध छैन वा निष्क्रिय गरिएको हुन सक्छ।',
    contactHeading: 'सम्पर्क र वेबसाइट',
    locationHeading: 'स्थान र नक्सा',
    servicesHeading: 'स्वास्थ्य सेवाहरू',
    departmentsHeading: 'विभागहरू',
    specializationsHeading: 'विशेषज्ञताहरू',
    facilityInfoHeading: 'संस्थाको जानकारी',
    sourceHeading: 'डाटा स्रोत र प्रमाणीकरण',
    ownershipLabel: 'स्वामित्व',
    authorityLabel: 'निकाय स्तर',
    bedsLabel: 'रिपोर्ट गरिएको शय्या सङ्ख्या',
    identifiersLabel: 'रजिस्ट्री पहिचान कोड',
    officialWebsite: 'आधिकारिक वेबसाइट खोल्नुहोस्',
    noWebsite: 'आधिकारिक वेबसाइट उपलब्ध छैन',
    noPhone: 'फोन नम्बर उपलब्ध छैन',
    noServices: 'यस संस्थाको सेवा सूची अहिले प्रकाशित छैन।',
    noDepartments: 'कुनै विभाग सूचीबद्ध छैन।',
    noCoords: 'प्रमाणित निर्देशांक उपलब्ध छैन।',
    openDirections: 'OpenStreetMap मा दिशा हेर्नुहोस्',
    lastVerifiedLabel: 'पछिल्लो प्रमाणीकरण:',
    lastUpdatedLabel: 'पछिल्लो अद्यावधिक:',
    notVerifiedYet: 'स्वतन्त्र रूपमा प्रमाणित हुन बाँकी',
  },
  admin: {
    title: 'अस्पताल निर्देशिका व्यवस्थापन',
    subtitle:
      'नयाँ संस्था थप्नुहोस्, अधिकृत स्रोत (जस्तै NHFR) बाट CSV आयात परीक्षण गर्नुहोस्, डुप्लिकेट पत्ता लगाउनुहोस् र पुराना विवरण सुरक्षित रूपमा निष्क्रिय गर्नुहोस्।',
    addFacility: 'संस्था थप्नुहोस्',
    editFacility: 'संस्था सच्याउनुहोस्',
    importCsvTab: 'CSV आयात र डुप्लिकेट जाँच',
    listTab: 'संस्था रेकर्डहरू',
    downloadTemplate: 'खाली CSV टेम्पलेट डाउनलोड गर्नुहोस्',
    uploadCsvLabel: 'अधिकृत CSV फाइल अपलोड गर्नुहोस्',
    csvHelp:
      'टेम्पलेटअनुसारको हेडर भएको UTF-8 CSV स्वीकार गर्छ (name, facility_type, province, district, municipality अनिवार्य)। आयातअघि डुप्लिकेट जाँचिन्छ।',
    previewTitle: 'आयात प्रमाणीकरण पूर्वदृश्य',
    validRowsLabel: 'आयात गर्न तयार',
    issuesLabel: 'त्रुटि / डुप्लिकेट',
    commitImportButton: 'मान्य विवरण डाटाबेसमा आयात गर्नुहोस्',
    importReadOnlyNote:
      'Supabase सेटअप नभएकाले CSV प्रमाणीकरण र डुप्लिकेट जाँच पूर्वावलोकन (dry-run) मोडमा चल्छ।',
    saveFacilityButton: 'संस्था सुरक्षित गर्नुहोस्',
    cancelButton: 'रद्द गर्नुहोस्',
    markVerified: 'प्रमाणित गर्नुहोस्',
    markUnverified: 'अप्रमाणित गर्नुहोस्',
    deactivate: 'निष्क्रिय गर्नुहोस्',
    reactivate: 'पुनः सक्रिय गर्नुहोस्',
    inactiveBadge: 'निष्क्रिय',
    noFacilitiesYet: 'डाटाबेसमा कुनै संस्था रेकर्ड छैन।',
    fields: {
      name: 'संस्थाको नाम',
      facilityType: 'संस्थाको प्रकार',
      countryCode: 'देश कोड (ISO)',
      ownership: 'स्वामित्व',
      authorityLevel: 'निकाय स्तर',
      province: 'प्रदेश',
      district: 'जिल्ला',
      municipality: 'नगरपालिका',
      ward: 'वडा',
      address: 'ठेगाना / टोल',
      phone: 'फोन नम्बर',
      officialWebsite: 'आधिकारिक वेबसाइट (https://)',
      latitude: 'अक्षांश (Latitude)',
      longitude: 'देशान्तर (Longitude)',
      bedCapacity: 'शय्या सङ्ख्या',
      externalIdType: 'स्रोत कोड प्रकार (जस्तै NHFR)',
      externalId: 'स्रोत पहिचान कोड',
      services: 'सेवाहरू (अर्धविराम ; ले छुट्याउनुहोस्)',
      departments: 'विभागहरू (अर्धविराम ; ले छुट्याउनुहोस्)',
      specializations: 'विशेषज्ञता (अर्धविराम ; ले छुट्याउनुहोस्)',
      emergencyVerified: 'आकस्मिक सेवा स्वतन्त्र रूपमा प्रमाणित',
    },
  },
  emergency: {
    countrySelectorLabel: 'आकस्मिक नम्बरका लागि देश छान्नुहोस्',
    primaryAmbulanceHeading: 'मुख्य एम्बुलेन्स डिस्प्याच',
    dialerNote:
      'फोन बटन थिच्दा तपाईंको फोन डायलर खुल्छ। स्वास्थ्य सेतु ले एम्बुलेन्स स्वतः बुक वा डिस्प्याच गर्दैन।',
    verifiedSourceLabel: 'प्रमाणीकरण स्रोत:',
    verifiedDateLabel: 'प्रमाणित मिति:',
    otherCountryTitle: 'यो देशका लागि आकस्मिक नम्बर सेटअप गरिएको छैन',
    otherCountryBody:
      'स्वास्थ्य सेतु ले नेपालका आकस्मिक नम्बर अन्य देशमा कहिल्यै दोहोर्याउँदैन। कृपया आफ्नो स्थानीय आधिकारिक आकस्मिक नम्बरमा फोन गर्नुहोस्।',
    shareLocationTitle: 'ऐच्छिक: अपरेटरलाई आफ्नो स्थान बताउनुहोस्',
    shareLocationBody:
      'इच्छा भएमा मात्र १०२ अपरेटरलाई पढेर सुनाउन वा कपी गर्न ब्राउजरमै निर्देशांक देखाउनुहोस्। यो स्वास्थ्य सेतु सर्भरमा सुरक्षित हुँदैन।',
    getCoordinatesButton: 'मेरो निर्देशांक देखाउनुहोस्',
    clearCoordinatesButton: 'निर्देशांक हटाउनुहोस्',
    copyCoordinatesButton: 'निर्देशांक कपी गर्नुहोस्',
    coordinatesCopied: 'निर्देशांक कपी भयो।',
    personalContactHeading: 'तपाईंको व्यक्तिगत आकस्मिक सम्पर्क',
    personalContactEmpty:
      'आकस्मिक समयमा यहाँ हेर्न साइन इन गरी प्रोफाइलमा आकस्मिक सम्पर्क थप्नुहोस्।',
    nearbyHospitalsCta: 'नजिकका अस्पताल खोज्नुहोस्',
  },
};

export function getPhase3Copy(language: LanguageCode): Phase3Copy {
  return language === 'ne' ? PHASE3_NE : PHASE3_EN;
}
