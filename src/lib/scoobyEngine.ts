import type {
  CalmLifeState,
  CalmReceipt,
  CalmTabKey,
  HealthVitalEntry,
  HomeIdeaItem,
  VaultNote,
} from './calmLifeTypes';
import type { LifeCareStore } from './types';
import { answerLocalAssistant, getNextRoutineSuggestion } from './calmTools';

export type ScoobyLangPref = 'auto' | 'en' | 'ml';
export type ScoobyResolvedLang = 'en' | 'ml';

export type ScoobyActionKind =
  | 'water'
  | 'urine'
  | 'bowel'
  | 'leak'
  | 'medication_taken'
  | 'vital'
  | 'task'
  | 'event'
  | 'expense'
  | 'journal'
  | 'note'
  | 'home_idea'
  | 'vehicle_expense'
  | 'watchlist'
  | 'navigate'
  | 'answer'
  | 'confirm'
  | 'undo'
  | 'greeting'
  | 'help';

export interface ScoobyActionReceipt {
  id: string;
  kind: ScoobyActionKind;
  areaLabel: string;
  areaLabelMl: string;
  summary: string;
  summaryMl: string;
  navigateTo?: CalmTabKey;
  healthSubMode?: 'wellness' | 'lifecare';
  canUndo: boolean;
}

export interface ScoobyConfirmation {
  id: string;
  actionLabel: string;
  actionLabelMl: string;
  reason: string;
  reasonMl: string;
}

export interface ScoobyCommandResult {
  id: string;
  lang: ScoobyResolvedLang;
  spokenText: string;
  displayText: string;
  highlights?: string[];
  kind: ScoobyActionKind;
  navigateTo?: CalmTabKey;
  healthSubMode?: 'wellness' | 'lifecare';
  receipt?: ScoobyActionReceipt;
  confirmation?: ScoobyConfirmation;
  /** Pure patch describing what to log in CalmLifeState (applied by host). */
  calmPatch?: (prev: CalmLifeState) => CalmLifeState;
  /** Pure patch describing what to log in LifeCareStore (applied by host). */
  lifecarePatch?: (prev: LifeCareStore) => LifeCareStore;
}

/** Detects whether text contains Malayalam Unicode characters (U+0D00–U+0D7F). */
export function hasMalayalamScript(text: string): boolean {
  return /[\u0D00-\u0D7F]/.test(text);
}

const MANGLISH_HINT_RE =
  /\b(vellam|kudichu|marunnu|kazhichu|kashu|roopa|rupee|chilavu|chilavayi|cherkku|cherkkanam|cherkkuka|chey|cheyyu|nale|innu|ente|adutha|entha|enthanu|namaskaram|nanni|thura|thurakku|vazhi|veettil|vandi|kaar|caril|petrol|adichu|vedana|thalavedana|pachakari|bhakshanam|cinema|padam|malayalam|aara|nee|njan|undo|malam|poyi|oru|randu|moonu|naalu|anju|vendam|athe|shari|maattuka|ezhuthu|ezhuthuka|note)\b/i;

export function detectScoobyLang(text: string, pref: ScoobyLangPref): ScoobyResolvedLang {
  if (pref === 'ml') return 'ml';
  if (pref === 'en') return 'en';
  if (hasMalayalamScript(text) || MANGLISH_HINT_RE.test(text)) return 'ml';
  return 'en';
}

const WAKE_WORD_PREFIX_RE =
  /^\s*(?:hey|hi|hello|ok|okay|yo|ഹേയ്|ഹായ്|ഹലോ|ഓക്കേ)?[\s,]*(?:scooby|scuby|skooby|skuby|സ്കൂബി|സ്കൂബീ|സ്കൂബ്യ്|സ്‌കൂബി)[\s,:.!?-]*/i;

export function containsWakeWord(text: string): boolean {
  return /(?:scooby|scuby|skooby|skuby|സ്കൂബി|സ്കൂബീ|സ്കൂബ്യ്|സ്‌കൂബി)/i.test(text);
}

/** Strips a leading wake word like "Hey Scooby, ..." leaving the real command. */
export function stripWakeWord(text: string): string {
  return text.replace(WAKE_WORD_PREFIX_RE, '').trim();
}

const NUMBER_WORDS: Array<[RegExp, number]> = [
  [/\b(?:half|ara)\b|അര/i, 0.5],
  [/\b(?:one|a|an|oru)\b|ഒരു|ഒന്ന്/i, 1],
  [/\b(?:two|couple|randu|rand)\b|രണ്ട്|രണ്ടു/i, 2],
  [/\b(?:three|moonu|moonnu)\b|മൂന്ന്|മൂന്നു/i, 3],
  [/\b(?:four|naalu|nalu)\b|നാല്|നാലു/i, 4],
  [/\b(?:five|anju|anchu)\b|അഞ്ച്|അഞ്ചു/i, 5],
  [/\b(?:six|aaru|aru)\b|ആറ്|ആറു/i, 6],
  [/\b(?:seven|ezhu)\b|ഏഴ്|ഏഴു/i, 7],
  [/\b(?:eight|ettu)\b|എട്ട്|എട്ടു/i, 8],
  [/\b(?:ten|pathu)\b|പത്ത്|പത്തു/i, 10],
];

/** Extracts the first numeric value or English/Malayalam/Manglish number word. */
export function extractSpokenNumber(text: string): number | null {
  const cleaned = text.replace(/,/g, '');
  const digitMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (digitMatch) {
    const n = Number(digitMatch[1]);
    if (Number.isFinite(n) && n > 0) return n;
  }
  for (const [re, val] of NUMBER_WORDS) {
    if (re.test(text)) return val;
  }
  return null;
}

/** Adds days to a YYYY-MM-DD date string safely in local calendar space. */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return isoDate;
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

