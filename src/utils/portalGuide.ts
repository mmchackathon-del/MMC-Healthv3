import type { FaqContentItem } from '../i18n/types.ts';
import type { RoutePath } from './router.ts';
import { detectEmergencySignal } from './aiSafety.ts';

export interface GuideSuggestedLink {
  label: string;
  route: RoutePath;
  tone?: 'default' | 'emergency';
}

export interface PortalGuideReply {
  id: string;
  title: string;
  answer: string;
  matchedFrom: 'emergency_guard' | 'medical_boundary' | 'guide_flow' | 'faq_match' | 'fallback';
  links: GuideSuggestedLink[];
}

interface GuideTopic {
  id: string;
  keywordsEn: string[];
  keywordsNe: string[];
  titleEn: string;
  titleNe: string;
  answerEn: string;
  answerNe: string;
  links: Array<{ route: RoutePath; labelEn: string; labelNe: string; tone?: 'default' | 'emergency' }>;
}

const GUIDE_TOPICS: readonly GuideTopic[] = [
  {
    id: 'emergency',
    keywordsEn: ['emergency', 'ambulance', '102', '100', '101', 'police', 'fire', 'urgent', 'crisis'],
    keywordsNe: ['आकस्मिक', 'एम्बुलेन्स', '१०२', '१००', '१०१', 'प्रहरी', 'दमकल', 'आपतकालीन'],
    titleEn: 'Emergency Access (Nepal 102)',
    titleNe: 'आकस्मिक सेवा पहुँच (नेपाल १०२)',
    answerEn:
      'For any urgent medical emergency in Nepal, open the Emergency page or call Nepal Ambulance Service 102 (Police 100, Fire 101) directly. SwasthyaSetu does not dispatch ambulances directly.',
    answerNe:
      'नेपालमा कुनै पनि आकस्मिक स्वास्थ्य समस्यामा तुरुन्त आकस्मिक पृष्ठ खोल्नुहोस् वा नेपाल एम्बुलेन्स सेवा १०२ (प्रहरी १००, दमकल १०१) मा फोन गर्नुहोस्।',
    links: [
      { route: '/emergency', labelEn: 'Open Emergency (102)', labelNe: 'आकस्मिक सेवा (१०२)', tone: 'emergency' },
      { route: '/hospitals', labelEn: 'Nearby Hospitals', labelNe: 'नजिकका अस्पताल' },
    ],
  },
  {
    id: 'onboarding',
    keywordsEn: ['onboard', 'start', 'welcome', 'tour', 'new user', 'how to use', 'guide'],
    keywordsNe: ['सुरु', 'परिचय', 'नयाँ', 'गाइड', 'कसरी प्रयोग'],
    titleEn: 'First-Time Onboarding & Guided Tour',
    titleNe: 'सुरुआती परिचय र चरणबद्ध गाइड',
    answerEn:
      'New to SwasthyaSetu? You can walk through our 11-step Guided Introduction at any time, or switch on Easy Mode for larger text, voice helpers, and read-aloud support.',
    answerNe:
      'स्वास्थ्य सेतु मा नयाँ हुनुहुन्छ? तपाईं जुनसुकै बेला ११-चरणको सुरुआती परिचय हेर्न वा सजिलो मोड (ठूलो अक्षर र पढेर सुनाउने सुविधा) खोल्न सक्नुहुन्छ।',
    links: [
      { route: '/onboarding', labelEn: 'Start Guided Tour', labelNe: 'सुरुआती परिचय' },
      { route: '/easy-mode', labelEn: 'Open Easy Mode', labelNe: 'सजिलो मोड' },
      { route: '/help', labelEn: 'Help Centre', labelNe: 'सहायता केन्द्र' },
    ],
  },
  {
    id: 'register',
    keywordsEn: ['register', 'signup', 'sign up', 'account', 'login', 'sign in', 'password', 'reset'],
    keywordsNe: ['दर्ता', 'खाता', 'साइन इन', 'लगइन', 'पासवर्ड'],
    titleEn: 'Registration & Signing In',
    titleNe: 'खाता दर्ता र साइन इन',
    answerEn:
      'Patients can register directly via Create Account. Doctors can register too, but clinical features unlock only after an administrator verifies uploaded credentials. Admin accounts cannot be self-registered.',
    answerNe:
      'बिरामीहरूले सिधै खाता बनाउनुहोस् बाट दर्ता गर्न सक्नुहुन्छ। डाक्टर खाताका लागि प्रमाणपत्र प्रमाणीकरण आवश्यक पर्छ।',
    links: [
      { route: '/register', labelEn: 'Create Account', labelNe: 'खाता बनाउनुहोस्' },
      { route: '/signin', labelEn: 'Sign In', labelNe: 'साइन इन' },
      { route: '/forgot-password', labelEn: 'Reset Password', labelNe: 'पासवर्ड रिसेट' },
    ],
  },
  {
    id: 'hospitals',
    keywordsEn: ['hospital', 'clinic', 'facility', 'nhfr', 'nearby', 'map', 'location', 'district', 'province'],
    keywordsNe: ['अस्पताल', 'क्लिनिक', 'नजिक', 'नक्सा', 'जिल्ला', 'प्रदेश'],
    titleEn: 'Locating Hospitals & Facilities',
    titleNe: 'अस्पताल र स्वास्थ्य संस्था खोज्ने तरिका',
    answerEn:
      'Use the Hospitals page to search by name, province, district, municipality, facility type, or service, switch to Map view, or opt into temporary location sorting without saving your coordinates.',
    answerNe:
      'अस्पताल पृष्ठमा नाम, प्रदेश, जिल्ला, नगरपालिका वा सेवाअनुसार खोज्नुहोस् वा नक्सा दृश्यमा हेर्नुहोस्।',
    links: [
      { route: '/hospitals', labelEn: 'Find Hospitals', labelNe: 'अस्पताल खोज्नुहोस्' },
    ],
  },
  {
    id: 'doctors',
    keywordsEn: ['doctor', 'physician', 'specialist', 'verified doctor', 'clinic hours', 'consultation'],
    keywordsNe: ['डाक्टर', 'चिकित्सक', 'विशेषज्ञ', 'प्रमाणित', 'परामर्श'],
    titleEn: 'Finding Verified Doctors',
    titleNe: 'प्रमाणित डाक्टर खोज्ने तरिका',
    answerEn:
      'Browse only verified doctors on the Doctors directory, filter by specialization, hospital, province, or consultation method (in-person or remote), and inspect qualifications and clinic schedule.',
    answerNe:
      'डाक्टर पृष्ठमा विशेषज्ञता, अस्पताल, स्थान वा परामर्श माध्यमअनुसार प्रमाणित चिकित्सकहरू खोज्न सकिन्छ।',
    links: [
      { route: '/doctors', labelEn: 'Find Doctors', labelNe: 'डाक्टर खोज्नुहोस्' },
    ],
  },
  {
    id: 'appointments',
    keywordsEn: ['appointment', 'book', 'booking', 'schedule', 'reschedule', 'visit', 'slot'],
    keywordsNe: ['अपोइन्टमेन्ट', 'बुकिङ', 'समय', 'भेट', 'पुनः तालिका'],
    titleEn: 'Booking & Managing Appointments',
    titleNe: 'अपोइन्टमेन्ट बुकिङ र व्यवस्थापन',
    answerEn:
      'Open any verified doctor profile to pick an open Nepal Time (UTC+05:45) slot and book. Manage upcoming visits, preparation questions, supporting files, and reschedules from My Appointments.',
    answerNe:
      'कुनै पनि प्रमाणित डाक्टरको प्रोफाइल खोलेर नेपाली समयअनुसार उपलब्ध समय छान्नुहोस् र अपोइन्टमेन्ट बुक गर्नुहोस्।',
    links: [
      { route: '/doctors', labelEn: 'Choose a Doctor', labelNe: 'डाक्टर छान्नुहोस्' },
      { route: '/appointments', labelEn: 'My Appointments', labelNe: 'मेरा अपोइन्टमेन्ट' },
    ],
  },
  {
    id: 'records',
    keywordsEn: ['record', 'report', 'lab', 'document', 'upload', 'summary', 'prescription', 'vault'],
    keywordsNe: ['रेकर्ड', 'रिपोर्ट', 'कागजात', 'अपलोड', 'सारांश', 'प्रेसक्रिप्सन'],
    titleEn: 'Medical Records & Prescriptions Vault',
    titleNe: 'मेडिकल रेकर्ड र प्रेसक्रिप्सन भण्डार',
    answerEn:
      'Store lab reports, test results, allergies, and visit summaries inside Medical Records using private encrypted storage with short-lived access links. Doctor-issued prescriptions stay immutable.',
    answerNe:
      'प्रयोगशाला रिपोर्ट, एलर्जी र भ्रमण सारांशहरू निजी सुरक्षित मेडिकल रेकर्ड खण्डमा राख्न सकिन्छ।',
    links: [
      { route: '/records', labelEn: 'Open Medical Records', labelNe: 'मेडिकल रेकर्ड' },
    ],
  },
  {
    id: 'medicines',
    keywordsEn: ['medicine', 'medication', 'pill', 'reminder', 'dose', 'refill', 'schedule', 'snooze'],
    keywordsNe: ['औषधि', 'रिमाइन्डर', 'मात्रा', 'रिफिल', 'तालिका'],
    titleEn: 'Medication Reminders & Daily Schedule',
    titleNe: 'औषधि रिमाइन्डर र दैनिक तालिका',
    answerEn:
      'Review active prescriptions and daily morning/afternoon/evening/custom schedules in Medicines, mark doses Taken/Skipped/Snoozed, track refills, and customize quiet hours or redacted lock-screen reminders.',
    answerNe:
      'औषधि पृष्ठमा बिहान/दिउँसो/बेलुकाका औषधि तालिका हेर्न, सेवन चिन्ह लगाउन र रिमाइन्डर समय मिलाउन सकिन्छ।',
    links: [
      { route: '/medicines', labelEn: 'My Medicines', labelNe: 'मेरा औषधिहरू' },
    ],
  },
  {
    id: 'maternal',
    keywordsEn: ['pregnancy', 'maternal', 'mother', 'antenatal', 'postnatal', 'newborn', 'baby', 'caregiver'],
    keywordsNe: ['गर्भावस्था', 'मातृ', 'आमा', 'प्रसूति', 'नवजात', 'शिशु', 'हेरचाहकर्ता'],
    titleEn: 'Pregnancy, Maternal & Newborn Care',
    titleNe: 'गर्भावस्था, मातृ र नवजात शिशु सेवा',
    answerEn:
      'Track optional pregnancy timelines, antenatal/postnatal visits, newborn checkups, and scoped caregiver sharing permissions—plus read reviewed WHO & Nepal MoHP maternal education without signing in.',
    answerNe:
      'गर्भावस्था र मातृ सेवा पृष्ठमा एन्टिनेटल/पोस्टनेटल तालिका, नवजात विवरण, हेरचाहकर्ता अनुमति र स्वास्थ्य शिक्षा पढ्न सकिन्छ।',
    links: [
      { route: '/maternal-care', labelEn: 'Pregnancy & Mother Care', labelNe: 'गर्भावस्था र आमा सेवा' },
    ],
  },
  {
    id: 'messages',
    keywordsEn: ['message', 'chat', 'call', 'video', 'audio', 'voice', 'webrtc', 'talk'],
    keywordsNe: ['सन्देश', 'च्याट', 'कल', 'भिडियो', 'अडियो', 'आवाज'],
    titleEn: 'Messaging, Voice Notes & Calls',
    titleNe: 'सन्देश, भ्वाइस नोट र अडियो/भिडियो कल',
    answerEn:
      'Signed-in patients and doctors with shared care relationships can exchange text messages, voice notes, private documents, and start audio or video consultation calls in Messages.',
    answerNe:
      'साइन इन भएका बिरामी र डाक्टरहरूले सन्देश खण्डबाट कुराकानी, भ्वाइस नोट र अडियो/भिडियो कल गर्न सक्नुहुन्छ।',
    links: [
      { route: '/messages', labelEn: 'Open Messages & Calls', labelNe: 'सन्देश र कल' },
    ],
  },
  {
    id: 'settings',
    keywordsEn: ['setting', 'theme', 'dark', 'light', 'language', 'nepali', 'english', 'easy mode', 'privacy', 'accessibility'],
    keywordsNe: ['सेटिङ', 'थिम', 'डार्क', 'भाषा', 'नेपाली', 'अंग्रेजी', 'सजिलो मोड', 'गोपनीयता'],
    titleEn: 'Settings, Language, Theme & Accessibility',
    titleNe: 'सेटिङ, भाषा, थिम र पहुँच सुविधा',
    answerEn:
      'Adjust light or dark theme, accent color, English/Nepali language, notification preferences, Easy Mode, or read-aloud settings under Settings.',
    answerNe:
      'सेटिङ पृष्ठबाट लाइट/डार्क थिम, नेपाली/अंग्रेजी भाषा, सूचना प्राथमिकता र सजिलो मोड परिवर्तन गर्न सकिन्छ।',
    links: [
      { route: '/settings', labelEn: 'Open Settings', labelNe: 'सेटिङ खोल्नुहोस्' },
      { route: '/profile', labelEn: 'Edit Profile', labelNe: 'प्रोफाइल' },
    ],
  },
  {
    id: 'support',
    keywordsEn: ['contact', 'support', 'help', 'human', 'ticket', 'issue', 'bug', 'feedback'],
    keywordsNe: ['सम्पर्क', 'सहयोग', 'सहायता', 'मानव', 'समस्या', 'सुझाव'],
    titleEn: 'Contact Human Support & Help Centre',
    titleNe: 'सहायता र मानव सपोर्ट सम्पर्क',
    answerEn:
      'Need human assistance with your account or portal usage? Browse the Help Centre, check FAQs, or send a support request through the Contact form.',
    answerNe:
      'खाता वा पोर्टल प्रयोगमा सहायता चाहिएमा सहायता केन्द्र, बारम्बार सोधिने प्रश्न वा सम्पर्क फारम प्रयोग गर्नुहोस्।',
    links: [
      { route: '/contact', labelEn: 'Contact Support', labelNe: 'सम्पर्क फारम' },
      { route: '/help', labelEn: 'Help Centre', labelNe: 'सहायता केन्द्र' },
      { route: '/faq', labelEn: 'Browse FAQs', labelNe: 'FAQ हेर्नुहोस्' },
    ],
  },
  {
    id: 'ai_assistant',
    keywordsEn: ['ai assistant', 'health assistant', 'medical term', 'explain report', 'health education'],
    keywordsNe: ['एआई सहायक', 'स्वास्थ्य सहायक', 'चिकित्सीय शब्द', 'स्वास्थ्य शिक्षा'],
    titleEn: 'AI Health Assistant (Educational Tab)',
    titleNe: 'एआई स्वास्थ्य सहायक (शैक्षिक ट्याब)',
    answerEn:
      'The Portal Guide helps only with site navigation and FAQs. For general educational health explanations or simplifying medical terms, visit the dedicated AI Health Assistant tab.',
    answerNe:
      'पोर्टल गाइड वेबसाइट नेभिगेसनका लागि मात्र हो। सामान्य स्वास्थ्य शिक्षा बुझ्न एआई स्वास्थ्य सहायक ट्याबमा जानुहोस्।',
    links: [
      { route: '/ai-assistant', labelEn: 'Open AI Health Assistant', labelNe: 'एआई स्वास्थ्य सहायक' },
    ],
  },
];

