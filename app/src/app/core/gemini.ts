/**
 * Gemini assistant: what is sent to Google's Gemini API, and how its answers are read.
 * Pure functions, unit tested. The network call is in assistant.service.ts.
 *
 * The user brings their own API key (free tier from Google AI Studio). The phone calls
 * Google directly: there is still no Flousi server.
 *
 * Only a summary of the numbers leaves the phone (see budgetContext): totals per category
 * and per day, the salary month, past months and goals. Never the store names, notes,
 * bill names, receipt photos or single expenses.
 *
 * API: REST generateContent, v1beta (ai.google.dev/api/generate-content), key in the
 * x-goog-api-key header. Model checked on ai.google.dev in December 2026: gemini-3.8-flash is
 * stable and has a free tier.
 */

import { Snapshot } from './budget';
import { CategoryId, Lang, PastCycle, Plan } from './models';
import { round3 } from './money';

export const GEMINI_MODEL = 'gemini-3.8-flash';
export const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_KEY_PAGE = 'https://aistudio.google.com/apikey';

/** How many earlier questions and answers are sent back with a new question. */
export const HISTORY_TURNS = 6;

export interface GoalSummary {
  name: string;
  kind: string;
  target: number;
  saved: number;
  deadline?: string;
  /** month the plan reaches it, YYYY-MM-DD */
  eta: string | null;
  late: boolean;
  done: boolean;
}

export interface BudgetContext {
  today: string;
  currency: 'TND';
  salaryMonth: {
    salary: number;
    savingsRate: number;
    savingsSetAside: number;
    billsTotal: number;
    billsCount: number;
    spendingMoney: number;
    start: string;
    nextPayday: string;
    daysLeftIncludingToday: number;
  };
  now: {
    spentThisMonth: number;
    spentToday: number;
    budgetToday: number;
    leftToday: number;
    leftThisMonth: number;
    evenDailyBudget: number;
    expectedLeftOnPayday: number;
    putAsideFromBudget: number;
  };
  spentByCategory: Partial<Record<CategoryId, number>>;
  /** this salary month, day by day (days without spending are left out) */
  spentByDay: Record<string, number>;
  pastMonths: {
    start: string;
    end: string;
    salary: number;
    saved: number;
    spent: number;
    leftover: number;
  }[];
  goals: GoalSummary[];
  savedTotal: number;
}

/** The numbers the assistant may see. Built from aggregates only: no store, note or bill name. */
export function budgetContext(input: {
  plan: Plan;
  snap: Snapshot;
  today: string;
  /** this salary month's expenses: only day and amount are read */
  cycle: { day: string; amount: number }[];
  history: PastCycle[];
  goals: GoalSummary[];
  savedTotal: number;
}): BudgetContext {
  const { plan, snap, today } = input;
  const spentByDay: Record<string, number> = {};
  for (const e of [...input.cycle].sort((a, b) => a.day.localeCompare(b.day))) {
    if (e.day > today) continue;
    spentByDay[e.day] = round3((spentByDay[e.day] ?? 0) + e.amount);
  }
  const spentByCategory: Partial<Record<CategoryId, number>> = {};
  for (const c of snap.byCategory) if (c.amount > 0) spentByCategory[c.id] = c.amount;
  return {
    today,
    currency: 'TND',
    salaryMonth: {
      salary: plan.salary,
      savingsRate: plan.savingsRate,
      savingsSetAside: snap.savings,
      billsTotal: snap.billsTotal,
      billsCount: plan.bills.length,
      spendingMoney: snap.flexible,
      start: plan.cycleStart,
      nextPayday: plan.nextPayday,
      daysLeftIncludingToday: snap.daysLeft,
    },
    now: {
      spentThisMonth: snap.spentCycle,
      spentToday: snap.spentToday,
      budgetToday: snap.dailyBudget,
      leftToday: snap.leftToday,
      leftThisMonth: snap.leftCycle,
      evenDailyBudget: snap.baseDaily,
      expectedLeftOnPayday: snap.projection,
      putAsideFromBudget: snap.putAside,
    },
    spentByCategory,
    spentByDay,
    pastMonths: input.history
      .slice(-6)
      .map((h) => ({
        start: h.start,
        end: h.end,
        salary: h.salary,
        saved: h.saved,
        spent: h.spent,
        leftover: h.leftover,
      })),
    goals: input.goals,
    savedTotal: input.savedTotal,
  };
}

