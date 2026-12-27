import { createAskClaude } from './claude';
import context from './context.txt';
import { handleQuestion } from './handle-question';

interface Env {
  ANTHROPIC_API_KEY: string;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  VISITOR_LIMIT: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
}

export default {
  fetch: (request: Request, env: Env) => {
    if (new URL(request.url).pathname !== '/api/ask') return env.ASSETS.fetch(request);

    return handleQuestion(request, {
      isWithinLimit: async (visitor) => (await env.VISITOR_LIMIT.limit({ key: visitor })).success,
      askClaude: (turns) => createAskClaude(env.ANTHROPIC_API_KEY, context)(turns),
    });
  },
};
