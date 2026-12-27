export const questionCounts = { all: 4018, answerable: 1154 } as const;

export type Questions = keyof typeof questionCounts;
export type Metric = 'f1' | 'exactMatch';

export const metricNames: Record<Metric, string> = { f1: 'F1', exactMatch: 'Exact match' };

interface ModelScores {
  model: string;
  fineTuned: boolean;
  scores: Record<Questions, Record<Metric, number>>;
}

export const modelScores: ModelScores[] = [
  {
    model: 'GPT-4o-mini',
    fineTuned: true,
    scores: {
      all: { f1: 93.32, exactMatch: 91.21 },
      answerable: { f1: 82.03, exactMatch: 74.7 },
    },
  },
  {
    model: 'DistilBERT',
    fineTuned: true,
    scores: {
      all: { f1: 87.59, exactMatch: 84.67 },
      answerable: { f1: 75.93, exactMatch: 65.77 },
    },
  },
  {
    model: 'BERT',
    fineTuned: true,
    scores: {
      all: { f1: 87.33, exactMatch: 85.09 },
      answerable: { f1: 66.27, exactMatch: 58.49 },
    },
  },
  {
    model: 'GPT-4o',
    fineTuned: false,
    scores: {
      all: { f1: 87.2, exactMatch: 82.13 },
      answerable: { f1: 62.81, exactMatch: 45.15 },
    },
  },
  {
    model: 'GPT-4o-mini',
    fineTuned: false,
    scores: {
      all: { f1: 83.83, exactMatch: 78.2 },
      answerable: { f1: 51.16, exactMatch: 31.54 },
    },
  },
  {
    model: 'Llama 3.1 8B',
    fineTuned: true,
    scores: {
      all: { f1: 82.165, exactMatch: 78.22 },
      answerable: { f1: 51.83, exactMatch: 38.13 },
    },
  },
  {
    model: 'Llama 3.1 8B',
    fineTuned: false,
    scores: {
      all: { f1: 68.43, exactMatch: 64.63 },
      answerable: { f1: 36.11, exactMatch: 22.88 },
    },
  },
];

export const formatScore = (score: number) => (Math.round(score * 10) / 10).toFixed(1);

export const describeView = (questions: Questions, metric: Metric) => {
  const count = questionCounts[questions].toLocaleString('en');
  const scope =
    questions === 'all' ? `all ${count} questions` : `the ${count} questions that have an answer`;
  return `${metricNames[metric]} score on ${scope}, out of 100`;
};
