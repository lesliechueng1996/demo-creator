import { deleteUserFolder, updateUserFolder } from '@/domain/folders';
import { requireApiSession } from '@/lib/auth/api';
import { withApiHandler } from '@/lib/http/handler';
import { readJsonObject } from '@/lib/http/json';

type FolderRouteContext = {
  params: Promise<{ folderId: string }>;
};

export const PATCH = withApiHandler(
  async (request: Request, context: FolderRouteContext) => {
    const session = await requireApiSession(request);
    const { folderId } = await context.params;
    const body = await readJsonObject(request);
    const folder = await updateUserFolder(session.user.id, folderId, {
      name: body.name,
      parentId: body.parentId,
    });

    return Response.json({ folder });
  },
);

export const DELETE = withApiHandler(
  async (request: Request, context: FolderRouteContext) => {
    const session = await requireApiSession(request);
    const { folderId } = await context.params;
    await deleteUserFolder(session.user.id, folderId);
    return Response.json({ ok: true });
  },
);
