import type { FinanceAccount } from './lifeTypes';

export type ParsedQuickAction =
  | {
      id: string;
      kind: 'urine';
      summary: string;
      detail: string;
      volume: number;
      note?: string;
    }
  | {
      id: string;
      kind: 'water';
      summary: string;
      detail: string;
      volume: number;
      drink?: string;
    }
  | {
      id: string;
      kind: 'leak';
      summary: string;
      detail: string;
      level: 'Mild' | 'Moderate' | 'Heavy';
    }
  | {
      id: string;
      kind: 'bowel';
      summary: string;
      detail: string;
      note?: string;
    }
  | {
      id: string;
      kind: 'finance';
      summary: string;
      detail: string;
      txType: 'income' | 'expense';
      amount: number;
      category: string;
      accountId: string;
      date: string;
      note?: string;
    }
  | {
      id: string;
      kind: 'task';
      summary: string;
      detail: string;
      title: string;
      category: 'Health' | 'Finance' | 'Family' | 'Personal';
      priority: 'High' | 'Normal';
    };

function makeActionId(kind: string, seed: string): string {
  return `${kind}:${seed.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 80)}`;
}

function normalizeCategory(raw: string, txType: 'income' | 'expense'): string {
  const lower = raw.toLowerCase();
  if (txType === 'income') {
    if (lower.includes('salary')) return 'Salary / Income';
    if (lower.includes('freelance')) return 'Freelance';
    if (lower.includes('dividend') || lower.includes('interest')) return 'Investment Return';
    return 'Other Income';
  }
  if (lower.includes('med') || lower.includes('pharm') || lower.includes('cath') || lower.includes('lab') || lower.includes('doc')) {
    return 'Medical & Pharmacy';
  }
  if (lower.includes('groc') || lower.includes('food') || lower.includes('meal') || lower.includes('fruit')) {
    return 'Groceries';
  }
  if (lower.includes('util') || lower.includes('bill') || lower.includes('power') || lower.includes('internet') || lower.includes('mobile')) {
    return 'Utilities';
  }
  if (lower.includes('trans') || lower.includes('fuel') || lower.includes('auto') || lower.includes('bus') || lower.includes('taxi')) {
    return 'Transport';
  }
  if (lower.includes('rent') || lower.includes('home')) return 'Housing & Rent';
  return 'General';
}

function inferTaskCategory(text: string): 'Health' | 'Finance' | 'Family' | 'Personal' {
  const lower = text.toLowerCase();
  if (/(cath|urine|water|fluid|med|doctor|clinic|lab|pharma|vital|bowel)/i.test(lower)) return 'Health';
  if (/(pay|bill|bank|tax|budget|insurance|invoice|money)/i.test(lower)) return 'Finance';
  if (/(mother|father|amma|appa|family|vaccine|parent)/i.test(lower)) return 'Family';
  return 'Personal';
}

/**
 * Strictly parses an explicit user prompt or spoken utterance into a single
 * confirmable LifeOS entry. Returns null when no unambiguous intent is found.
 * Never fabricates numbers or silently writes records.
 */
