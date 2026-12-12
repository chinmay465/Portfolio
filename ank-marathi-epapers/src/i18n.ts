import type { Lang } from './data/papers'

const strings = {
  appName: { mr: 'अंक', en: 'Ank' },
  tagline: { mr: 'आजचे मराठी ई-पेपर, एकाच ठिकाणी', en: "Today's Marathi epapers, in one place" },
  readCount: {
    mr: (read: string, total: string) => `${total} पैकी ${read} वाचले`,
    en: (read: string, total: string) => `${read} of ${total} read`,
  },
  allRead: { mr: 'आजचे सर्व अंक वाचून झाले', en: "You've opened every paper today" },
  search: { mr: 'वृत्तपत्र शोधा', en: 'Search papers' },
  filters: { mr: 'शोध आणि निवड', en: 'Search and filters' },
  city: { mr: 'तुमचे शहर', en: 'Your city' },
  anyCity: { mr: 'सर्व शहरे', en: 'All cities' },
  favourites: { mr: 'आवडती वृत्तपत्रे', en: 'Favourites' },
  others: { mr: 'इतर वृत्तपत्रे', en: 'More papers' },
  all: { mr: 'सर्व वृत्तपत्रे', en: 'All papers' },
  open: { mr: 'ई-पेपर उघडा', en: 'Open epaper' },
  since: { mr: 'स्थापना', en: 'Since' },
  from: { mr: 'मुख्यालय', en: 'Based in' },
  editions: {
    mr: (n: string) => `${n} आवृत्त्या`,
    en: (n: string) => `${n} editions`,
  },
  opensDated: {
    mr: (c: string, d: string) => `${c} आवृत्ती, ${d}`,
    en: (c: string, d: string) => `${c} edition, ${d}`,
  },
  opensLatest: {
    mr: (c: string) => `${c} आवृत्ती, ताजा अंक`,
    en: (c: string) => `${c} edition, latest issue`,
  },
  pickOnSite: {
    mr: (c: string) => `${c} आवृत्ती साइटवर निवडा`,
    en: (c: string) => `Pick the ${c} edition on the site`,
  },
  notInCity: {
    // "पुणे आवृत्ती …" reads naturally for every city; "पुणे साठी" would need the inflected "पुण्यासाठी".
    mr: (c: string) => `${c} आवृत्ती उपलब्ध नाही`,
    en: (c: string) => `Not available for ${c}`,
  },
  opensHome: { mr: 'मुख्य ई-पेपर उघडेल', en: 'Opens the main epaper' },
  issueDate: { mr: 'अंकाची तारीख', en: 'Issue date' },
  istLabel: { mr: 'भारतीय प्रमाणवेळेनुसार', en: 'India time (IST)' },
  today: { mr: 'आज', en: 'Today' },
  addFav: { mr: 'आवडत्यांमध्ये जोडा', en: 'Add to favourites' },
  removeFav: { mr: 'आवडत्यांमधून काढा', en: 'Remove from favourites' },
  readToday: { mr: 'आज वाचले', en: 'Read today' },
  markUnread: { mr: 'वाचल्याची खूण काढा', en: 'Mark as unread' },
  emptyTitle: { mr: 'एकही वृत्तपत्र सापडले नाही', en: 'No papers match' },
  emptyBody: {
    mr: 'दुसरे नाव शोधून पाहा.',
    en: 'Try a different name.',
  },
  clear: { mr: 'शोध साफ करा', en: 'Clear search' },
  theme: { mr: 'रंगसंगती बदला', en: 'Switch theme' },
  language: { mr: 'Switch to English', en: 'मराठीत पाहा' },
  footer: {
    mr: 'प्रत्येक दुवा प्रकाशकाच्या अधिकृत ई-पेपरवर जातो. काही वृत्तपत्रांचे पूर्ण अंक वाचण्यासाठी मोफत नोंदणी किंवा सदस्यत्व लागते — त्यातूनच पत्रकारितेला आधार मिळतो.',
    en: "Every link opens the publisher's official epaper. Some papers ask for a free sign-up or a subscription to read the full issue — that's what keeps the journalism going.",
  },
  shortcut: { mr: 'शोधण्यासाठी / दाबा', en: 'Press / to search' },
  offlineTitle: { mr: 'तुम्ही ऑफलाइन आहात', en: "You're offline" },
  offlineBody: {
    mr: 'ई-पेपर प्रत्येक प्रकाशकाच्या साइटवर उघडतात, त्यामुळे ते वाचण्यासाठी इंटरनेट लागते. तुमची आवडती वृत्तपत्रे आणि आज वाचलेले अंक खाली दिसत आहेत — इंटरनेट सुरू झाले की अंक उघडा.',
    en: "Epapers open on each publisher's site, so reading one needs an internet connection. Your favourites and today's read marks are still below — open a paper once you're back online.",
  },
  needsConnection: { mr: 'उघडण्यासाठी इंटरनेट लागेल', en: 'Needs a connection to open' },
}

type Strings = typeof strings
export type Key = keyof Strings

export function t<K extends Key>(key: K, lang: Lang): Strings[K][Lang] {
  return strings[key][lang] as Strings[K][Lang]
}
