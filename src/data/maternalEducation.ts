export type MaternalEducationCategory =
  | 'antenatal'
  | 'postnatal'
  | 'appointments'
  | 'newborn'
  | 'support'
  | 'urgent_warning';

export interface MaternalEducationTopic {
  id: string;
  category: MaternalEducationCategory;
  titleEn: string;
  titleNe: string;
  summaryEn: string;
  summaryNe: string;
  keyPointsEn: string[];
  keyPointsNe: string[];
  sourceName: string;
  sourceUrl: string;
  reviewedOn: string;
}

export const MATERNAL_EDUCATION_REVIEW_DATE = '2026-12-22';

export const MATERNAL_EDUCATION_TOPICS: MaternalEducationTopic[] = [
  {
    id: 'who-anc-overview',
    category: 'antenatal',
    titleEn: 'Routine Antenatal Checkups Overview',
    titleNe: 'नियमित गर्भवती जाँचको सामान्य जानकारी',
    summaryEn:
      'Regular checkups with a qualified health worker help monitor maternal and fetal wellbeing, answer questions, and coordinate timely care throughout pregnancy.',
    summaryNe:
      'तालिमप्राप्त स्वास्थ्यकर्मीसँगको नियमित जाँचले आमा र शिशुको स्वास्थ्यको जानकारी राख्न, प्रश्नहरू सोध्न र समयमै सेवा समन्वय गर्न मद्दत गर्छ।',
    keyPointsEn: [
      'Schedule routine visits early with your chosen maternity clinic or hospital.',
      'Bring previous lab reports, prescriptions, and a list of questions to each checkup.',
      'Discuss nutrition, rest, and approved supplements directly with your clinician rather than self-medicating.',
    ],
    keyPointsNe: [
      'आफ्नो रोजाइको अस्पताल वा प्रसूति केन्द्रमा छिट्टै नियमित जाँचको समय लिनुहोस्।',
      'प्रत्येक जाँचमा पुराना रिपोर्ट, प्रेस्क्रिप्सन र आफ्ना प्रश्नहरू साथमा लैजानुहोस्।',
      'आहार, आराम र आवश्यक औषधिबारे आफैँ निर्णय नगरी स्वास्थ्यकर्मीसँग सल्लाह लिनुहोस्।',
    ],
    sourceName: 'World Health Organization (WHO) — Antenatal Care Recommendations',
    sourceUrl: 'https://www.who.int/publications/i/item/9789241549912',
    reviewedOn: MATERNAL_EDUCATION_REVIEW_DATE,
  },
  {
    id: 'mohp-fwd-maternal',
    category: 'appointments',
    titleEn: 'Preparing for Maternity Visits in Nepal',
    titleNe: 'नेपालमा मातृ सेवा जाँचको तयारी',
    summaryEn:
      'Nepal’s Ministry of Health and Population promotes planned antenatal visits and skilled birth attendance at accredited health facilities.',
    summaryNe:
      'नेपालको स्वास्थ्य तथा जनसंख्या मन्त्रालयले मान्यताप्राप्त स्वास्थ्य संस्थामा योजनाबद्ध गर्भवती जाँच र दक्ष प्रसूति सेवा लिन प्रोत्साहित गर्छ।',
    keyPointsEn: [
      'Keep emergency transport plans and an emergency contact phone number ready.',
      'Save verified hospital addresses and contact numbers from the Hospitals directory.',
      'Ask your facility about government-supported safe motherhood services available in your district.',
    ],
    keyPointsNe: [
      'आकस्मिक यातायात योजना र आपतकालीन सम्पर्क नम्बर सधैँ तयार राख्नुहोस्।',
      'अस्पताल निर्देशिकाबाट नजिकका स्वास्थ्य संस्थाको ठेगाना र सम्पर्क नम्बर सेभ गर्नुहोस्।',
      'आफ्नो जिल्लामा उपलब्ध सरकारी सुरक्षित मातृत्व सेवाबारे स्वास्थ्य संस्थामा जानकारी लिनुहोस्।',
    ],
    sourceName: 'Nepal Ministry of Health and Population — Family Welfare Division (FWD)',
    sourceUrl: 'https://mohp.gov.np/en',
    reviewedOn: MATERNAL_EDUCATION_REVIEW_DATE,
  },
  {
    id: 'who-postnatal-overview',
    category: 'postnatal',
    titleEn: 'Postnatal Checkups & Recovery Care',
    titleNe: 'सुत्केरी पछिको जाँच र हेरचाह',
    summaryEn:
      'The weeks following childbirth are important for both the mother’s recovery and the newborn’s transition. Planned follow-up visits support physical and emotional wellbeing.',
    summaryNe:
      'सुत्केरी पछिका हप्ताहरू आमाको स्वास्थ्य लाभ र नवजात शिशुको हेरचाहका लागि महत्त्वपूर्ण हुन्छन्। योजनाबद्ध फलो-अप जाँचले शारीरिक तथा मानसिक स्वास्थ्यमा सहयोग पुर्‍याउँछ।',
    keyPointsEn: [
      'Attend scheduled postnatal follow-up appointments even if you feel well.',
      'Keep clinician discharge summaries and instructions stored securely in your private records.',
      'Speak openly with your doctor or midwife about pain, fatigue, mood changes, or feeding questions.',
    ],
    keyPointsNe: [
      'राम्रो महसुस भए पनि निर्धारित सुत्केरी पछिको फलो-अप जाँचमा जानुहोस्।',
      'अस्पतालबाट दिइएको डिस्चार्ज सारांश र निर्देशनहरू निजी रेकर्डमा सुरक्षित राख्नुहोस्।',
      'दुखाइ, थकान, मनको परिवर्तन वा स्तनपान सम्बन्धी प्रश्नबारे चिकित्सक वा मिडवाइफसँग खुलेर कुरा गर्नुहोस्।',
    ],
    sourceName: 'World Health Organization (WHO) — Postnatal Care Recommendations',
    sourceUrl: 'https://www.who.int/publications/i/item/9789240045989',
    reviewedOn: MATERNAL_EDUCATION_REVIEW_DATE,
  },
  {
    id: 'who-newborn-general',
    category: 'newborn',
    titleEn: 'Newborn General Care & Follow-Up Logging',
    titleNe: 'नवजात शिशुको सामान्य हेरचाह र फलो-अप',
    summaryEn:
      'Keep track of newborn birth records, clinic checkups, vaccination dates, and clinician-entered growth notes in one private place linked to your guardian account.',
    summaryNe:
      'नवजात शिशुको जन्म विवरण, स्वास्थ्य जाँच, खोप मिति र चिकित्सकले राखेका वृद्धि सम्बन्धी विवरणहरू आफ्नो अभिभावक खातामा निजी रूपमा सुरक्षित राख्नुहोस्।',
    keyPointsEn: [
      'Follow your pediatrician’s or local health facility’s official immunization schedule.',
      'Record weight or checkup dates only as factual notes alongside the clinician’s advice.',
      'Store hospital birth summaries and clinic cards privately with guardian consent.',
    ],
    keyPointsNe: [
      'बाल रोग विशेषज्ञ वा स्थानीय स्वास्थ्य संस्थाको आधिकारिक खोप तालिका पालना गर्नुहोस्।',
      'तौल वा जाँचका मितिहरू चिकित्सकको सल्लाहसँगै तथ्यगत नोटका रूपमा मात्र राख्नुहोस्।',
      'अस्पतालको जन्म सारांश र क्लिनिक कार्डहरू अभिभावकको सहमतिमा निजी रूपमा राख्नुहोस्।',
    ],
    sourceName: 'World Health Organization (WHO) — Newborn Health Overview',
    sourceUrl: 'https://www.who.int/health-topics/newborn-health',
    reviewedOn: MATERNAL_EDUCATION_REVIEW_DATE,
  },
  {
    id: 'who-maternal-support',
    category: 'support',
    titleEn: 'Support for Mothers & Trusted Caregivers',
    titleNe: 'आमा र विश्वसनीय सहयोगीहरूका लागि जानकारी',
    summaryEn:
      'Having a trusted partner, family member, or caregiver assist with appointments and reminders can make maternal care calmer while keeping privacy in your control.',
    summaryNe:
      'जाँच र रिमाइन्डरमा विश्वसनीय जीवनसाथी, परिवारको सदस्य वा सहयोगीको साथ हुँदा मातृ सेवा सहज हुन्छ र गोपनीयता तपाईँकै नियन्त्रणमा रहन्छ।',
    keyPointsEn: [
      'Share only the specific sections you choose—never share your entire medical history automatically.',
      'You can review active caregiver permissions and revoke access at any time.',
      'Ask your healthcare provider about local maternal support groups or counseling resources.',
    ],
    keyPointsNe: [
      'आफूले चाहेको विशेष भाग मात्र साझा गर्नुहोस्—सबै मेडिकल इतिहास स्वतः साझा कहिल्यै हुँदैन।',
      'सक्रिय सहयोगी अनुमतिहरू जुनसुकै बेला हेर्न र हटाउन सकिन्छ।',
      'स्थानीय मातृ सहयोग समूह वा परामर्श सेवाबारे स्वास्थ्यकर्मीसँग सोध्नुहोस्।',
    ],
    sourceName: 'World Health Organization (WHO) — Maternal Health',
    sourceUrl: 'https://www.who.int/health-topics/maternal-health',
    reviewedOn: MATERNAL_EDUCATION_REVIEW_DATE,
  },
  {
    id: 'urgent-seek-care',
    category: 'urgent_warning',
    titleEn: 'When to Seek Urgent Medical Care',
    titleNe: 'कहिले तुरुन्त स्वास्थ्य सेवा लिने',
    summaryEn:
      'SwasthyaSetu is not an emergency service and cannot evaluate symptoms. If a mother or newborn experiences sudden, severe, or worrying symptoms, contact emergency care or visit the nearest hospital right away.',
    summaryNe:
      'स्वास्थ्य सेतु आपतकालीन सेवा होइन र लक्षणहरूको मूल्याङ्कन गर्न सक्दैन। आमा वा नवजात शिशुमा अचानक वा गम्भीर लक्षण देखिए तुरुन्त आपतकालीन सेवामा सम्पर्क गर्नुहोस् वा नजिकको अस्पताल जानुहोस्।',
    keyPointsEn: [
      'Call Nepal Ambulance Service at 102 or go directly to the nearest emergency department.',
      'Do not wait for an online message, appointment confirmation, or app reminder during urgent situations.',
      'Bring your maternity card, emergency contact, and current list of medicines if safe to do so.',
    ],
    keyPointsNe: [
      'नेपाल एम्बुलेन्स सेवा १०२ मा फोन गर्नुहोस् वा तुरुन्त नजिकको अस्पतालको आकस्मिक कक्षमा जानुहोस्।',
      'आपतकालीन अवस्थामा अनलाइन सन्देश, अपोइन्टमेन्ट पुष्टि वा रिमाइन्डरको प्रतीक्षा नगर्नुहोस्।',
      'सम्भव भएमा आफ्नो मातृ कार्ड, आपतकालीन सम्पर्क नम्बर र हाल लिइरहेका औषधिको सूची साथमा लैजानुहोस्।',
    ],
    sourceName: 'Nepal Ambulance Service (102) & WHO Maternal Emergency Guidance',
    sourceUrl: 'https://www.who.int/health-topics/maternal-health',
    reviewedOn: MATERNAL_EDUCATION_REVIEW_DATE,
  },
];
