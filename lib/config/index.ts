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
};
