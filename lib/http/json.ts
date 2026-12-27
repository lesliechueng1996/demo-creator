import 'server-only';

import { BadRequestException } from './errors';

export async function readJsonObject(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new BadRequestException('请求内容无效。');
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('请求内容无效。');
  }

  return body as Record<string, unknown>;
}
