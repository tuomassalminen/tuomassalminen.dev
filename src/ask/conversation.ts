export interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

export const maxQuestionLength = 500;
export const maxAnswerLength = 6000;
export const maxTurns = 9;

export const latestTurns = (turns: Turn[]) => turns.slice(-maxTurns);

const isTurn = (value: unknown, index: number): value is Turn => {
  if (typeof value !== 'object' || value === null) return false;
  const { role, content } = value as Partial<Turn>;
  const isQuestion = index % 2 === 0;
  return (
    role === (isQuestion ? 'user' : 'assistant') &&
    typeof content === 'string' &&
    content.trim() !== '' &&
    content.length <= (isQuestion ? maxQuestionLength : maxAnswerLength)
  );
};

export const isConversation = (value: unknown): value is Turn[] =>
  Array.isArray(value) && value.length <= maxTurns && value.length % 2 === 1 && value.every(isTurn);