const CLINICAL_QUESTION_REGEX =
  /\b(symptom|pain|fever|cough|rash|headache|medicine dose|dosage|should i take|prescribe|diagnose|infection|blood pressure|diabetes|chest|pregnant week|side effect)\b|(लक्षण|ज्वरो|खोकी|दुखाइ|औषधि खाने|रोग|निदान)/i;

export function getContextAwareGuideSuggestions(
  currentPath: string,
  language: 'en' | 'ne'
): GuideSuggestedLink[] {
  const isNe = language === 'ne';
  if (currentPath.startsWith('/hospitals')) {
    return [
      { route: '/doctors', label: isNe ? 'डाक्टर खोज्नुहोस्' : 'Find Doctors' },
      { route: '/emergency', label: isNe ? 'आकस्मिक १०२' : 'Emergency (102)', tone: 'emergency' },
    ];
  }
  if (currentPath.startsWith('/doctors') || currentPath.startsWith('/appointments')) {
    return [
      { route: '/appointments', label: isNe ? 'मेरा अपोइन्टमेन्ट' : 'My Appointments' },
      { route: '/messages', label: isNe ? 'सन्देश र कल' : 'Messages & Calls' },
    ];
  }
  if (currentPath.startsWith('/records') || currentPath.startsWith('/medicines')) {
    return [
      { route: '/medicines', label: isNe ? 'औषधि रिमाइन्डर' : 'Medicine Reminders' },
      { route: '/ai-assistant', label: isNe ? 'एआई स्वास्थ्य सहायक' : 'AI Health Assistant' },
    ];
  }
  return [
    { route: '/hospitals', label: isNe ? 'अस्पताल खोज्नुहोस्' : 'Find Hospitals' },
    { route: '/doctors', label: isNe ? 'डाक्टर खोज्नुहोस्' : 'Find Doctors' },
    { route: '/onboarding', label: isNe ? 'सुरुआती गाइड' : 'Guided Tour' },
    { route: '/contact', label: isNe ? 'सपोर्ट सम्पर्क' : 'Contact Support' },
  ];
}

