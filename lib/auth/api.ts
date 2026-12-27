import 'server-only';

import { UnauthorizedException } from '@/lib/http/errors';
import { auth } from './index';

export async function requireApiSession(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    throw new UnauthorizedException();
  }

  return session;
}