const LANG_NAME: Record<Lang, string> = {
  fr: 'French',
  ar: 'Arabic (Modern Standard, a few Tunisian words are welcome)',
  en: 'English',
};

export function systemPrompt(lang: Lang, context: BudgetContext): string {
  return [
    'You are Flousi, a friendly money companion with a Tunisian touch, inside a private budgeting app.',
    'The user is paid monthly in Tunisian dinars (DT). Their plan: savings are set aside on payday, fixed bills are reserved,',
    'and the rest ("spendingMoney") is spread over the days until the next payday; money not spent rolls over to the next days.',
    `Always answer in ${LANG_NAME[lang]}.`,
    'Keep answers short: 2 to 6 sentences, or a short list of at most 5 lines starting with "- ". Plain text, no Markdown, no bold, no headings.',
    'Use only the numbers below. Write amounts like "12,500 DT" (3 decimals) or round to whole dinars. Do not invent prices, shops, deals or expenses.',
    'Give concrete, doable advice for daily micro-management: what to spend today, where to cut, how fast a goal can be reached.',
    'If the data cannot answer, say so in one sentence. Do not give investment, loan or tax advice.',
    'Category ids: groceries, cafe (cafés and restaurants), shopping, transport, health, other.',
    '',
    'Budget data (JSON):',
    JSON.stringify(context),
  ].join('\n');
}

export interface Turn {
  role: 'user' | 'model';
  text: string;
}

/** Body for POST models/{model}:generateContent. */
export function generateRequest(
  lang: Lang,
  context: BudgetContext,
  history: Turn[],
  question: string,
) {
  const turns = [...history.slice(-HISTORY_TURNS), { role: 'user' as const, text: question }];
  return {
    systemInstruction: { parts: [{ text: systemPrompt(lang, context) }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: {
      temperature: 0.6,
      // thought tokens count toward this limit; "low" keeps answers quick and inside the free quota
      maxOutputTokens: 2048,
      thinkingConfig: { thinkingLevel: 'low' },
    },
  };
}

export type GeminiErrorKind =
  'badKey' | 'quota' | 'busy' | 'blocked' | 'empty' | 'offline' | 'other';

export class GeminiError extends Error {
  constructor(
    readonly kind: GeminiErrorKind,
    message?: string,
  ) {
    super(message ?? kind);
  }
}

interface Part {
  text?: string;
  thought?: boolean;
}
interface GenerateResponse {
  candidates?: { content?: { parts?: Part[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

/** The answer's text, without thought summaries. Throws GeminiError when there is none. */
export function readAnswer(body: unknown): string {
  const res = (body ?? {}) as GenerateResponse;
  if (res.promptFeedback?.blockReason)
    throw new GeminiError('blocked', res.promptFeedback.blockReason);
  const cand = res.candidates?.[0];
  const text = (cand?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
  if (text) return cleanText(text);
  if (
    cand?.finishReason &&
    ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(cand.finishReason)
  )
    throw new GeminiError('blocked', cand.finishReason);
  throw new GeminiError('empty', cand?.finishReason);
}

/** The model is asked for plain text; remove Markdown emphasis and headings it may still add. */
export function cleanText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[*•]\s+/gm, '- ')
    .trim();
}

/** Sorts an HTTP error from the Gemini API into something the screen can explain. */
export function errorKind(status: number, body: unknown): GeminiErrorKind {
  const err = (
    body as {
      error?: { status?: string; message?: string; details?: { reason?: string }[] };
    } | null
  )?.error;
  const reasons = (err?.details ?? []).map((d) => d?.reason ?? '');
  if (reasons.some((r) => r.startsWith('API_KEY')) || status === 401 || status === 403)
    return 'badKey';
  if (status === 400 && /api key/i.test(err?.message ?? '')) return 'badKey';
  if (status === 429 || err?.status === 'RESOURCE_EXHAUSTED') return 'quota';
  if (status >= 500) return 'busy';
  return 'other';
}

/** A pasted key: trimmed, no spaces inside. Returns null when it cannot be a key. */
export function cleanKey(raw: string): string | null {
  const key = raw.trim();
  if (key.length < 20 || key.length > 200 || /\s/.test(key)) return null;
  return key;
}
