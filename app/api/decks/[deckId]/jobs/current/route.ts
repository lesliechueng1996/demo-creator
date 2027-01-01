import { deckIdSchema, parseWithSchema } from '@/domain/decks/schema';
import { getCurrentDeckJob } from '@/domain/jobs';
import { requireApiSession } from '@/lib/auth/api';
import { withApiHandler } from '@/lib/http/handler';

type CurrentJobRouteContext = {
  params: Promise<{ deckId: string }>;
};

export const GET = withApiHandler(
  async (request: Request, context: CurrentJobRouteContext) => {
    const session = await requireApiSession(request);
    const { deckId } = await context.params;
    const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
    const job = await getCurrentDeckJob(session.user.id, ownedDeckId);

    return Response.json(
      { job },
      {
        headers: {
          'Cache-Control': 'private, no-store',
        },
      },
    );
  },
);
