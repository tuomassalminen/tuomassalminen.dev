import { isConversation, maxAnswerLength, maxTurns, type Turn } from './conversation';

interface Services {
  isWithinLimit: (visitor: string) => Promise<boolean>;
  askClaude: (turns: Turn[]) => Promise<string>;
}

const maxBodyLength = maxTurns * maxAnswerLength;

const parseTurns = (body: string): unknown => {
  try {
    return JSON.parse(body).turns;
  } catch {
    return undefined;
  }
};

const refuse = (status: number) => new Response(null, { status });

export const handleQuestion = async (
  request: Request,
  { isWithinLimit, askClaude }: Services,
): Promise<Response> => {
  if (request.method !== 'POST') return refuse(405);
  if (request.headers.get('Sec-Fetch-Site') !== 'same-origin') return refuse(403);
  if (Number(request.headers.get('Content-Length')) > maxBodyLength) return refuse(413);
  if (!(await isWithinLimit(request.headers.get('CF-Connecting-IP') ?? 'unknown'))) {
    return refuse(429);
  }

  const turns = parseTurns(await request.text());
  if (!isConversation(turns)) return refuse(400);

  try {
    return Response.json({ answer: await askClaude(turns) });
  } catch (error) {
    console.error('Asking Claude failed:', error instanceof Error ? error.name : 'unknown error');
    return refuse(502);
  }
};
