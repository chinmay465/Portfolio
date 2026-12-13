import { searchKey } from './text';

/**
 * Topics people follow GRs for. Each has Marathi phrases as they appear in GR titles and text,
 * and the English words people type. Tags come from the title first, then the PDF text.
 */
export interface Topic {
  id: string;
  en: string;
  mr: string;
  phrases: string[];
}

export const TOPICS: Topic[] = [
  { id: 'da', en: 'DA', mr: 'महागाई भत्ता', phrases: ['महागाई भत्ता', 'महागाई भत्त्या', 'महागाई भत्याच्या', 'dearness allowance', 'da hike'] },
  { id: 'pay', en: 'Pay & allowances', mr: 'वेतन व भत्ते', phrases: ['वेतन आयोग', 'वेतनश्रेणी', 'वेतननिश्चिती', 'घरभाडे भत्ता', 'प्रवास भत्ता', 'pay commission', 'pay scale', 'hra'] },
  { id: 'transfer', en: 'Transfers', mr: 'बदली', phrases: ['बदली', 'बदल्या', 'बदल्यांचे', 'बदलीने', 'transfer'] },
  { id: 'recruitment', en: 'Recruitment', mr: 'पदभरती', phrases: ['पदभरती', 'पद भरती', 'सरळसेवा', 'भरती प्रक्रिया', 'recruitment', 'vacancy'] },
  { id: 'posts', en: 'Posts created', mr: 'पदनिर्मिती', phrases: ['पदनिर्मिती', 'पदे निर्माण', 'पदांना मान्यता', 'पदे मंजूर', 'post creation'] },
  { id: 'promotion', en: 'Promotions', mr: 'पदोन्नती', phrases: ['पदोन्नती', 'पदोन्नतीने', 'promotion'] },
  { id: 'pension', en: 'Pension', mr: 'निवृत्तीवेतन', phrases: ['निवृत्तीवेतन', 'निवृत्ती वेतन', 'कुटुंब निवृत्तीवेतन', 'सेवानिवृत्ती', 'पेन्शन', 'pension', 'retirement'] },
  { id: 'teachers', en: 'Teachers & schools', mr: 'शिक्षक व शाळा', phrases: ['शिक्षक', 'शिक्षकेतर', 'शाळा', 'मुख्याध्यापक', 'teacher', 'school'] },
  { id: 'funds', en: 'Funds released', mr: 'निधी वितरण', phrases: ['निधी वितरित', 'निधी वितरण', 'निधी उपलब्ध', 'अनुदान वितरित', 'प्रशासकीय मान्यता', 'funds released', 'grant'] },
  { id: 'scheme', en: 'Schemes', mr: 'योजना', phrases: ['योजना', 'योजनेअंतर्गत', 'scheme', 'yojana'] },
  { id: 'holiday', en: 'Holidays & leave', mr: 'सुट्टी व रजा', phrases: ['सुट्टी', 'सुटी', 'रजा', 'holiday', 'leave'] },
  { id: 'farmers', en: 'Farmers', mr: 'शेतकरी', phrases: ['शेतकरी', 'शेतकऱ्यांना', 'पीक', 'कर्जमाफी', 'नुकसान भरपाई', 'farmer', 'crop'] },
  { id: 'health', en: 'Health', mr: 'आरोग्य', phrases: ['आरोग्य', 'रुग्णालय', 'वैद्यकीय', 'hospital', 'health'] },
  { id: 'budget', en: 'Budget heads', mr: 'लेखाशीर्ष', phrases: ['लेखाशीर्ष', 'लेखाशिर्ष', 'उद्दिष्टशीर्ष', 'अर्थसंकल्प', 'पुरवणी मागणी', 'budget head', 'supplementary demand'] },
  { id: 'cadre', en: 'Cadres & service rules', mr: 'संवर्ग व सेवा नियम', phrases: ['संवर्ग', 'सेवाप्रवेश', 'आकृतिबंध', 'अराजपत्रित', 'राजपत्रित', 'recruitment rules', 'cadre'] },
  { id: 'committee', en: 'Committees', mr: 'समिती', phrases: ['समिती', 'अभ्यासगट', 'कार्यगट', 'committee', 'task force'] },
  { id: 'awards', en: 'Awards & campaigns', mr: 'पुरस्कार व अभियान', phrases: ['पुरस्कार', 'अभियान', 'स्पर्धा', 'award', 'campaign'] },
  { id: 'appointment', en: 'Appointments', mr: 'नियुक्ती', phrases: ['नियुक्ती', 'नियुक्त', 'प्रतिनियुक्ती', 'appointment'] },
];

const TOPIC_KEYS = TOPICS.map((t) => ({ id: t.id, keys: t.phrases.map(searchKey) }));

/** Whole-word-ish containment: the phrase must start at a word boundary. */
export function containsPhrase(haystackKey: string, phraseKey: string): boolean {
  if (!phraseKey) return false;
  const padded = ` ${haystackKey} `;
  // Latin phrases must match whole words ("da" must not match "data"); Marathi phrases
  // only need to start a word, because Marathi adds case endings ("बदलीने", "शिक्षकांच्या").
  if (/^[a-z0-9 %]+$/.test(phraseKey)) return padded.includes(` ${phraseKey} `);
  return padded.includes(` ${phraseKey}`);
}

/** Topic ids found in a title and (optionally) the body text, title matches first. */
export function topicsFor(title: string, body = ''): string[] {
  const titleKey = searchKey(title);
  const bodyKey = searchKey(body.slice(0, 4000));
  const fromTitle = TOPIC_KEYS.filter((t) => t.keys.some((k) => containsPhrase(titleKey, k))).map((t) => t.id);
  if (fromTitle.length) return fromTitle;
  // Body text is noisy and long, so only take the strongest single signal from it.
  const counts = TOPIC_KEYS.map((t) => ({
    id: t.id,
    n: t.keys.reduce((sum, k) => sum + (k ? ` ${bodyKey}`.split(` ${k}`).length - 1 : 0), 0),
  })).filter((c) => c.n >= 2);
  counts.sort((a, b) => b.n - a.n);
  return counts.slice(0, 1).map((c) => c.id);
}

export function topicById(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id);
}
