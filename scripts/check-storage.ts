import { S3Client } from 'bun';
import { config } from '../lib/config';
import { createLogger } from '../lib/logger';
import { deleteObject, getObject, headObject, putObject } from '../lib/storage';

const log = createLogger('check-storage');

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function bytesEqual(left: Uint8Array, right: Uint8Array) {
  return (
    left.byteLength === right.byteLength &&
    left.every((value, index) => value === right[index])
  );
}

async function assertUnauthenticatedGetFails(key: string) {
  const url = `${config.s3.endpoint.replace(/\/$/, '')}/${config.s3.bucket}/${key}`;
  const response = await fetch(url);
  assert(
    !response.ok,
    `Unauthenticated GET ${url} unexpectedly succeeded with ${response.status}.`,
  );
  log.info(
    { status: response.status, url },
    'unauthenticated GET failed as expected',
  );
}

async function assertFailedPutKeepsPreviousObject(
  key: string,
  previous: Uint8Array,
) {
  const badClient = new S3Client({
    accessKeyId: config.s3.accessKeyId,
    secretAccessKey: 'definitely-wrong-secret',
    bucket: config.s3.bucket,
    region: config.s3.region,
    endpoint: config.s3.endpoint,
    virtualHostedStyle: false,
  });

  let failed = false;
  try {
    await badClient.write(key, 'replacement-should-not-land');
  } catch {
    failed = true;
  }

  assert(failed, 'Put with invalid credentials should fail.');

  const current = await getObject(key);
  assert(
    bytesEqual(current.body, previous),
    'Failed put replaced or corrupted the previous object.',
  );
}

try {
  const key = `healthchecks/story-02-${Date.now()}.txt`;
  const original = new TextEncoder().encode('story-02-original');

  await putObject({
    key,
    body: original,
    contentType: 'text/plain',
  });

  const head = await headObject(key);
  assert(
    head.byteSize === original.byteLength,
    'HEAD returned the wrong size.',
  );

  const stored = await getObject(key);
  assert(bytesEqual(stored.body, original), 'GET returned the wrong bytes.');

  await assertUnauthenticatedGetFails(key);
  await assertFailedPutKeepsPreviousObject(key, original);

  await deleteObject(key);

  let missing = false;
  try {
    await headObject(key);
  } catch {
    missing = true;
  }
  assert(missing, 'HEAD succeeded after delete.');

  log.info({ key }, 'storage check passed');
} catch (error) {
  log.error({ err: error }, 'storage check failed');
  process.exitCode = 1;
}