/** Parses simple spoken times like "10 am", "7:30 pm", "രാവിലെ 9", "വൈകുന്നേരം 6". */
export function extractSpokenTime(text: string): string | undefined {
  const m = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\b/i);
  if (!m) return undefined;
  let hour = parseInt(m[1], 10);
  const minute = m[2] ? parseInt(m[2], 10) : 0;
  const meridiem = (m[3] || '').toLowerCase();
  const hasTimeContext =
    Boolean(meridiem) ||
    Boolean(m[2]) ||
    /\b(?:at|@|മണിക്ക്|മണി|രാവിലെ|ഉച്ചയ്ക്ക്|വൈകുന്നേരം|രാത്രി)\b/i.test(text);
  if (!hasTimeContext || hour > 23 || minute > 59) return undefined;

  if (meridiem.startsWith('p') && hour < 12) hour += 12;
  if (meridiem.startsWith('a') && hour === 12) hour = 0;
  if (!meridiem) {
    if (/(?:വൈകുന്നേരം|രാത്രി|evening|night)/i.test(text) && hour < 12) hour += 12;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function nowWhen(todayIso: string, nowHm: string): string {
  return `${todayIso}T${nowHm}`;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function inferExpenseCategory(text: string): CalmReceipt['category'] {
  if (/(food|meal|lunch|dinner|breakfast|coffee|tea|snack|grocer|vegetable|fruit|restaurant|ഭക്ഷണ|ചായ|കാപ്പി|പച്ചക്കറി|പലചരക്ക്)/i.test(text)) {
    return 'Food';
  }
  if (/(fuel|petrol|diesel|car|bike|tyre|auto|bus|taxi|uber|travel|train|പെട്രോൾ|പെട്രോള|ഡീസൽ|കാർ|കാറ|ബസ്|ഓട്ടോ|യാത്ര|വണ്ടി)/i.test(text)) {
    return 'Vehicle';
  }
  if (/(med|medicine|tablet|doctor|clinic|hospital|lab|cath|pharmacy|health|മരുന്ന|ഡോക്ട[ർറ]|ആശുപത്രി|ലേബ|ടെസ്റ്റ്)/i.test(text)) {
    return 'Health';
  }
  if (/(home|rent|electric|power|bill|water bill|gas|wifi|internet|വീട്|വീട്ട|കറന്റ്|ബിൽ|ഗ്യാസ്|വാടക)/i.test(text)) {
    return 'Home';
  }
  if (/(movie|cinema|game|fun|entertainment|സിനിമ|വിനോദം)/i.test(text)) {
    return 'Fun';
  }
  if (/(online|amazon|flipkart|order|ഓൺലൈൻ)/i.test(text)) {
    return 'Online';
  }
  if (/(donat|charity|സംഭാവന)/i.test(text)) {
    return 'Donations';
  }
  if (/(saving|saved|deposit|സമ്പാദ്യം)/i.test(text)) {
    return 'Savings';
  }
  if (/(emergenc|അടിയന്തിര)/i.test(text)) {
    return 'Emergency';
  }
  return 'Shopping';
}

function inferTaskCategory(text: string): 'Work' | 'Life' | 'Family' | 'Health' | 'Money' | 'Home' {
  if (/(doctor|medicine|cath|water|physio|therapy|lab|hospital|ഡോക്ട[ർറ]|മരുന്ന|ആശുപത്രി|വെള്ള|വ്യായാമ)/i.test(text)) return 'Health';
  if (/(bill|pay|bank|card|tax|rent|insurance|ബിൽ|ബില്ല|ബാങ്ക്|പൈസ|അടക്ക|ഇൻഷുറൻസ്)/i.test(text)) return 'Money';
  if (/(amma|appa|mom|dad|family|sister|brother|call|അമ്മ|അപ്പ|അച്ഛ|വീട്ടിൽ|കുടുംബ)/i.test(text)) return 'Family';
  if (/(home|clean|plumber|electric|fix|ac|wash|വീട്|വീട്ട|വൃത്തി|പൈപ്പ്|കറന്റ്)/i.test(text)) return 'Home';
  if (/(work|meeting|office|email|project|ജോലി|ഓഫീസ്|മീറ്റിംഗ്)/i.test(text)) return 'Work';
  return 'Life';
}

function cleanRemainder(raw: string, patterns: RegExp[]): string {
  let out = raw;
  for (const re of patterns) {
    out = out.replace(re, ' ');
  }
  return out
    .replace(/^[\s,.:;!?-]+|[\s,.:;!?-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatTimeShort(hm: string): string {
  const [hStr, mStr] = hm.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (!Number.isFinite(h)) return hm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(Number.isFinite(m) ? m : 0).padStart(2, '0')} ${suffix}`;
}

const CONFIRM_RULES: Array<{
  re: RegExp;
  labelEn: string;
  labelMl: string;
  reasonEn: string;
  reasonMl: string;
}> = [
  {
    re: /(?:delete|remove|erase|wipe|clear all|നീക്കം|ഡിലീറ്റ്|മായ്ക്കുക|കളയുക).*(?:file|doc|document|ഫയൽ|ഡോക്യുമെന്റ്|രേഖ)/i,
    labelEn: 'Permanently remove file',
    labelMl: 'ഫയൽ സ്ഥിരമായി നീക്കം ചെയ്യുക',
    reasonEn: 'Deleting a stored document cannot be undone.',
    reasonMl: 'സൂക്ഷിച്ച രേഖകൾ നീക്കം ചെയ്താൽ തിരികെ ലഭിക്കില്ല.',
  },
  {
    re: /\b(?:delete|remove|erase|wipe|clear)\b|(?:ഡിലീറ്റ്|മായ്ക്കുക|നീക്കം ചെയ്യുക|കളയുക)/i,
    labelEn: 'Delete data',
    labelMl: 'വിവരം നീക്കം ചെയ്യുക',
    reasonEn: 'Please confirm before deleting any saved record.',
    reasonMl: 'ഒരു വിവരവും നീക്കം ചെയ്യുന്നതിന് മുമ്പ് സ്ഥിരീകരണം ആവശ്യമാണ്.',
  },
  {
    re: /(?:edit|change|update|modify|മാറ്റുക).*(?:medical|cath|medicine|record|prescription|health|മരുന്ന്|മെഡിക്കൽ|ആരോഗ്യ)/i,
    labelEn: 'Edit medical record',
    labelMl: 'മെഡിക്കൽ വിവരം മാറ്റുക',
    reasonEn: 'Medical records need explicit confirmation before editing.',
    reasonMl: 'ആരോഗ്യ വിവരങ്ങൾ മാറ്റുന്നതിന് മുമ്പ് നിങ്ങളുടെ അനുമതി വേണം.',
  },
  {
    re: /(?:send|share|upload|അയക്കുക|ഷെയർ).*(?:doc|document|report|pdf|file|private|medical|health|family|രേഖ|റിപ്പോർട്ട്|ഫയൽ|സ്വകാര്യ)/i,
    labelEn: 'Share or send private info',
    labelMl: 'സ്വകാര്യ വിവരങ്ങൾ അയക്കുക / പങ്കിടുക',
    reasonEn: 'Confirm before sending or sharing personal documents.',
    reasonMl: 'സ്വകാര്യ വിവരങ്ങൾ പങ്കിടുന്നതിന് മുമ്പ് ദയവായി സ്ഥിരീകരിക്കുക.',
  },
  {
    re: /(?:make a? ?payment|pay now|transfer money|send money|പണം അയക്കുക|ട്രാൻസ്ഫർ)/i,
    labelEn: 'Make payment',
    labelMl: 'പേയ്‌മെന്റ് നടത്തുക',
    reasonEn: 'SCOOBY is free and never initiates real money transfers.',
    reasonMl: 'സ്കൂബി ഒരിക്കലും തനിയെ പണം കൈമാറ്റം ചെയ്യില്ല.',
  },
];

const NAV_TARGETS: Array<{ re: RegExp; tab: CalmTabKey; en: string; ml: string; healthMode?: 'wellness' | 'lifecare' }> = [
  { re: /(?:lifecare|bladder|catheter diary|ലൈഫ് കെയർ|ബ്ലാഡർ)/i, tab: 'health', en: 'LifeCare diary', ml: 'ലൈഫ് കെയർ ഡയറി', healthMode: 'lifecare' },
  { re: /(?:home\s*(?:&|and)?\s*car|home\s*(?:&|and)?\s*vehicle|garage|vehicle|appliances?|വീടും\s*കാറും|വണ്ടി|കാർ\s*സെക്ഷൻ|ഗാരേജ്)/i, tab: 'home', en: 'Home & Car', ml: 'ഹോം ആൻഡ് കാർ' },
  { re: /(?:calendar|schedule|കലണ്ടർ)/i, tab: 'calendar', en: 'Calendar', ml: 'കലണ്ടർ' },
  { re: /(?:plans|routine|goals|പ്ലാൻസ്|റൂട്ടീൻ|ലക്ഷ്യങ്ങൾ)/i, tab: 'plans', en: 'Plans & Routine', ml: 'പ്ലാൻസ്' },
  { re: /(?:health|medical|wellness|ആരോഗ്യം|ഹെൽത്ത്)/i, tab: 'health', en: 'Health', ml: 'ഹെൽത്ത്', healthMode: 'wellness' },
  { re: /(?:money|finance|bills|budget|cards?|മണി|പണം|ഫിനാൻസ്|ബിൽസ്)/i, tab: 'money', en: 'Money', ml: 'മണി' },
  { re: /(?:family|ഫാമിലി|കുടുംബം)/i, tab: 'family', en: 'Family', ml: 'ഫാമിലി' },
  { re: /(?:reading|books?|learning|flashcards?|റീഡിംഗ്|പുസ്തകം|പഠനം)/i, tab: 'reading', en: 'Reading & Learning', ml: 'റീഡിംഗ്' },
  { re: /(?:journal|diary|ജേണൽ|ഡയറി)/i, tab: 'journal', en: 'Journal', ml: 'ജേണൽ' },
  { re: /(?:docs?|documents?|ഡോക്സ്|രേഖകൾ)/i, tab: 'docs', en: 'Documents', ml: 'ഡോക്യുമെന്റ്സ്' },
  { re: /(?:notes?|vault|നോട്ട്|നോട്സ്)/i, tab: 'notes', en: 'Notes', ml: 'നോട്ട്സ്' },
  { re: /(?:today|dashboard|home screen|ടൂഡേ|ഡാഷ്ബോർഡ്|ഹോം)/i, tab: 'today', en: 'Today', ml: 'ടൂഡേ' },
];

export const SCOOBY_VOICE_PROMPTS = [
  { lang: 'en' as const, text: 'Drank 2 glasses of water' },
  { lang: 'en' as const, text: 'Spent 250 on groceries' },
  { lang: 'en' as const, text: 'Add task call Dr. Rao tomorrow' },
  { lang: 'en' as const, text: 'Catheterisation 350 ml' },
  { lang: 'en' as const, text: 'What is my next reminder?' },
  { lang: 'ml' as const, text: 'രണ്ട് ഗ്ലാസ് വെള്ളം കുടിച്ചു' },
  { lang: 'ml' as const, text: 'മരുന്ന് കഴിച്ചു' },
  { lang: 'ml' as const, text: 'ഭക്ഷണത്തിന് 300 രൂപ ചെലവായി' },
  { lang: 'ml' as const, text: 'ടാസ്ക് ചേർക്കുക അമ്മയെ വിളിക്കുക' },
  { lang: 'ml' as const, text: 'കലണ്ടർ തുറക്കുക' },
];

/** Quick bilingual greeting when SCOOBY activates. */
export function getScoobyGreeting(lang: ScoobyLangPref, profileName: string): { text: string; lang: ScoobyResolvedLang } {
  const name = profileName.trim().split(/\s+/)[0] || '';
  if (lang === 'ml') {
    return {
      lang: 'ml',
      text: name
        ? `നമസ്കാരം ${name}, ഞാൻ സ്കൂബി. എന്താണ് ഞാൻ രേഖപ്പെടുത്തേണ്ടത്?`
        : 'നമസ്കാരം, ഞാൻ സ്കൂബി. എന്താണ് ഞാൻ ചെയ്യേണ്ടത്?',
    };
  }
  return {
    lang: 'en',
    text: name
      ? `Hey ${name}, I'm SCOOBY. Tell me what to log or ask anything.`
      : `Hey, I'm SCOOBY. Tell me what to log or ask anything.`,
  };
}

/**
 * Pure bilingual voice command brain for SCOOBY (English + Malayalam + Manglish).
 * 100% free, zero API keys, zero network calls.
 */
export function interpretScoobyCommand(
  rawInput: string,
  calm: CalmLifeState,
  lifecare: LifeCareStore,
  todayIso: string,
  nowHm: string,
  langPref: ScoobyLangPref = 'auto'
): ScoobyCommandResult {
  const stripped = stripWakeWord(rawInput).trim();
  const text = stripped || rawInput.trim();
  const lang = detectScoobyLang(text, langPref);
  const lower = text.toLowerCase();
  const resId = uid('scooby');

  const pick = (en: string, ml: string) => (lang === 'ml' ? ml : en);

  if (!text) {
    const g = getScoobyGreeting(langPref, calm.profileName);
    return {
      id: resId,
      lang: g.lang,
      kind: 'greeting',
      spokenText: g.text,
      displayText: g.text,
    };
  }

  // 1. Undo last action
  if (/^(?:undo|cancel that|revert|remove last|undo last|അത് മാറ്റുക|തിരിച്ചാക്കുക|റദ്ദാക്കുക|മാറ്റുക)$/i.test(text)) {
    return {
      id: resId,
      lang,
      kind: 'undo',
      spokenText: pick('Undoing your last entry.', 'അവസാനം ചേർത്ത വിവരം മാറ്റുകയാണ്.'),
      displayText: pick('Undoing your last entry.', 'അവസാനം ചേർത്ത വിവരം മാറ്റുകയാണ്.'),
    };
  }

  // 2. Identity / greeting / thanks
  if (/^(?:hi|hello|hey|good morning|good afternoon|good evening|namaskaram|നമസ്കാരം|ഹായ്|ഹലോ|സലാം)/i.test(text) && text.length < 32) {
    const msg = pick(
      `Hey ${calm.profileName.split(' ')[0] || 'friend'}! I'm SCOOBY, your voice assistant. Tell me what to log, open, or check.`,
      `നമസ്കാരം! ഞാൻ സ്കൂബി. എന്താണ് ഞാൻ രേഖപ്പെടുത്തേണ്ടത് അല്ലെങ്കിൽ തുറക്കേണ്ടത്?`
    );
    return { id: resId, lang, kind: 'greeting', spokenText: msg, displayText: msg };
  }
  if (/(?:who are you|your name|nee aara|നിന്റെ പേരെന്താ|നീ ആരാണ്|ആരാണ് നീ)/i.test(text)) {
    const msg = pick(
      `I'm SCOOBY, your free voice assistant for English and Malayalam. Speak naturally and I'll log entries straight into the right section.`,
      `ഞാൻ സ്കൂബി — നിങ്ങളുടെ സൗജന്യ മലയാളം, ഇംഗ്ലീഷ് വോയ്സ് അസിസ്റ്റന്റ്. പറഞ്ഞാൽ മതി, ഞാൻ ശരിയായ ഭാഗത്ത് വിവരങ്ങൾ രേഖപ്പെടുത്താം.`
    );
    return { id: resId, lang, kind: 'greeting', spokenText: msg, displayText: msg };
  }
  if (/(?:thank you|thanks|nanni|നന്ദി|താങ്ക്സ്)/i.test(text)) {
    const msg = pick(`Anytime! I'm right here if you need me.`, `സന്തോഷം! എപ്പോഴും സഹായിക്കാൻ ഞാൻ ഇവിടെയുണ്ട്.`);
    return { id: resId, lang, kind: 'greeting', spokenText: msg, displayText: msg };
  }
  if (/^(?:help|what can you do|commands|സഹായം|എന്തൊക്കെ ചെയ്യാം)/i.test(text)) {
    const msg = pick(
      `You can say things like "Drank 2 glasses of water", "Catheterisation 350 ml", "Spent 250 on food", "Add task call doctor", or "Open Calendar" — in English or Malayalam.`,
      `"രണ്ട് ഗ്ലാസ് വെള്ളം കുടിച്ചു", "മരുന്ന് കഴിച്ചു", "ഭക്ഷണത്തിന് 300 രൂപ ചെലവായി", "ടാസ്ക് ചേർക്കുക", അല്ലെങ്കിൽ "കലണ്ടർ തുറക്കുക" എന്ന് പറയാം.`
    );
    return { id: resId, lang, kind: 'help', spokenText: msg, displayText: msg };
  }

  // 3. Mandatory safety confirmation gate for destructive / sensitive commands
  for (const rule of CONFIRM_RULES) {
    if (rule.re.test(text)) {
      const msg = pick(
        `Before I continue, please confirm: ${rule.labelEn}. Say yes to confirm or no to cancel.`,
        `തുടരുന്നതിന് മുമ്പ് ദയവായി സ്ഥിരീകരിക്കുക: ${rule.labelMl}. ഉറപ്പാണെങ്കിൽ അതെ എന്നും, വേണ്ടെങ്കിൽ വേണ്ട എന്നും പറയുക.`
      );
      return {
        id: resId,
        lang,
        kind: 'confirm',
        spokenText: msg,
        displayText: msg,
        confirmation: {
          id: uid('conf'),
          actionLabel: rule.labelEn,
          actionLabelMl: rule.labelMl,
          reason: rule.reasonEn,
          reasonMl: rule.reasonMl,
        },
      };
    }
  }

  // 4. Direct Voice Navigation ("Open calendar", "കലണ്ടർ തുറക്കുക")
  const isNavIntent =
    /(?:^(?:open|go to|show|take me to|switch to|navigate to)\b|(?:തുറക്കുക|തുറക്കൂ|കാണിക്കുക|പോകാം|open|thurakku|thura)$)/i.test(text) ||
    /(?:open|go to|switch to|തുറക്കുക|തുറക്കൂ|thurakku)/i.test(lower);
  if (isNavIntent && !/(?:expense|recent expense|spent|bills|learning|watchlist|notes about|reminder|bowel|ചെലവ്|ടാസ്ക്|മരുന്ന്|വെള്ളം|കാർ\s*(?:പെട്രോൾ|ഫ്യൂവൽ|റിപ്പയർ))/i.test(lower)) {
    for (const target of NAV_TARGETS) {
      if (target.re.test(text)) {
        const msg = pick(`Opening ${target.en}.`, `${target.ml} തുറക്കുന്നു.`);
        return {
          id: resId,
          lang,
          kind: 'navigate',
          navigateTo: target.tab,
          healthSubMode: target.healthMode,
          spokenText: msg,
          displayText: msg,
          receipt: {
            id: uid('rcp'),
            kind: 'navigate',
            areaLabel: target.en,
            areaLabelMl: target.ml,
            summary: `Opened ${target.en}`,
            summaryMl: `${target.ml} തുറന്നു`,
            navigateTo: target.tab,
            healthSubMode: target.healthMode,
            canUndo: false,
          },
        };
      }
    }
  }

  // 5. Informational Questions (check before mutating commands!)
  const isQuestion =
    /^(?:what|when|how much|how many|show my|summarise|summarize|list my|tell me|where)\b/i.test(text) ||
    /(?:\?|എന്താണ്|എന്താ|എപ്പോഴാണ്|എപ്പോ|എത്ര|കാണിക്കൂ|സംഗ്രഹം|entha|enthanu|eppo|ethra)/i.test(text);
  if (isQuestion) {
    // Handle Malayalam question mapping cleanly into calmTools
    let mappedQuery = text;
    if (/(?:അടുത്ത റിമൈൻഡർ|adutha reminder|അടുത്ത കാര്യം|adutha karyam)/i.test(text)) mappedQuery = 'What is my next reminder?';
    else if (/(?:ടാസ്ക്|ബാക്കി ടാസ്ക്|pending task|task)/i.test(text)) mappedQuery = 'What tasks are pending today?';
    else if (/(?:മലം|bowel|മലവിസർജനം)/i.test(text)) mappedQuery = 'When did I last record my bowel movement?';
    else if (/(?:അടുത്ത മരുന്ന്|മരുന്ന് എപ്പോ|next medicine|marunnu eppo)/i.test(text)) mappedQuery = 'When is my next medicine?';
    else if (/(?:ബിൽ|എത്ര അടക്കണം|അടക്കാനുള്ള|ethra adakkanam|bill)/i.test(text)) mappedQuery = 'How much do I need to pay this month?';
    else if (/(?:ചെലവ്|ചെലവുകൾ|chilavu|expense)/i.test(text)) mappedQuery = 'Show my recent expenses.';
    else if (/(?:ഡോക്ടർ|ആരോഗ്യ സംഗ്രഹം|summary|സംഗ്രഹം)/i.test(text)) mappedQuery = 'Summarise my health records for the doctor.';
    else if (/(?:പഠനം|പുസ്തകം|reading|learning)/i.test(text)) mappedQuery = 'Show my learning progress.';
    else if (/(?:സിനിമ|വാച്ച് ലിസ്റ്റ്|movie|watchlist|padam)/i.test(text)) mappedQuery = 'What movies are on my watchlist?';
    else if (/(?:നോട്ട്|കുറിപ്പ്|note)/i.test(text)) mappedQuery = `What did I write in my notes?`;

    const ans = answerLocalAssistant(mappedQuery, calm, lifecare, todayIso);
    const spokenMl = buildMalayalamAnswer(mappedQuery, calm, lifecare, todayIso, ans.text);
    const reply = lang === 'ml' ? spokenMl : ans.text;
    return {
      id: resId,
      lang,
      kind: 'answer',
      spokenText: reply,
      displayText: reply,
      highlights: ans.highlights,
      navigateTo: ans.navigateTo,
    };
  }

  // 6. Catheterisation / Urine Output (LifeCare)
  if (/(?:catheteri[sz]ation|catheter|\bcath\b|\burine\b|void(?:ed)?|കത്തീറ്റർ|കത്തീറ്ററൈസേഷൻ|മൂത്രം)/i.test(text)) {
    const mlVal = extractSpokenNumber(text);
    if (mlVal && mlVal >= 20 && mlVal <= 2000) {
      const vol = Math.round(mlVal);
      const created = new Date().toISOString();
      const when = nowWhen(todayIso, nowHm);
      return {
        id: resId,
        lang,
        kind: 'urine',
        navigateTo: 'health',
        healthSubMode: 'lifecare',
        spokenText: pick(`Logged ${vol} ml catheterisation in LifeCare.`, `ലൈഫ് കെയറിൽ ${vol} മില്ലി കത്തീറ്ററൈസേഷൻ രേഖപ്പെടുത്തി.`),
        displayText: pick(`Logged ${vol} ml catheterisation in LifeCare.`, `ലൈഫ് കെയറിൽ ${vol} ml കത്തീറ്ററൈസേഷൻ രേഖപ്പെടുത്തി.`),
        lifecarePatch: (prev) => ({
          ...prev,
          data: {
            ...prev.data,
            me: {
              ...prev.data.me,
              urine: [
                {
                  id: uid('urine'),
                  created,
                  when,
                  ml: vol,
                  cls: 'extra',
                  slot: null,
                  color: 'Pale Yellow',
                  note: 'Logged via SCOOBY voice',
                },
                ...prev.data.me.urine,
              ],
            },
          },
        }),
        receipt: {
          id: uid('rcp'),
          kind: 'urine',
          areaLabel: 'Health · LifeCare',
          areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
          summary: `Catheterisation · ${vol} ml`,
          summaryMl: `കത്തീറ്ററൈസേഷൻ · ${vol} ml`,
          navigateTo: 'health',
          healthSubMode: 'lifecare',
          canUndo: true,
        },
      };
    }
  }

  // 7. Leak Event (LifeCare)
  if (/(?:\bleak(?:age|ed)?\b|ലീക്ക്|ലീക്കേജ്)/i.test(text)) {
    const level: 'Few drops' | 'Moderate' | 'Heavy' =
      /(?:heavy|lot|കനത്ത|കൂടുതൽ)/i.test(text)
        ? 'Heavy'
        : /(?:moderate|medium|ഇടത്തരം|സാമാന്യം)/i.test(text)
          ? 'Moderate'
          : 'Few drops';
    const created = new Date().toISOString();
    const when = nowWhen(todayIso, nowHm);
    return {
      id: resId,
      lang,
      kind: 'leak',
      navigateTo: 'health',
      healthSubMode: 'lifecare',
      spokenText: pick(`Recorded ${level.toLowerCase()} leak entry in LifeCare.`, `ലൈഫ് കെയറിൽ ലീക്ക് വിവരം രേഖപ്പെടുത്തി.`),
      displayText: pick(`Recorded ${level} leak entry in LifeCare.`, `ലൈഫ് കെയറിൽ ലീക്ക് (${level}) രേഖപ്പെടുത്തി.`),
      lifecarePatch: (prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            leak: [
              { id: uid('leak'), created, when, level, note: 'Logged via SCOOBY voice' },
              ...prev.data.me.leak,
            ],
          },
        },
      }),
      receipt: {
        id: uid('rcp'),
        kind: 'leak',
        areaLabel: 'Health · LifeCare',
        areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
        summary: `Leak event · ${level}`,
        summaryMl: `ലീക്ക് രേഖ · ${level}`,
        navigateTo: 'health',
        healthSubMode: 'lifecare',
        canUndo: true,
      },
    };
  }

  // 8. Bowel Movement (LifeCare)
  if (/(?:\bbowel\b|\bstool\b|\bpoop\b|മലം|മലവിസർജനം|ടോയ്ലറ്റ് പോയി)/i.test(text)) {
    const created = new Date().toISOString();
    const when = nowWhen(todayIso, nowHm);
    return {
      id: resId,
      lang,
      kind: 'bowel',
      navigateTo: 'health',
      healthSubMode: 'lifecare',
      spokenText: pick('Logged your bowel movement in LifeCare.', 'ലൈഫ് കെയറിൽ മലവിസർജന വിവരം രേഖപ്പെടുത്തി.'),
      displayText: pick('Logged bowel movement in LifeCare.', 'ലൈഫ് കെയറിൽ മലവിസർജനം രേഖപ്പെടുത്തി.'),
      lifecarePatch: (prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            bowel: [
              { id: uid('bowel'), created, when, type: 'Formed', note: 'Logged via SCOOBY voice' },
              ...prev.data.me.bowel,
            ],
          },
        },
      }),
      receipt: {
        id: uid('rcp'),
        kind: 'bowel',
        areaLabel: 'Health · LifeCare',
        areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
        summary: `Bowel movement at ${formatTimeShort(nowHm)}`,
        summaryMl: `മലവിസർജനം · ${formatTimeShort(nowHm)}`,
        navigateTo: 'health',
        healthSubMode: 'lifecare',
        canUndo: true,
      },
    };
  }

  // 9. Water / Hydration (Calm + LifeCare synced!)
  if (/(?:\bwater\b|\bhydration\b|\bdrank\b|\bvellam\b|വെള്ളം|ജലം|കുടിച്ചു)/i.test(text)) {
    const rawNum = extractSpokenNumber(text) ?? 1;
    const isMlUnit = /(?:ml|മില്ലി)/i.test(text);
    const isLitreUnit = /(?:litre|liter|\bl\b|ലിറ്റർ)/i.test(text);
    const ml = isMlUnit ? Math.round(rawNum) : isLitreUnit ? Math.round(rawNum * 1000) : Math.round(rawNum * 250);
    const glasses = Math.max(1, Math.round(ml / 250));
    const created = new Date().toISOString();
    const when = nowWhen(todayIso, nowHm);
    const newTotal = calm.waterGlasses + glasses;
    return {
      id: resId,
      lang,
      kind: 'water',
      navigateTo: 'health',
      spokenText: pick(
        `Added ${glasses} ${glasses === 1 ? 'glass' : 'glasses'} of water (${ml} ml). You're at ${newTotal} of ${calm.waterGoalGlasses} today.`,
        `${glasses} ഗ്ലാസ് വെള്ളം (${ml} മില്ലി) ചേർത്തു. ഇന്ന് ആകെ ${newTotal} ഗ്ലാസ് ആയി.`
      ),
      displayText: pick(
        `Logged +${glasses} ${glasses === 1 ? 'glass' : 'glasses'} (${ml} ml) — total ${newTotal}/${calm.waterGoalGlasses}.`,
        `+${glasses} ഗ്ലാസ് വെള്ളം (${ml} ml) ചേർത്തു — ആകെ ${newTotal}/${calm.waterGoalGlasses}.`
      ),
      calmPatch: (prev) => {
        const nextGlasses = prev.waterGlasses + glasses;
        return {
          ...prev,
          waterGlasses: nextGlasses,
          lastWaterTime: nowHm,
          habits: prev.habits.map((h) => {
            if (h.icon !== 'water') return h;
            const w = [...h.weekDone];
            if (nextGlasses >= prev.waterGoalGlasses) w[6] = true;
            return { ...h, weekDone: w };
          }),
        };
      },
      lifecarePatch: (prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            water: [
              { id: uid('water'), created, when, ml, kind: 'Water', note: 'Logged via SCOOBY voice' },
              ...prev.data.me.water,
            ],
          },
        },
      }),
      receipt: {
        id: uid('rcp'),
        kind: 'water',
        areaLabel: 'Health & LifeCare',
        areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
        summary: `Water · +${glasses} ${glasses === 1 ? 'glass' : 'glasses'} (${ml} ml)`,
        summaryMl: `വെള്ളം · +${glasses} ഗ്ലാസ് (${ml} ml)`,
        navigateTo: 'health',
        canUndo: true,
      },
    };
  }

  // 10. Medicine Taken (Calm + LifeCare dose)
  if (/(?:\bmedicine\b|\bmedication\b|\bpill\b|\btablet\b|\bdose\b|\bmarunnu\b|മരുന്ന്|ഗുളിക|കഴിച്ചു)/i.test(text)) {
    const meds = calm.medications || [];
    const matched =
      meds.find((m) => lower.includes(m.name.toLowerCase())) ||
      meds.find((m) => m.status === 'pending') ||
      meds[0];
    const medName = matched?.name || 'Daily medicine';
    const medDosage = matched?.dosage || '';
    const created = new Date().toISOString();
    const when = nowWhen(todayIso, nowHm);
    return {
      id: resId,
      lang,
      kind: 'medication_taken',
      navigateTo: 'health',
      spokenText: pick(
        `Marked ${medName} as taken.`,
        `${medName} കഴിച്ചതായി രേഖപ്പെടുത്തി.`
      ),
      displayText: pick(
        `Marked ${medName}${medDosage ? ` (${medDosage})` : ''} as taken.`,
        `${medName}${medDosage ? ` (${medDosage})` : ''} കഴിച്ചതായി രേഖപ്പെടുത്തി.`
      ),
      calmPatch: matched
        ? (prev) => ({
            ...prev,
            medications: (prev.medications || []).map((m) =>
              m.id === matched.id ? { ...m, status: 'taken' } : m
            ),
          })
        : undefined,
      lifecarePatch: (prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            dose: [
              { id: uid('dose'), created, when, name: medName, dose: medDosage, note: 'Logged via SCOOBY voice' },
              ...prev.data.me.dose,
            ],
          },
        },
      }),
      receipt: {
        id: uid('rcp'),
        kind: 'medication_taken',
        areaLabel: 'Health · Medications',
        areaLabelMl: 'ഹെൽത്ത് · മരുന്നുകൾ',
        summary: `Taken · ${medName}`,
        summaryMl: `മരുന്ന് കഴിച്ചു · ${medName}`,
        navigateTo: 'health',
        canUndo: true,
      },
    };
  }

  // 11. Vehicle fuel / repair expense (check before general expense!)
  if (/(?:fuel|petrol|diesel|car repair|tyre|service|oil change|പെട്രോൾ|ഡീസൽ|കാറിൽ|വണ്ടി|കാർ റിപ്പയർ)/i.test(text)) {
    const amount = extractSpokenNumber(text);
    if (amount && amount > 0) {
      const isRepair = /(?:repair|brake|tyre|service|oil|റിപ്പയർ|സർവീസ്|ടയർ)/i.test(text);
      const vehicle = (calm.vehicles || [])[0];
      const vehName = vehicle?.name || 'Family Car';
      const note = cleanRemainder(text, [
        /(?:log|add|paid|spent|car|vehicle|fuel|petrol|diesel|repair|rs\.?|inr|rupees?|₹|\$|കാറിൽ|കാർ|വണ്ടി|പെട്രോൾ|ഡീസൽ|രൂപ|ചെലവായി|അടിച്ചു)/gi,
        /\d+(?:\.\d+)?/g,
      ]) || (isRepair ? 'Repair' : 'Fuel');
      return {
        id: resId,
        lang,
        kind: 'vehicle_expense',
        navigateTo: 'home',
        spokenText: pick(
          `Logged ${amount} for ${vehName} ${isRepair ? 'repair' : 'fuel'} in Home and Car.`,
          `ഹോം ആൻഡ് കാറിൽ ${vehName} ${isRepair ? 'റിപ്പയർ' : 'പെട്രോൾ'} ചെലവായി ${amount} രൂപ ചേർത്തു.`
        ),
        displayText: pick(
          `Logged ${vehName} ${isRepair ? 'repair' : 'fuel'} · ${amount}`,
          `${vehName} ${isRepair ? 'റിപ്പയർ' : 'പെട്രോൾ'} · ${amount}`
        ),
        calmPatch: (prev) => {
          const existing = prev.vehicles || [];
          const exp = { id: uid('vexp'), date: todayIso, kind: (isRepair ? 'repair' : 'fuel') as 'fuel' | 'repair', amount, note };
          if (existing.length === 0) {
            return {
              ...prev,
              vehicles: [{ id: uid('veh'), name: vehName, registration: '', expenses: [exp] }],
            };
          }
          return {
            ...prev,
            vehicles: existing.map((v, i) => (i === 0 ? { ...v, expenses: [exp, ...v.expenses] } : v)),
          };
        },
        receipt: {
          id: uid('rcp'),
          kind: 'vehicle_expense',
          areaLabel: 'Home & Car',
          areaLabelMl: 'ഹോം ആൻഡ് കാർ',
          summary: `${vehName} ${isRepair ? 'repair' : 'fuel'} · ${amount}`,
          summaryMl: `${vehName} ${isRepair ? 'റിപ്പയർ' : 'പെട്രോൾ'} · ${amount}`,
          navigateTo: 'home',
          canUndo: true,
        },
      };
    }
  }

  // 12. Vitals (BP, Temperature, Pain, Headache)
  const bpMatch = text.match(/(?:bp|blood pressure|ബിപി|രക്തസമ്മർദ്ദം)\D{0,10}(\d{2,3})\s*(?:\/|over|by)\s*(\d{2,3})/i);
  const tempMatch = text.match(/(?:temp(?:erature)?|fever|പനി|ചൂട്|താപനില)\D{0,10}(\d{2}(?:\.\d)?)/i);
  const painMatch = text.match(/(?:pain|വേദന)\D{0,10}(\d{1,2})/i);
  if (bpMatch || tempMatch || painMatch || /(?:headache|തലവേദന|acidity|അസിഡിറ്റി)/i.test(text)) {
    const entry: HealthVitalEntry = {
      id: uid('vit'),
      date: todayIso,
      time: nowHm,
      bpSystolic: bpMatch ? Number(bpMatch[1]) : undefined,
      bpDiastolic: bpMatch ? Number(bpMatch[2]) : undefined,
      temperatureC: tempMatch ? Number(tempMatch[1]) : undefined,
      painLevel: painMatch ? Math.min(10, Number(painMatch[1])) : undefined,
      headache: /(?:headache|തലവേദന)/i.test(text) || undefined,
      acidityBurning: /(?:acidity|burning|അസിഡിറ്റി)/i.test(text) || undefined,
      note: text,
    };
    const bits: string[] = [];
    if (entry.bpSystolic && entry.bpDiastolic) bits.push(`BP ${entry.bpSystolic}/${entry.bpDiastolic}`);
    if (entry.temperatureC) bits.push(`Temp ${entry.temperatureC}°C`);
    if (entry.painLevel !== undefined) bits.push(`Pain ${entry.painLevel}/10`);
    if (entry.headache) bits.push('Headache');
    if (entry.acidityBurning) bits.push('Acidity');
    const summary = bits.join(' · ') || 'Health check-in';
    return {
      id: resId,
      lang,
      kind: 'vital',
      navigateTo: 'health',
      spokenText: pick(`Recorded ${summary} in Health.`, `ഹെൽത്ത് ഡയറിയിൽ ${summary} രേഖപ്പെടുത്തി.`),
      displayText: pick(`Recorded ${summary} in Health.`, `ഹെൽത്ത് ഡയറിയിൽ ${summary} രേഖപ്പെടുത്തി.`),
      calmPatch: (prev) => ({
        ...prev,
        medicalVitals: [entry, ...(prev.medicalVitals || [])],
      }),
      receipt: {
        id: uid('rcp'),
        kind: 'vital',
        areaLabel: 'Health · Vitals',
        areaLabelMl: 'ഹെൽത്ത് · വൈറ്റൽസ്',
        summary,
        summaryMl: summary,
        navigateTo: 'health',
        canUndo: true,
      },
    };
  }

  // 13. Finance Expense / Receipt
  if (/(?:\bspent\b|\bpaid\b|\bexpense\b|\bbought\b|\bchilavu\b|\bchilavayi\b|ചെലവായി|ചെലവ്|കൊടുത്തു|വാങ്ങി)/i.test(text)) {
    const amount = extractSpokenNumber(text);
    if (amount && amount > 0 && amount <= 10000000) {
      const category = inferExpenseCategory(text);
      const title =
        cleanRemainder(text, [
          /(?:i\s+|just\s+|spent|paid|expense|bought|log|add|on|for|at|rupees?|rs\.?|inr|₹|\$|ചെലവായി|ചെലവ്|കൊടുത്തു|വാങ്ങി|രൂപ|രൂപയ്ക്ക്)/gi,
          /\d+(?:,\d{3})*(?:\.\d+)?/g,
        ]) || category;
      const receiptItem: CalmReceipt = {
        id: uid('exp'),
        title: title.charAt(0).toUpperCase() + title.slice(1),
        amount,
        category,
        date: todayIso,
        time: nowHm,
      };
      return {
        id: resId,
        lang,
        kind: 'expense',
        navigateTo: 'money',
        spokenText: pick(
          `Logged ${amount} for ${receiptItem.title} under ${category} in Money.`,
          `മണി വിഭാഗത്തിൽ ${receiptItem.title} (${amount} രൂപ) ചേർത്തു.`
        ),
        displayText: pick(
          `Logged ${receiptItem.title} · ${amount} (${category})`,
          `${receiptItem.title} · ${amount} (${category})`
        ),
        calmPatch: (prev) => ({
          ...prev,
          receipts: [receiptItem, ...prev.receipts],
        }),
        receipt: {
          id: uid('rcp'),
          kind: 'expense',
          areaLabel: 'Money · Expenses',
          areaLabelMl: 'മണി · ചെലവുകൾ',
          summary: `${receiptItem.title} · ${amount} (${category})`,
          summaryMl: `${receiptItem.title} · ${amount}`,
          navigateTo: 'money',
          canUndo: true,
        },
      };
    }
  }

  // 14. Calendar Event ("Schedule doctor tomorrow at 10 am", "നാളെ ഡോക്ടറെ കാണാൻ ഇവന്റ് ചേർക്കുക")
  if (/(?:\bschedule\b|\bappointment\b|\badd event\b|\bnew event\b|\bevent\b|ഇവന്റ്|അപ്പോയിന്റ്മെന്റ്|പരിപാടി)/i.test(text)) {
    const isTomorrow = /(?:\btomorrow\b|\bnale\b|നാളെ)/i.test(text);
    const date = isTomorrow ? addDaysIso(todayIso, 1) : todayIso;
    const time = extractSpokenTime(text) || '10:00';
    const title =
      cleanRemainder(text, [
        /(?:schedule|add event|new event|create event|event|appointment|for|on|at|tomorrow|today|am|pm|ഇവന്റ്|അപ്പോയിന്റ്മെന്റ്|ചേർക്കുക|ചേർക്കൂ|നാളെ|ഇന്ന്|പരിപാടി)/gi,
        /\b\d{1,2}(?::\d{2})?\b/g,
      ]) || 'New event';
    const cleanTitle = title.charAt(0).toUpperCase() + title.slice(1);
    const cat = /(?:doctor|hospital|clinic|therapy|ഡോക്ടർ|ആശുപത്രി)/i.test(text)
      ? 'Health'
      : /(?:family|amma|appa|birthday|അമ്മ|അപ്പ|കുടുംബം)/i.test(text)
        ? 'Family'
        : 'Life';
    return {
      id: resId,
      lang,
      kind: 'event',
      navigateTo: 'calendar',
      spokenText: pick(
        `Scheduled "${cleanTitle}" on ${isTomorrow ? 'tomorrow' : 'today'} at ${formatTimeShort(time)}.`,
        `${isTomorrow ? 'നാളെ' : 'ഇന്ന്'} ${formatTimeShort(time)}-ന് "${cleanTitle}" കലണ്ടറിൽ ചേർത്തു.`
      ),
      displayText: pick(
        `Added event: ${cleanTitle} (${date} · ${time})`,
        `ഇവന്റ് ചേർത്തു: ${cleanTitle} (${date} · ${time})`
      ),
      calmPatch: (prev) => ({
        ...prev,
        events: [
          { id: uid('ev'), title: cleanTitle, date, time, category: cat },
          ...prev.events,
        ],
      }),
      receipt: {
        id: uid('rcp'),
        kind: 'event',
        areaLabel: 'Calendar',
        areaLabelMl: 'കലണ്ടർ',
        summary: `${cleanTitle} · ${date} ${time}`,
        summaryMl: `${cleanTitle} · ${date} ${time}`,
        navigateTo: 'calendar',
        canUndo: true,
      },
    };
  }

  // 15. Watchlist / Movies ("Add movie Drishyam", "സിനിമ ചേർക്കുക ദൃശ്യം")
  if (/(?:watchlist|add movie|add series|movie|സിനിമ|സീരീസ്)/i.test(text)) {
    const title = cleanRemainder(text, [
      /(?:add|to my|to|watchlist|movie|series|film|സിനിമ|സീരീസ്|ചേർക്കുക|ചേർക്കൂ|വാച്ച്\s*ലിസ്റ്റ്)/gi,
    ]);
    if (title.length >= 2) {
      const cleanTitle = title.charAt(0).toUpperCase() + title.slice(1);
      const kind = /(?:series|സീരീസ്)/i.test(text) ? 'Series' : 'Movie';
      return {
        id: resId,
        lang,
        kind: 'watchlist',
        navigateTo: 'reading',
        spokenText: pick(`Added ${cleanTitle} to your watchlist.`, `${cleanTitle} വാച്ച് ലിസ്റ്റിൽ ചേർത്തു.`),
        displayText: pick(`Added ${cleanTitle} (${kind}) to watchlist.`, `${cleanTitle} വാച്ച് ലിസ്റ്റിൽ ചേർത്തു.`),
        calmPatch: (prev) => ({
          ...prev,
          watchlist: [{ id: uid('wl'), title: cleanTitle, kind, watched: false }, ...(prev.watchlist || [])],
        }),
        receipt: {
          id: uid('rcp'),
          kind: 'watchlist',
          areaLabel: 'Reading & Watchlist',
          areaLabelMl: 'റീഡിംഗ് · വാച്ച് ലിസ്റ്റ്',
          summary: `${cleanTitle} (${kind})`,
          summaryMl: `${cleanTitle} (${kind})`,
          navigateTo: 'reading',
          canUndo: true,
        },
      };
    }
  }

  // 16. Home Idea / Household Purchase
  if (/(?:home idea|home purchase|for home|വീട്ടിലേക്ക്|ഹോം ഐഡിയ)/i.test(text)) {
    const isPurchase = /(?:buy|purchase|വാങ്ങണം|വാങ്ങുക)/i.test(text);
    const title = cleanRemainder(text, [
      /(?:add|home idea|home purchase|for home|idea|buy|purchase|വീട്ടിലേക്ക്|ഹോം ഐഡിയ|വാങ്ങണം|ചേർക്കുക)/gi,
    ]) || 'Home item';
    const item: HomeIdeaItem = {
      id: uid('hi'),
      title: title.charAt(0).toUpperCase() + title.slice(1),
      kind: isPurchase ? 'purchase' : 'idea',
      done: false,
    };
    return {
      id: resId,
      lang,
      kind: 'home_idea',
      navigateTo: 'home',
      spokenText: pick(`Added "${item.title}" to Home and Car.`, `ഹോം ആൻഡ് കാറിൽ "${item.title}" ചേർത്തു.`),
      displayText: pick(`Added "${item.title}" to Home & Car.`, `ഹോം ആൻഡ് കാറിൽ "${item.title}" ചേർത്തു.`),
      calmPatch: (prev) => ({
        ...prev,
        homeIdeas: [item, ...(prev.homeIdeas || [])],
      }),
      receipt: {
        id: uid('rcp'),
        kind: 'home_idea',
        areaLabel: 'Home & Car',
        areaLabelMl: 'ഹോം ആൻഡ് കാർ',
        summary: item.title,
        summaryMl: item.title,
        navigateTo: 'home',
        canUndo: true,
      },
    };
  }

  // 17. Journal Entry
  if (/(?:^journal\b|write in journal|diary entry|ജേണൽ|ഡയറിയിൽ എഴുതുക)/i.test(text)) {
    const body = cleanRemainder(text, [
      /(?:write in journal|journal entry|journal|diary entry|ജേണൽ|ഡയറിയിൽ എഴുതുക|എഴുതുക)/gi,
    ]);
    if (body.length >= 2) {
      return {
        id: resId,
        lang,
        kind: 'journal',
        navigateTo: 'journal',
        spokenText: pick(`Saved that entry in your Journal.`, `ആ വിവരം നിങ്ങളുടെ ജേണലിൽ സൂക്ഷിച്ചു.`),
        displayText: pick(`Saved to Journal: "${body}"`, `ജേണലിൽ ചേർത്തു: "${body}"`),
        calmPatch: (prev) => ({
          ...prev,
          journalEntries: [
            {
              id: uid('jr'),
              title: lang === 'ml' ? 'വോയ്സ് ജേണൽ' : 'Voice reflection',
              date: todayIso,
              mood: prev.todayMood || 3,
              body,
              tags: ['scooby', 'voice'],
            },
            ...prev.journalEntries,
          ],
        }),
        receipt: {
          id: uid('rcp'),
          kind: 'journal',
          areaLabel: 'Journal',
          areaLabelMl: 'ജേണൽ',
          summary: body.slice(0, 60),
          summaryMl: body.slice(0, 60),
          navigateTo: 'journal',
          canUndo: true,
        },
      };
    }
  }

  // 18. Vault Note / Voice Note
  if (/(?:^save note\b|^add note\b|^voice note\b|^note\b|take a note|നോട്ട്|കുറിപ്പ്|എഴുതുക|ezhuthu)/i.test(text)) {
    const body = cleanRemainder(text, [
      /(?:save note|add note|voice note|take a note|note|നോട്ട്|കുറിപ്പ്|എഴുതുക|ചേർക്കുക|സേവ് ചെയ്യുക|ezhuthu)/gi,
    ]);
    if (body.length >= 2) {
      const noteItem: VaultNote = {
        id: uid('note'),
        type: 'Voice note',
        title: body.slice(0, 38),
        body,
        tags: ['scooby'],
        pinned: false,
        locked: false,
        createdAt: todayIso,
      };
      return {
        id: resId,
        lang,
        kind: 'note',
        navigateTo: 'notes',
        spokenText: pick(`Saved your voice note.`, `നിങ്ങളുടെ വോയ്സ് നോട്ട് സേവ് ചെയ്തു.`),
        displayText: pick(`Saved note: "${body}"`, `നോട്ട് സേവ് ചെയ്തു: "${body}"`),
        calmPatch: (prev) => ({
          ...prev,
          notesVault: [noteItem, ...(prev.notesVault || [])],
        }),
        receipt: {
          id: uid('rcp'),
          kind: 'note',
          areaLabel: 'Notes Vault',
          areaLabelMl: 'നോട്ട്സ്',
          summary: body.slice(0, 60),
          summaryMl: body.slice(0, 60),
          navigateTo: 'notes',
          canUndo: true,
        },
      };
    }
  }

  // 19. Task / Reminder ("Add task...", "Remind me to...", "ടാസ്ക് ചേർക്കുക...")
  if (/(?:add task|new task|todo|remind me to|reminder|task cherkku|ടാസ്ക്|ഓർമ്മിപ്പിക്കുക|ഓർമിപ്പിക്കുക)/i.test(text)) {
    const isTomorrow = /(?:\btomorrow\b|\bnale\b|നാളെ)/i.test(text);
    const title = cleanRemainder(text, [
      /(?:add task|new task|create task|todo|remind me to|set reminder|reminder|task cherkku|task|cherkku|tomorrow|today|ടാസ്ക്|ചേർക്കുക|ചേർക്കൂ|ഓർമ്മിപ്പിക്കുക|ഓർമിപ്പിക്കുക|നാളെ|ഇന്ന്)/gi,
    ]);
    if (title.length >= 2) {
      const cleanTitle = title.charAt(0).toUpperCase() + title.slice(1);
      const dueDate = isTomorrow ? addDaysIso(todayIso, 1) : todayIso;
      const cat = inferTaskCategory(cleanTitle);
      return {
        id: resId,
        lang,
        kind: 'task',
        navigateTo: 'today',
        spokenText: pick(
          `Added task "${cleanTitle}" for ${isTomorrow ? 'tomorrow' : 'today'}.`,
          `"${cleanTitle}" എന്ന ടാസ്ക് ${isTomorrow ? 'നാളത്തേക്ക്' : 'ഇന്നത്തേക്ക്'} ചേർത്തു.`
        ),
        displayText: pick(
          `Added task: ${cleanTitle} (${cat})`,
          `ടാസ്ക് ചേർത്തു: ${cleanTitle} (${cat})`
        ),
        calmPatch: (prev) => ({
          ...prev,
          tasks: [
            {
              id: uid('task'),
              title: cleanTitle,
              category: cat,
              durationLabel: '20m',
              topThree: false,
              done: false,
              dueDate,
            },
            ...prev.tasks,
          ],
        }),
        receipt: {
          id: uid('rcp'),
          kind: 'task',
          areaLabel: 'Today · Tasks',
          areaLabelMl: 'ടൂഡേ · ടാസ്ക്സ്',
          summary: cleanTitle,
          summaryMl: cleanTitle,
          navigateTo: 'today',
          canUndo: true,
        },
      };
    }
  }

  // 20. Fallback to local read-only assistant (gives helpful answer instead of dead-end)
  const fallback = answerLocalAssistant(text, calm, lifecare, todayIso);
  if (fallback.navigateTo) {
    const reply = lang === 'ml' ? buildMalayalamAnswer(text, calm, lifecare, todayIso, fallback.text) : fallback.text;
    return {
      id: resId,
      lang,
      kind: 'answer',
      spokenText: reply,
      displayText: reply,
      highlights: fallback.highlights,
      navigateTo: fallback.navigateTo,
    };
  }

  const gentle = pick(
    `I didn't quite catch where to put "${text}". Try saying "Add task ...", "Spent ... on ...", "Drank 2 glasses of water", or "Open Calendar".`,
    `"${text}" എവിടെ ചേർക്കണം എന്ന് എനിക്ക് മനസ്സിലായില്ല. "രണ്ട് ഗ്ലാസ് വെള്ളം കുടിച്ചു", "മരുന്ന് കഴിച്ചു", "ഭക്ഷണത്തിന് 200 രൂപ ചെലവായി", അല്ലെങ്കിൽ "കലണ്ടർ തുറക്കുക" എന്ന് പറയൂ.`
  );
  return {
    id: resId,
    lang,
    kind: 'help',
    spokenText: gentle,
    displayText: gentle,
  };
}

