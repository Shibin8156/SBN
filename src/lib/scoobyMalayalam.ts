import type { ScoobyLangPref, ScoobyResolvedLang } from './scoobyEngine';

export interface ScoobyPromptExample {
  text: string;
  label: string;
  lang: ScoobyResolvedLang;
}

/** Natural everyday Kerala Malayalam & Manglish examples for quick testing and discovery. */
export const MALAYALAM_VOICE_PROMPTS: ScoobyPromptExample[] = [
  { text: 'ഒരു ഗ്ലാസ് വെള്ളം കുടിച്ചു', label: 'വെള്ളം', lang: 'ml' },
  { text: 'ഇന്നത്തെ പ്ലാൻ ചുരുക്കി പറയാമോ?', label: 'ഇന്നത്തെ ബ്രീഫ്', lang: 'ml' },
  { text: 'ചായയ്ക്ക് 40 രൂപ ചെലവായി', label: 'ചെലവ്', lang: 'ml' },
  { text: 'Minty ചെടിക്ക് വെള്ളം ഒഴിച്ചു, മൂഡ് നന്നാണ്', label: 'മൾട്ടി-അപ്ഡേറ്റ്', lang: 'ml' },
  { text: 'നാളെ രാവിലെ 10 മണിക്ക് ഡോക്ടർ അപ്പോയിന്റ്മെന്റ് ചേർക്കൂ', label: 'കലണ്ടർ', lang: 'ml' },
  { text: 'ഇന്ന് ചെറിയ തലവേദനയും ക്ഷീണവും ഉണ്ട്', label: 'ആരോഗ്യം', lang: 'ml' },
  { text: 'Innu 2 glass vellam kudichu, bill adachu', label: 'Manglish', lang: 'ml' },
  { text: 'എന്റെ ബാക്കി ബില്ലുകൾ കാണിക്കൂ', label: 'ബില്ലുകൾ', lang: 'ml' },
];

const MALAYALAM_SCRIPT_RE = /[\u0D00-\u0D7F]/;

/** Normalizes common Malayalam voice-recognition mishearings, digits, and spacing quirks. */
export function normalizeMalayalamTranscript(raw: string): string {
  if (!raw) return '';
  let out = raw
    // Convert Malayalam numerals (൦-൯) to standard ASCII digits for reliable parsing.
    .replace(/[൦-൯]/g, (d) => String(d.charCodeAt(0) - 0x0d66))
    // Clean stray zero-width characters left by some keyboards/recognizers next to spaces.
    .replace(/[\u200B\uFEFF]/g, '')
    // Common Kerala STT mishearings of "SCOOBY".
    .replace(/സ്[\u200c\u200d]?ക[ുൂോൊ][\u200c\u200d]?[പവഫബഭ](?:ി|ീ|്യ്|യ)?/gu, 'സ്കൂബി')
    // Common STT slips for care & daily words.
    .replace(/ക(?:[തഥ](?:്?ത)?)[ിീ](?:റ്റ|ട)[ർറ]/gu, 'കത്തീറ്റർ')
    .replace(/വെലം\s*(കുടിച്ചു|ഒഴിച്ചു|കുടിക്ക)/gu, 'വെള്ളം $1')
    .replace(/തല\s*വേധന/gu, 'തലവേദന')
    .replace(/നെഞ്ച[െേ]രി[ച്ചച]ൽ/gu, 'നെഞ്ചെരിച്ചിൽ')
    .replace(/ചിലവ[ാ]?യി/gu, 'ചെലവായി')
    .replace(/അഡിച്ചു/gu, 'അടച്ചു')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return out;
}

/** Detects Malayalam script OR rich everyday Kerala Manglish words. */
export function looksMalayalamOrManglish(text: string): boolean {
  if (MALAYALAM_SCRIPT_RE.test(text)) return true;
  return /\b(vellam|kudichu|kudich|marunnu|gulika|kazhichu|kashu|roopa|rupay|chelav|chilav|chelavayi|chilavayi|cherkku|cherkk|cheyyu|cheythu|naale|nale|mattannaal|innu|innale|ente|entha|enthanu|ethra|eppo|samayam|kelkkunnundo|namaskaram|nanni|thurakku|kaanikku|veedu|veettil|vandi|kaar|petrol|adichu|adachu|vedana|thalavedana|pachakari|bhakshanam|chaya|kaappi|oonu|njan|nee|mootram|chedi|ozhichu|vilichu|samsarichu|vaayichu|ormippikku|kurippu|nirthu|nirthoo|mathi|vendam|venda|sheri|shari|athe|kshinam|vayya|nannayi|theernnu|kazhinju|undo|illa|poyi|aayi|aaanu|aanu|parayoo|parayam|kittiyo|nokku)\b/i.test(
    text
  );
}

/** Resolves effective language using preference, Malayalam script, or Manglish markers. */
export function resolveScoobyLanguage(text: string, pref: ScoobyLangPref): ScoobyResolvedLang {
  if (pref === 'ml') return 'ml';
  if (pref === 'en') return 'en';
  return looksMalayalamOrManglish(text) ? 'ml' : 'en';
}

const STOP_RE =
  /^(stop listening|stop talking|end conversation|goodbye scooby|bye scooby|that'?s all|turn off hands[ -]?free|bye|see you|കേൾക്കുന്നത്\s*നിർത്തൂ|സംസാരം\s*നിർത്തൂ|നിർത്തൂ|നിർത്ത്|മതി|മതി\s*ഇനി|ബൈ|പൊയ്ക്കോളൂ|വേണ്ട\s*ഇനി|nirthu|nirthoo|mathi|mathi\s*ini|bye\s*scooby)$/i;

export function isStopConversationPhrase(command: string): boolean {
  const clean = command.replace(/[.!?।,]+$/g, '').trim();
  return STOP_RE.test(clean);
}

const CONFIRM_RE =
  /^(yes|confirm|proceed|ok|okay|sure|yep|yeah|do it|go ahead|അതെ|ആം|ശരി|ഉറപ്പാണ്|ചെയ്യൂ|ചെയ്യാം|ഓക്കേ|sheri|shari|athe|cheyyu)$/i;

export function isConfirmPhrase(command: string): boolean {
  const clean = command.replace(/[.!?।,]+$/g, '').trim();
  return CONFIRM_RE.test(clean);
}

const CANCEL_RE =
  /^(no|cancel|stop|never mind|nope|don'?t|വേണ്ട|വേണ്ടാ|റദ്ദാക്കുക|റദ്ദാക്കൂ|നിർത്തൂ|മാറ്റണ്ട|venda|vendam|radhakku)$/i;

export function isCancelPhrase(command: string): boolean {
  const clean = command.replace(/[.!?।,]+$/g, '').trim();
  return CANCEL_RE.test(clean);
}

/** Extracts concise personal vocabulary hints (meds, plants, contacts, tasks) to sharpen mixed Malayalam-English transcription. */
export function buildMalayalamDomainHints(parts: Array<string | undefined | null>): string {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of parts) {
    const val = (raw || '').replace(/\(sample\)/gi, '').trim();
    if (!val || val.length < 2 || val.length > 42) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(val);
    if (cleaned.length >= 24) break;
  }
  return cleaned.join(', ');
}
