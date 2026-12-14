// The privacy shapes: what the Site check's privacy scan looks for
// (emails, phone numbers, long account-like numbers, key shapes, a
// 32-character id, Kelbo's own money or contract count, and money in the
// trading record). check-site.mjs scans every file with them; the robots
// (claude.mjs, sourceTrips) use the same list to leave out a web page
// whose own address or title would trip the scan, so one cited page can't
// make the check throw away a paid run. One list, so the two never drift.
// Plain Node, no packages.

// Fake addresses used as examples in the editing guide, and GitHub's no-reply ones.
// The contact form's own sender address (in the Worker's code) is the one real address allowed.
const EMAIL_OK = /@(example\.com|users\.noreply\.github\.com)$|^(?:form|signin|updates)@longlight\.games$/;
// File names like "cover@2x.jpg" and "350Chev@v1.2.0.json" have an @ too. A
// match that ends in one of these file endings is a file, not an address.
const FILE_END = /\.(?:jpe?g|png|webp|avif|gif|svg|ico|mp4|webm|mp3|ogg|wav|woff2?|json|m?js|css|html?|md|txt|xml|webmanifest)$/i;
export const privacyShapes = (BEACON = new Set()) => [
  // Any address, whatever it ends in (.com, .ca, .edu, .uk ...): the part
  // before @ has 2+ characters and the ending is 2+ letters. File names
  // with an @ in them are let through by FILE_END above.
  { re: /(?<![a-z0-9._%+-])[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}\b/gi, what: "an email address", ok: (s) => EMAIL_OK.test(s) || FILE_END.test(s) },
  // The same address in disguise: the @ and the dots spelled out in brackets, or the @ written as a code.
  { re: /\b[a-z0-9._+-]{2,}(?:\s*[\[(]\s*at\s*[\])]\s*|&#0*64;|&#x0*40;|&commat;|%40)[a-z0-9-]+(?:(?:\.|\s*[\[(]\s*dot\s*[\])]\s*)[a-z0-9-]+)*(?:\.|\s*[\[(]\s*dot\s*[\])]\s*)[a-z]{2,24}\b/gi, what: "an email address in disguise", ok: (s) => /(?:example\.com|users\.noreply\.github\.com)$/i.test(s.replace(/\s*[\[(]\s*dot\s*[\])]\s*/gi, ".")) },
  // Separators: space, dot, slash, or any kind of dash.
  { re: /(?<!\d)(?:\+?1[ .\u2010-\u2015-]?)?\(?\b[2-9]\d{2}\)?[ .\/\u2010-\u2015-]\d{3}[ .\/\u2010-\u2015-]\d{4}\b(?!\d)/g, what: "a phone number" },
  { re: /\btel:\+?[\d().\s-]{7,}|(?<![\w.])\+1[2-9]\d{9}\b/gi, what: "a phone number" },
  // Card numbers written in fours.
  { re: /(?<![\d.,-])\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4}(?![\d.,-])/g, what: "a long number that could be an account or card number" },
  // Not numbers inside a web address (/2026110212345), an id (user+123) or a version.
  { re: /(?<![\w.\-/+=:])\d{9,}(?![\w.\-/+=:])/g, what: "a long number that could be an account or card number" },
  { re: /\b(?:sk-ant-[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|[sr]k_(?:live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{24,}|AIza[A-Za-z0-9_-]{30,}|glpat-[A-Za-z0-9_-]{16,}|eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g, what: "something shaped like an API key or token" },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, what: "a private key" },
  { re: /(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/g, what: "a 32-character id (Cloudflare account and zone ids look like this)", ok: (s) => BEACON.has(s) },
];
// "I made $450", "we risked $200", "my 12 contracts": Kelbo's own money or
// size, wherever it is written. (News about a company's profit is fine.)
export const MINE = [
  { re: /\b(?:I|I've|I'm|we|my|our)\b[^.;\n$]{0,40}?(?:US|C|CA)?\$\s?\d[\d,]*(?:\.\d+)?\s?[kKmM]?\b(?=[^.;\n]{0,24}\b(?:profit|loss|gain|risk|on (?:it|this|that|the trade))\b)|\bI\s+(?:made|lost|risked|netted|earned|deposited|withdrew)\b[^.;\n$]{0,24}?(?:US|C|CA)?\$\s?\d[\d,]*(?:\.\d+)?\s?[kKmM]?\b/g, what: "a dollar amount of Kelbo's own money" },
  { re: /\b(?:I|we)\s+(?:bought|sold|hold|held|own|have|had|added|trimmed|closed|opened)\b[^.;\n]{0,20}?\b\d+\s*(?:contracts?|shares|lots?)\b|\bmy\s+\d+\s*(?:contracts?|shares|lots?)\b/gi, what: "a number of contracts or shares" },
];
// The trading record: percentages only, never money or position sizes.
// Stock price levels ("MU over $230") are fine; a dollar amount next to a
// money word (made, lost, profit, account, risked...) is not.
export const TRADING_FILES = ["journal.json", "options.json"];
const MONEY_WORDS = "made|lost|profit(?:s|ed)?|loss(?:es)?|gain(?:s|ed)?|risk(?:ed|ing)?|account|balance|portfolio|deposit(?:s|ed)?|withdr[a-z]+|position|size[ds]?|p&l|pnl|net|earn(?:ed|ings)?|return(?:ed|s)?|income|savings|capital|equity|bankroll";
export const MONEY = [
  { re: new RegExp(`\\b(?:${MONEY_WORDS})\\b[^.;\\n]{0,30}?(?:US|C|CA)?\\$\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?[kKmM]?\\b`, "gi"), what: "a dollar amount of money (not a price level)" },
  { re: new RegExp(`(?:US|C|CA)?\\$\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?[kKmM]?\\s+(?:in\\s+)?(?:${MONEY_WORDS}|per\\s+trade|a\\s+(?:day|week|month|year))\\b`, "gi"), what: "a dollar amount of money (not a price level)" },
  { re: /\b\d+\s*(?:contracts?|shares|lots?)\b/gi, what: "a number of contracts or shares" },
  { re: /\b(?:account|portfolio|net liq(?:uidation)?)\s+(?:size|value|balance)\b/gi, what: "an account size or balance" },
];
