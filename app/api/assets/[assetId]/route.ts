import { requireOwnedAsset } from '@/lib/access';
import { requireApiSession } from '@/lib/auth/api';
import { NotFoundException } from '@/lib/http/errors';
import { withApiHandler } from '@/lib/http/handler';
import { getObjectStream, type StoredObjectStream } from '@/lib/storage';

type AssetRouteContext = {
  params: Promise<{ assetId: string }>;
};

export const GET = withApiHandler(
  async (request: Request, context: AssetRouteContext) => {
    const session = await requireApiSession(request);
    const { assetId } = await context.params;
    const ownedAsset = await requireOwnedAsset(session.user.id, assetId);

    let stored: StoredObjectStream;
    try {
      stored = await getObjectStream(ownedAsset.objectKey);
    } catch {
      throw new NotFoundException();
    }

    return new Response(stored.body, {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Length': String(stored.byteSize),
        'Content-Type': ownedAsset.mimeType,
      },
    });
  },
);