function buildMalayalamAnswer(
  mappedQuery: string,
  calm: CalmLifeState,
  lifecare: LifeCareStore,
  todayIso: string,
  englishFallback: string
): string {
  const lower = mappedQuery.toLowerCase();
  if (lower.includes('next reminder')) {
    const now = new Date();
    const next = getNextRoutineSuggestion(calm.routineItems || [], now.getHours() * 60 + now.getMinutes());
    return next
      ? `നിങ്ങളുടെ അടുത്ത റൂട്ടീൻ "${next.title}" ആണ്, സമയം ${next.time}.`
      : 'ഇന്നത്തെ എല്ലാ റൂട്ടീൻ റിമൈൻഡറുകളും കഴിഞ്ഞിരിക്കുന്നു.';
  }
  if (lower.includes('pending') || lower.includes('task')) {
    const pending = calm.tasks.filter((t) => !t.done);
    return pending.length > 0
      ? `ഇന്ന് നിങ്ങൾക്ക് ${pending.length} ടാസ്കുകൾ ബാക്കിയുണ്ട്. ആദ്യത്തേത്: ${pending[0].title}.`
      : 'ഇന്ന് ബാക്കി ടാസ്കുകൾ ഒന്നുമില്ല!';
  }
  if (lower.includes('bowel')) {
    const last = [...lifecare.data.me.bowel].sort((a, b) => (b.when || '').localeCompare(a.when || ''))[0];
    return last
      ? `അവസാനമായി മലവിസർജനം രേഖപ്പെടുത്തിയത് ${last.when.replace('T', ' ')} ആണ്.`
      : 'ഇതുവരെ മലവിസർജന വിവരം രേഖപ്പെടുത്തിയിട്ടില്ല.';
  }
  if (lower.includes('medicine')) {
    const pending = (calm.medications || []).filter((m) => m.status === 'pending');
    return pending.length > 0
      ? `അടുത്ത മരുന്ന് ${pending[0].name} ആണ്, സമയം ${pending[0].reminderTime}.`
      : 'എല്ലാ മരുന്നുകളും കഴിച്ചതായി രേഖപ്പെടുത്തിയിട്ടുണ്ട്.';
  }
  if (lower.includes('pay this month') || lower.includes('bill')) {
    const unpaid = calm.bills.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
    const cards = (calm.creditCards || []).reduce((s, c) => s + (c.paymentStatus === 'paid' ? 0 : c.outstanding), 0);
    return `ഈ മാസം ആകെ അടക്കാനുള്ളത് ${unpaid + cards} ആണ്.`;
  }
  if (lower.includes('expense')) {
    const spent = calm.receipts.reduce((s, r) => s + r.amount, 0);
    return `ഇതുവരെ ${calm.receipts.length} ചെലവുകളിലായി ആകെ ${spent.toFixed(0)} രൂപ രേഖപ്പെടുത്തി.`;
  }
  if (lower.includes('summar') || lower.includes('doctor')) {
    const todayUrine = lifecare.data.me.urine.filter((u) => (u.when || '').startsWith(todayIso));
    return `ഇന്ന് വെള്ളം ${calm.waterGlasses} ഗ്ലാസ്, കത്തീറ്ററൈസേഷൻ ${todayUrine.length} തവണ രേഖപ്പെടുത്തിയിട്ടുണ്ട്.`;
  }
  if (lower.includes('learning') || lower.includes('reading')) {
    const read = calm.books.filter((b) => b.status === 'read').length;
    return `നിങ്ങൾ ഇതുവരെ ${read} പുസ്തകങ്ങൾ വായിച്ചു കഴിഞ്ഞു.`;
  }
  if (lower.includes('movie') || lower.includes('watchlist')) {
    const list = (calm.watchlist || []).filter((w) => !w.watched);
    return list.length > 0
      ? `നിങ്ങളുടെ വാച്ച് ലിസ്റ്റിൽ ${list.length} സിനിമകൾ ഉണ്ട്.`
      : 'വാച്ച് ലിസ്റ്റ് ഇപ്പോൾ ശൂന്യമാണ്.';
  }
  return englishFallback;
}
