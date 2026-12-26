const seedUserRoles = ['admin', 'user'] as const;

export type SeedUserRole = (typeof seedUserRoles)[number];

function parseSeedUserRole(value: string | undefined): SeedUserRole {
  if (value === 'admin' || value === 'user') {
    return value;
  }

  if (!value) {
    return 'admin';
  }

  throw new Error(
    `Invalid SEED_USER_ROLE "${value}". Expected "admin" or "user".`,
  );
}

function parseForcePathStyle(value: string | undefined): boolean | undefined {
  if (!value) {
    return undefined;
  }

  if (value === 'true' || value === '1') {
    return true;
  }

  if (value === 'false' || value === '0') {
    return false;
  }

  throw new Error(
    `Invalid S3_FORCE_PATH_STYLE "${value}". Expected "true" or "false".`,
  );
}

export const config = {
  database: {
    url: process.env.DATABASE_URL ?? '',
  },
  seedUser: {
    email: process.env.SEED_USER_EMAIL ?? '',
    password: process.env.SEED_USER_PASSWORD ?? '',
    name: process.env.SEED_USER_NAME ?? 'Admin',
    role: parseSeedUserRole(process.env.SEED_USER_ROLE),
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT ?? '',
    region: process.env.S3_REGION ?? '',
    bucket: process.env.S3_BUCKET ?? '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
    forcePathStyle: parseForcePathStyle(process.env.S3_FORCE_PATH_STYLE),
  },
};
