import { createUserFolder, listUserFolders } from '@/domain/folders';
import { requireApiSession } from '@/lib/auth/api';
import { withApiHandler } from '@/lib/http/handler';
import { readJsonObject } from '@/lib/http/json';

export const GET = withApiHandler(async (request: Request) => {
  const session = await requireApiSession(request);
  const folders = await listUserFolders(session.user.id);
  return Response.json({ folders });
});

export const POST = withApiHandler(async (request: Request) => {
  const session = await requireApiSession(request);
  const body = await readJsonObject(request);
  const folder = await createUserFolder(session.user.id, {
    name: body.name,
    parentId: body.parentId,
  });

  return Response.json({ folder }, { status: 201 });
});
