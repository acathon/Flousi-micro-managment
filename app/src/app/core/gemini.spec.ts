import { computeSnapshot } from './budget';
import {
  budgetContext,
  cleanKey,
  cleanText,
  errorKind,
  GeminiError,
  generateRequest,
  HISTORY_TURNS,
  readAnswer,
  systemPrompt,
  Turn,
} from './gemini';
import { Expense, Plan } from './models';

const plan: Plan = {
  salary: 2400,
  savingsRate: 0.1,
  bills: [
    { id: 'rent', label: 'Loyer rue de Marseille', amount: 650 },
    { id: 'steg', label: 'STEG', amount: 85 },
  ],
  cycleStart: '2026-11-25',
  nextPayday: '2026-12-25',
};

const expenses: Expense[] = [
  {
    id: 'a',
    amount: 18.45,
    category: 'groceries',
    day: '2026-12-15',
    time: '12:15',
    store: 'Aziza Lac',
    note: 'cadeau pour Sami',
    source: 'receipt',
  },
  { id: 'b', amount: 4.5, category: 'cafe', day: '2026-12-15', time: '08:10', source: 'manual' },
  {
    id: 'c',
    amount: 40,
    category: 'shopping',
    day: '2026-12-10',
    time: '18:00',
    store: 'Zara',
    source: 'manual',
  },
  {
    id: 'later',
    amount: 99,
    category: 'other',
    day: '2026-12-16',
    time: '10:00',
    source: 'manual',
  },
];

const today = '2026-12-15';
const snap = computeSnapshot(plan, expenses, today);
const goals = [
  {
    name: 'Xbox',
    kind: 'console',
    target: 1800,
    saved: 600,
    eta: '2027-04-25',
    late: false,
    done: false,
  },
];

function context() {
  return budgetContext({ plan, snap, today, cycle: expenses, history: [], goals, savedTotal: 600 });
}

describe('budgetContext', () => {
  it('sends totals by day and category, not single expenses', () => {
    const c = context();
    expect(c.spentByDay).toEqual({ '2026-12-10': 40, '2026-12-15': 22.95 });
    expect(c.spentByCategory.groceries).toBe(18.45);
    expect(c.spentByCategory.cafe).toBe(4.5);
    expect(c.salaryMonth.billsTotal).toBe(735);
    expect(c.salaryMonth.billsCount).toBe(2);
    expect(c.now.budgetToday).toBe(snap.dailyBudget);
    expect(c.goals[0].name).toBe('Xbox');
  });

  it('never contains store names, notes or bill names', () => {
    const json = JSON.stringify(context());
    for (const word of ['Aziza', 'Zara', 'Sami', 'Marseille', 'STEG', 'receipt'])
      expect(json).not.toContain(word);
  });

  it('leaves out days after today', () => {
    expect(context().spentByDay['2026-12-16']).toBeUndefined();
  });

  it('keeps the last 6 past months only', () => {
    const history = Array.from({ length: 9 }, (_, k) => ({
      start: `2026-0${k + 1}-25`,
      end: 'x',
      salary: 2400,
      saved: 240,
      spent: 1000,
      leftover: 10,
    }));
    const c = budgetContext({ plan, snap, today, cycle: [], history, goals: [], savedTotal: 0 });
    expect(c.pastMonths.length).toBe(6);
    expect(c.pastMonths[0].start).toBe('2026-04-25');
  });
});

describe('generateRequest', () => {
  it('puts the budget in the system instruction and the question last', () => {
    const body = generateRequest('fr', context(), [], 'Combien aujourd’hui ?');
    expect(body.systemInstruction.parts[0].text).toContain('"budgetToday"');
    expect(body.systemInstruction.parts[0].text).toContain('Always answer in French');
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: 'Combien aujourd’hui ?' }] }]);
    expect(body.generationConfig.thinkingConfig.thinkingLevel).toBe('low');
  });

  it('sends back only the last turns of the conversation', () => {
    const history: Turn[] = Array.from({ length: 10 }, (_, k) => ({
      role: k % 2 ? 'model' : 'user',
      text: `t${k}`,
    }));
    const body = generateRequest('en', context(), history, 'next');
    expect(body.contents.length).toBe(HISTORY_TURNS + 1);
    expect(body.contents[0].parts[0].text).toBe(`t${10 - HISTORY_TURNS}`);
    expect(body.contents.at(-1)).toEqual({ role: 'user', parts: [{ text: 'next' }] });
  });

  it('asks for Arabic when the app is in Arabic', () => {
    expect(systemPrompt('ar', context())).toContain('Always answer in Arabic');
  });
});

describe('readAnswer', () => {
  it('joins the text parts and skips thought summaries', () => {
    const res = {
      candidates: [
        {
          content: {
            parts: [
              { text: 'thinking…', thought: true },
              { text: 'Tu peux ' },
              { text: 'dépenser **40 DT**.' },
            ],
          },
          finishReason: 'STOP',
        },
      ],
    };
    expect(readAnswer(res)).toBe('Tu peux dépenser 40 DT.');
  });

  it('reports a blocked prompt', () => {
    expect(() => readAnswer({ promptFeedback: { blockReason: 'SAFETY' } })).toThrowError(
      GeminiError,
    );
    try {
      readAnswer({ candidates: [{ finishReason: 'SAFETY' }] });
    } catch (e) {
      expect((e as GeminiError).kind).toBe('blocked');
    }
  });

  it('reports an empty answer', () => {
    try {
      readAnswer({ candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] });
      throw new Error('should throw');
    } catch (e) {
      expect((e as GeminiError).kind).toBe('empty');
    }
  });
});

describe('cleanText', () => {
  it('removes Markdown the model may add', () => {
    expect(cleanText('## Ton mois\n* **Courses** : 120 DT\n• Café : 30 DT')).toBe(
      'Ton mois\n- Courses : 120 DT\n- Café : 30 DT',
    );
  });
});

describe('errorKind', () => {
  it('recognises a bad key', () => {
    expect(
      errorKind(400, {
        error: {
          status: 'INVALID_ARGUMENT',
          message: 'API key not valid. Please pass a valid API key.',
          details: [{ reason: 'API_KEY_INVALID' }],
        },
      }),
    ).toBe('badKey');
    expect(errorKind(403, null)).toBe('badKey');
  });

  it('recognises the free limit and an overloaded service', () => {
    expect(errorKind(429, { error: { status: 'RESOURCE_EXHAUSTED' } })).toBe('quota');
    expect(errorKind(503, { error: { status: 'UNAVAILABLE' } })).toBe('busy');
    expect(errorKind(400, { error: { status: 'INVALID_ARGUMENT', message: 'bad field' } })).toBe(
      'other',
    );
  });
});

describe('cleanKey', () => {
  it('trims a pasted key and refuses what cannot be one', () => {
    expect(cleanKey('  AIzaSyD-abcdefghijklmnopqrstuvwx \n')).toBe(
      'AIzaSyD-abcdefghijklmnopqrstuvwx',
    );
    expect(cleanKey('short')).toBeNull();
    expect(cleanKey('AIzaSyD abcdefghijklmnopqrstuvwx')).toBeNull();
  });
});
