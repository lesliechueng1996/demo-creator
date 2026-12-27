import 'server-only';

import { refresh } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { requireSession } from '@/lib/auth/session';
import { HttpException, NotFoundException } from '@/lib/http/errors';
import { createLogger } from '@/lib/logger';
import type { ActionResult } from './result';

const log = createLogger('action');
const MISSING_SESSION_MESSAGE = '请先登录。';
const GENERIC_ERROR_MESSAGE = '操作失败，请稍后重试。';

export async function runWorkspaceAction<T>(
  work: (userId: string) => Promise<T>,
  notFoundMessage: string,
): Promise<ActionResult<T>> {
  try {
    const session = await requireSession();
    if (!session) {
      return { ok: false, error: MISSING_SESSION_MESSAGE };
    }

    const data = await work(session.user.id);
    refresh();
    return { ok: true, data };
  } catch (error) {
    unstable_rethrow(error);

    if (error instanceof NotFoundException) {
      return { ok: false, error: notFoundMessage };
    }

    if (error instanceof HttpException) {
      return { ok: false, error: error.message };
    }

    log.error({ err: error }, 'unhandled action error');
    return { ok: false, error: GENERIC_ERROR_MESSAGE };
  }
}