export function parseQuickLogIntent(
  rawText: string,
  defaultDate: string,
  accounts: FinanceAccount[] = []
): ParsedQuickAction | null {
  const text = rawText.trim();
  if (!text || text.length < 5) return null;

  // Avoid triggering inside pure informational questions unless explicit command
  const looksLikeQuestion =
    /^(what|how|why|when|where|who|can you explain|tell me about|summarize)\b/i.test(text) &&
    !/^(log|record|add|save|drank|spent|paid|received|got)\b/i.test(text);
  if (looksLikeQuestion) return null;

  // 1. Catheterisation / urine volume
  const cathMatch = text.match(
    /(?:catheteri[sz]ation|catheter|cath|urine|void(?:ed)?)\D{0,16}?(\d{2,4})\s*ml\b/i
  ) || text.match(/(\d{2,4})\s*ml\s*(?:of\s*)?(?:catheteri[sz]ation|catheter|cath|urine)\b/i);

  if (cathMatch) {
    const volume = Number(cathMatch[1]);
    if (Number.isFinite(volume) && volume > 0 && volume <= 2000) {
      return {
        id: makeActionId('urine', text),
        kind: 'urine',
        summary: `Catheterisation · ${volume} ml`,
        detail: 'Logs to today’s LifeCare diary at current time',
        volume,
      };
    }
  }

  // 2. Water / fluid intake (supports ml or litres)
  const litreMatch = text.match(
    /(?:drank|drink|log|record|add|had|took|water|fluid|hydration)?\D{0,16}?(\d+(?:\.\d+)?)\s*(?:l|litre|liter|litres|liters)\s*(?:of\s*)?(?:water|fluid|fluids|juice|tea|coffee)?\b/i
  );
  const mlWaterMatch =
    text.match(/(?:drank|drink|water|fluid|fluids|hydration|tea|coffee|juice)\D{0,16}?(\d{2,4})\s*ml\b/i) ||
    text.match(/(\d{2,4})\s*ml\s*(?:of\s*)?(?:water|fluid|fluids|tea|coffee|juice)\b/i);

  let waterMl: number | null = null;
  if (mlWaterMatch) {
    waterMl = Math.round(Number(mlWaterMatch[1]));
  } else if (litreMatch && /(water|fluid|drank|drink|hydration)/i.test(text)) {
    waterMl = Math.round(Number(litreMatch[1]) * 1000);
  }

  if (waterMl !== null && waterMl > 0 && waterMl <= 5000) {
    const drink = /coffee/i.test(text)
      ? 'Coffee'
      : /tea/i.test(text)
        ? 'Tea'
        : /juice/i.test(text)
          ? 'Juice'
          : 'Water';
    return {
      id: makeActionId('water', text),
      kind: 'water',
      summary: `${drink} intake · ${waterMl} ml`,
      detail: 'Logs to today’s LifeCare hydration diary',
      volume: waterMl,
      drink,
    };
  }

  // 3. Leak entry
  if (/\b(log|record|add|had)\b.*\bleak(?:age)?\b/i.test(text)) {
    const level: 'Mild' | 'Moderate' | 'Heavy' = /\bheavy\b/i.test(text)
      ? 'Heavy'
      : /\bmoderate\b/i.test(text)
        ? 'Moderate'
        : 'Mild';
    return {
      id: makeActionId('leak', text),
      kind: 'leak',
      summary: `Leak entry · ${level}`,
      detail: 'Logs to today’s LifeCare leak tracker',
      level,
    };
  }

  // 4. Bowel movement entry
  if (/\b(log|record|add|had)\b.*\bbowel\b/i.test(text)) {
    return {
      id: makeActionId('bowel', text),
      kind: 'bowel',
      summary: 'Bowel movement',
      detail: 'Logs to today’s LifeCare bowel diary',
    };
  }

  // 5. Finance expense or income
  const expenseMatch = text.match(
    /(?:spent|paid|expense|bought)\s*(?:₹|rs\.?|inr|\$|€)?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:on|for|at|towards)?\s*(.{2,60})?$/i
  );
  const incomeMatch = text.match(
    /(?:income|received|earned|got|salary)\s*(?:₹|rs\.?|inr|\$|€)?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:from|for|as)?\s*(.{2,60})?$/i
  );
  const finMatch = expenseMatch || incomeMatch;
  if (finMatch) {
    const txType: 'income' | 'expense' = incomeMatch && !expenseMatch ? 'income' : 'expense';
    const rawAmt = Number(finMatch[1].replace(/,/g, ''));
    const rawDesc = (finMatch[2] || '').trim().replace(/[.!?]+$/, '');
    if (Number.isFinite(rawAmt) && rawAmt > 0 && rawAmt <= 100000000) {
      const category = normalizeCategory(rawDesc, txType);
      const account =
        accounts.find((a) => a.type === 'Cash' && /cash/i.test(text)) ||
        accounts.find((a) => a.type === 'Bank') ||
        accounts[0];
      return {
        id: makeActionId('finance', text),
        kind: 'finance',
        summary: `${txType === 'income' ? 'Income' : 'Expense'} · ${rawAmt.toLocaleString()} (${category})`,
        detail: `${rawDesc || category} · ${account ? account.name : 'Primary ledger'} · ${defaultDate}`,
        txType,
        amount: rawAmt,
        category,
        accountId: account?.id || 'acc-bank',
        date: defaultDate,
        note: rawDesc || undefined,
      };
    }
  }

  // 6. Task / Reminder
  const taskMatch = text.match(/^(?:add\s+task|new\s+task|todo|remind\s+me\s+to)\s*[:\-]?\s*(.{3,120})$/i);
  if (taskMatch) {
    const title = taskMatch[1].trim().replace(/[.!?]+$/, '');
    if (title.length >= 3) {
      const category = inferTaskCategory(title);
      const priority = /\b(urgent|asap|high|important|today)\b/i.test(text) ? 'High' : 'Normal';
      return {
        id: makeActionId('task', text),
        kind: 'task',
        summary: `Task · ${title}`,
        detail: `${category} · ${priority} priority`,
        title,
        category,
        priority,
      };
    }
  }

  return null;
}
