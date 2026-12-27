import { S3Client } from 'bun';
import { config } from '../config';

export type PutObjectInput = {
  key: string;
  body: string | Uint8Array | ArrayBuffer | Blob;
  contentType?: string;
};

export type StoredObject = {
  key: string;
  body: Uint8Array;
  contentType: string;
  byteSize: number;
};

export type ObjectHead = {
  key: string;
  contentType: string;
  byteSize: number;
  etag: string;
  lastModified: Date;
};

export type StoredObjectStream = {
  key: string;
  body: ReadableStream<Uint8Array>;
  contentType: string;
  byteSize: number;
};

let client: S3Client | undefined;

function requireS3Config() {
  const {
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    forcePathStyle,
  } = config.s3;

  const missing = [
    ['S3_ENDPOINT', endpoint],
    ['S3_REGION', region],
    ['S3_BUCKET', bucket],
    ['S3_ACCESS_KEY_ID', accessKeyId],
    ['S3_SECRET_ACCESS_KEY', secretAccessKey],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(`Missing S3 configuration: ${missing.join(', ')}`);
  }

  if (forcePathStyle === undefined) {
    throw new Error('Missing S3 configuration: S3_FORCE_PATH_STYLE');
  }

  if (!forcePathStyle) {
    throw new Error(
      'S3_FORCE_PATH_STYLE must be true so requests use path-style addressing.',
    );
  }

  return {
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
  };
}

function getClient() {
  if (client) {
    return client;
  }

  const s3 = requireS3Config();
  client = new S3Client({
    accessKeyId: s3.accessKeyId,
    secretAccessKey: s3.secretAccessKey,
    bucket: s3.bucket,
    region: s3.region,
    endpoint: s3.endpoint,
    virtualHostedStyle: false,
  });

  return client;
}

function requireObjectKey(key: string) {
  const trimmed = key.trim();
  if (!trimmed) {
    throw new Error('Object key is required.');
  }

  return trimmed;
}

export async function putObject({
  key,
  body,
  contentType,
}: PutObjectInput): Promise<void> {
  const objectKey = requireObjectKey(key);

  try {
    await getClient().write(
      objectKey,
      body,
      contentType ? { type: contentType } : undefined,
    );
  } catch (error) {
    throw new Error(`Failed to put object "${objectKey}".`, { cause: error });
  }
}

export async function getObject(key: string): Promise<StoredObject> {
  const objectKey = requireObjectKey(key);
  const file = getClient().file(objectKey);

  try {
    const [body, stat] = await Promise.all([file.bytes(), file.stat()]);
    return {
      key: objectKey,
      body,
      contentType: stat.type,
      byteSize: stat.size,
    };
  } catch (error) {
    throw new Error(`Failed to get object "${objectKey}".`, { cause: error });
  }
}

export async function getObjectStream(
  key: string,
): Promise<StoredObjectStream> {
  const objectKey = requireObjectKey(key);
  const file = getClient().file(objectKey);

  try {
    const stat = await file.stat();
    return {
      key: objectKey,
      body: file.stream(),
      contentType: stat.type,
      byteSize: stat.size,
    };
  } catch (error) {
    throw new Error(`Failed to get object "${objectKey}".`, { cause: error });
  }
}

export async function headObject(key: string): Promise<ObjectHead> {
  const objectKey = requireObjectKey(key);

  try {
    const stat = await getClient().stat(objectKey);
    return {
      key: objectKey,
      contentType: stat.type,
      byteSize: stat.size,
      etag: stat.etag,
      lastModified: stat.lastModified,
    };
  } catch (error) {
    throw new Error(`Failed to head object "${objectKey}".`, { cause: error });
  }
}

export async function deleteObject(key: string): Promise<void> {
  const objectKey = requireObjectKey(key);

  try {
    await getClient().delete(objectKey);
  } catch (error) {
    throw new Error(`Failed to delete object "${objectKey}".`, {
      cause: error,
    });
  }
}