export function resolvePortalGuideQuery(params: {
  query: string;
  language: 'en' | 'ne';
  faqItems: readonly FaqContentItem[];
  currentPath?: string;
}): PortalGuideReply {
  const q = params.query.trim();
  const isNe = params.language === 'ne';
  const id = `pg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // 1. Immediate emergency referral
  const em = detectEmergencySignal(q);
  if (em.isEmergency) {
    return {
      id,
      matchedFrom: 'emergency_guard',
      title: isNe ? 'तुरुन्त आकस्मिक सेवा (१०२)' : 'Immediate Emergency Referral (102)',
      answer: isNe
        ? 'पोर्टल गाइड वेबसाइट नेभिगेसन सहायक मात्र हो। यदि यो चिकित्सकीय आकस्मिक अवस्था हो भने तुरुन्त नेपाल एम्बुलेन्स १०२ वा नजिकको अस्पतालको आकस्मिक कक्षमा सम्पर्क गर्नुहोस्।'
        : 'Portal Guide is a navigation helper only. If this is an urgent medical situation in Nepal, please call 102 Ambulance or go to the nearest emergency room immediately.',
      links: [
        { route: '/emergency', label: isNe ? 'आकस्मिक नम्बरहरू (१०२)' : 'Emergency Numbers (102)', tone: 'emergency' },
        { route: '/hospitals', label: isNe ? 'नजिकका अस्पताल' : 'Nearby Hospitals' },
      ],
    };
  }

  // 2. Separate Portal Guide strictly from clinical/symptom/dosage inquiries
  if (CLINICAL_QUESTION_REGEX.test(q)) {
    return {
      id,
      matchedFrom: 'medical_boundary',
      title: isNe ? 'पोर्टल गाइड चिकित्सा सहायक होइन' : 'Portal Guide is not a medical assistant',
      answer: isNe
        ? 'म स्वास्थ्य सेतु को नेभिगेसन र FAQ गाइड हुँ र स्वास्थ्य लक्षण वा औषधिबारे सल्लाह दिन सक्दिन। सामान्य स्वास्थ्य शिक्षाको लागि एआई स्वास्थ्य सहायक प्रयोग गर्नुहोस् वा प्रमाणित डाक्टरसँग परामर्श लिनुहोस्।'
        : 'I am SwasthyaSetu’s navigation and FAQ guide and cannot answer medical symptom or dosage questions. For general health education, open the separate AI Health Assistant tab, or consult a verified doctor.',
      links: [
        { route: '/ai-assistant', label: isNe ? 'एआई स्वास्थ्य सहायक खोल्नुहोस्' : 'Open AI Health Assistant' },
        { route: '/doctors', label: isNe ? 'प्रमाणित डाक्टर खोज्नुहोस्' : 'Find a Verified Doctor' },
        { route: '/emergency', label: isNe ? 'आकस्मिक (१०२)' : 'Emergency (102)', tone: 'emergency' },
      ],
    };
  }

  const lower = q.toLowerCase();

  // 3. Score curated platform workflow topics
  let bestTopic: GuideTopic | null = null;
  let bestTopicScore = 0;
  for (const topic of GUIDE_TOPICS) {
    const words = [...topic.keywordsEn, ...topic.keywordsNe];
    let score = 0;
    for (const kw of words) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestTopicScore) {
      bestTopicScore = score;
      bestTopic = topic;
    }
  }

  // 4. Score FAQ items from existing bilingual FAQ repository
  const tokens = lower.split(/\s+/).filter((t) => t.length >= 2);
  let bestFaq: FaqContentItem | null = null;
  let bestFaqScore = 0;
  for (const faq of params.faqItems) {
    const haystack = `${faq.question} ${faq.answer} ${faq.category}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 1;
    }
    if (score > bestFaqScore) {
      bestFaqScore = score;
      bestFaq = faq;
    }
  }

  if (bestTopic && bestTopicScore >= 2) {
    return {
      id,
      matchedFrom: 'guide_flow',
      title: isNe ? bestTopic.titleNe : bestTopic.titleEn,
      answer: isNe ? bestTopic.answerNe : bestTopic.answerEn,
      links: bestTopic.links.map((l) => ({
        route: l.route,
        label: isNe ? l.labelNe : l.labelEn,
        tone: l.tone,
      })),
    };
  }

  if (bestFaq && bestFaqScore >= 2) {
    const links: GuideSuggestedLink[] = [];
    if (bestFaq.relatedRoute) {
      links.push({
        route: bestFaq.relatedRoute as RoutePath,
        label: bestFaq.relatedLabel || (isNe ? 'सम्बन्धित पृष्ठ खोल्नुहोस्' : 'Open related page'),
      });
    }
    links.push({ route: '/faq', label: isNe ? 'सबै FAQ हेर्नुहोस्' : 'Browse all FAQs' });
    return {
      id,
      matchedFrom: 'faq_match',
      title: bestFaq.question,
      answer: bestFaq.answer,
      links,
    };
  }

  // 5. Honest fallback (never fabricate answers)
  return {
    id,
    matchedFrom: 'fallback',
    title: isNe ? 'सटीक मेल खाने जानकारी भेटिएन' : 'No exact Portal Guide match found',
    answer: isNe
      ? 'यस प्रश्नको सटीक उत्तर हाम्रो पोर्टल गाइड ज्ञान आधारमा फेला परेन। कृपया FAQ खोज्नुहोस्, सहायता केन्द्र हेर्नुहोस् वा मानव सपोर्ट टोलीलाई सम्पर्क गर्नुहोस्।'
      : 'I do not have an exact match for that in our deterministic portal guide and FAQ base, so I will not guess. You can browse FAQs, visit the Help Centre, or contact human support.',
    links: [
      { route: '/faq', label: isNe ? 'FAQ खोज्नुहोस्' : 'Search FAQs' },
      { route: '/help', label: isNe ? 'सहायता केन्द्र' : 'Help Centre' },
      { route: '/contact', label: isNe ? 'मानव सपोर्ट सम्पर्क' : 'Contact Human Support' },
      ...(params.currentPath
        ? getContextAwareGuideSuggestions(params.currentPath, params.language).slice(0, 1)
        : []),
    ],
  };
}

