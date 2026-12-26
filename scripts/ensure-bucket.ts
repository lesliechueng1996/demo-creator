import { createHash, createHmac } from 'node:crypto';
import { config } from '../lib/config';
import { createLogger } from '../lib/logger';

const log = createLogger('ensure-bucket');

function requireS3Config() {
  const { endpoint, region, bucket, accessKeyId, secretAccessKey } = config.s3;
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

  return { endpoint, region, bucket, accessKeyId, secretAccessKey };
}

function hmac(key: Buffer | string, value: string) {
  return createHmac('sha256', key).update(value, 'utf8').digest();
}

function sha256Hex(value: string) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function amzTimestamp(date: Date) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function signingKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
) {
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  return hmac(kService, 'aws4_request');
}

async function createBucket() {
  const s3 = requireS3Config();
  const endpoint = new URL(s3.endpoint);
  const now = new Date();
  const amzDate = amzTimestamp(now);
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex('');
  const canonicalUri = `/${s3.bucket}`;
  const canonicalHeaders = [
    `host:${endpoint.host}`,
    `x-amz-content-sha256:${payloadHash}`,
    `x-amz-date:${amzDate}`,
  ].join('\n');
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    `${canonicalHeaders}\n`,
    signedHeaders,
    payloadHash,
  ].join('\n');
  const credentialScope = `${dateStamp}/${s3.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');
  const signature = createHmac(
    'sha256',
    signingKey(s3.secretAccessKey, dateStamp, s3.region),
  )
    .update(stringToSign, 'utf8')
    .digest('hex');

  const response = await fetch(new URL(canonicalUri, endpoint), {
    method: 'PUT',
    headers: {
      Authorization: `AWS4-HMAC-SHA256 Credential=${s3.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    },
  });

  if (response.ok || response.status === 409) {
    log.info({ bucket: s3.bucket, status: response.status }, 'bucket ready');
    return;
  }

  const body = await response.text();
  throw new Error(
    `Failed to create bucket "${s3.bucket}": ${response.status} ${body}`,
  );
}

try {
  await createBucket();
} catch (error) {
  log.error({ err: error }, 'ensure bucket failed');
  process.exitCode = 1;
}
