import 'server-only';

import { unstable_rethrow } from 'next/navigation';
import { createLogger } from '@/lib/logger';
import { HttpException, InternalServerErrorException } from './errors';

const log = createLogger('api');

type ApiHandler<TContext> = (
  request: Request,
  context: TContext,
) => Promise<Response> | Response;

export function withApiHandler<TContext = unknown>(
  handler: ApiHandler<TContext>,
) {
  return async (request: Request, context: TContext): Promise<Response> => {
    try {
      return await handler(request, context);
    } catch (error) {
      unstable_rethrow(error);

      if (error instanceof HttpException) {
        return Response.json(
          { error: error.message },
          { status: error.status },
        );
      }

      log.error({ err: error }, 'unhandled API error');
      const fallback = new InternalServerErrorException();
      return Response.json(
        { error: fallback.message },
        { status: fallback.status },
      );
    }
  };
}