export function isClinicalPortalQuery(query: string): boolean {
  return CLINICAL_QUESTION_REGEX.test(query.trim());
}

export function findPortalGuideSuggestedLinks(params: {
  query: string;
  language: 'en' | 'ne';
  faqItems: readonly FaqContentItem[];
  currentPath?: string;
}): GuideSuggestedLink[] {
  const resolved = resolvePortalGuideQuery(params);
  if (resolved.matchedFrom === 'guide_flow' || resolved.matchedFrom === 'faq_match' || resolved.matchedFrom === 'medical_boundary' || resolved.matchedFrom === 'emergency_guard') {
    return resolved.links.slice(0, 3);
  }
  return params.currentPath ? getContextAwareGuideSuggestions(params.currentPath, params.language).slice(0, 2) : [];
}

export function isFollowUpPortalQuery(query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return false;
  const wordCount = trimmed.split(/\s+/).length;
  if (
    /^(and |what about|how about|where is it|where is that|can i|do i|why|more|details|tell me more|explain|next|that|this|yes|no|ok|okay|नेपालीमा|अनि|त्यो|कहाँ|कसरी|थप)\b/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return wordCount <= 4 && /\b(it|that|this|them|there|those|त्यो|यो|त्यहाँ)\b/i.test(trimmed);
}

const COMPACT_ROUTE_SUMMARY = [
  '/ (Home), /hospitals (Hospitals & Map), /doctors (Verified Doctors), /appointments (Book/Manage Visits UTC+05:45)',
  '/medicines (Prescriptions & Reminders), /maternal-care (Pregnancy & Mother Care), /records (Private Medical Records)',
  '/messages (Chat & Video Calls), /ai-assistant (BYOK Educational Health AI), /easy-mode (Large Text & Read-Aloud)',
  '/onboarding (Guided Tour), /settings (Theme/Language), /profile (Account), /signin & /register & /forgot-password (Auth)',
  '/emergency (Nepal 102/100/101), /faq (FAQ), /help (Help Centre), /contact (Human Support)',
].join('\n');

export function buildConcisePortalGuideContext(
  faqItems: readonly FaqContentItem[],
  language: 'en' | 'ne',
  query: string,
  currentPath = '/'
): string {
  const lower = query.trim().toLowerCase();
  const tokens = lower.split(/\s+/).filter((t) => t.length >= 2);

  let matchedTopicText = '';
  let bestTopicScore = 0;
  for (const topic of GUIDE_TOPICS) {
    let score = 0;
    for (const kw of [...topic.keywordsEn, ...topic.keywordsNe]) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestTopicScore) {
      bestTopicScore = score;
      matchedTopicText = language === 'ne' ? topic.answerNe : topic.answerEn;
    }
  }

  const rankedFaqs = faqItems
    .filter((item) => !/phase\s*[12]\b|not yet\b/i.test(item.answer))
    .map((item) => {
      const haystack = `${item.question} ${item.answer} ${item.category}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (haystack.includes(tok)) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((entry) => `Q: ${entry.item.question}\nA: ${entry.item.answer}`);

  const topicBlock = matchedTopicText ? `\n\nWORKFLOW GUIDE:\n${matchedTopicText}` : '';
  const faqBlock =
    rankedFaqs.length > 0
      ? `\n\nRELEVANT FAQ:\n${rankedFaqs.join('\n')}`
      : '';

  return `Language: ${language === 'ne' ? 'Nepali (नेपाली)' : 'English'} | Page: ${currentPath || '/'}\nROUTES:\n${COMPACT_ROUTE_SUMMARY}${topicBlock}${faqBlock}`;
}

export function buildPortalGuideKnowledgeContext(
  faqItems: readonly FaqContentItem[],
  language: 'en' | 'ne'
): string {
  const routeOverview = [
    '- / (Home): SwasthyaSetu overview, Quick Access, Healthcare Services',
    '- /hospitals (Hospitals): Search verified hospitals, clinics, pharmacies, map view & province/district filters',
    '- /doctors (Doctors): Search verified doctors by specialty, language, hospital, in-person or remote',
    '- /appointments (Appointments): Book & manage visits in Nepal Time (UTC+05:45)',
    '- /medicines (Medicines): Prescriptions, daily medication reminders, refill tracking, quiet hours',
    '- /maternal-care (Pregnancy & Mother Care): Antenatal/postnatal care timelines, newborn checkups, caregiver access, maternal education',
    '- /records (Medical Records): Private encrypted lab reports, prescriptions & health timeline',
    '- /messages (Messages & Calls): Direct chat, voice notes & audio/video consultations',
    '- /ai-assistant (AI Health Assistant): Separate educational health tool using the patient’s optional own Gemini API key (BYOK)',
    '- /easy-mode (Easy Mode): Larger text, simplified controls & read-aloud helpers',
    '- /onboarding (Guided Tour): 11-step introduction to SwasthyaSetu',
    '- /settings (Settings): Light/dark theme, color palette, English/Nepali language, notifications',
    '- /profile (Profile): Account details and preferences',
    '- /signin, /register, /forgot-password (Auth): Sign in, create account, or reset password',
    '- /emergency (Emergency): Nepal Ambulance 102, Police 100, Fire 101 & emergency preparedness',
    '- /faq (FAQ), /help (Help Centre), /contact (Contact Support): Official help & human support form',
  ].join('\n');

  const faqText = faqItems
    .slice(0, 20)
    .map((item) => `Q: ${item.question}\nA: ${item.answer}`)
    .join('\n\n');

  return `Language priority: ${language === 'ne' ? 'Nepali (नेपाली)' : 'English'}\n\nPLATFORM PAGES & FEATURES:\n${routeOverview}\n\nOFFICIAL FAQ KNOWLEDGE:\n${faqText}`;
}
