import { defineConfig } from 'drizzle-kit';
import { config } from './lib/config';

export default defineConfig({
  out: './drizzle',
  schema: './lib/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: config.database.url,
  },
});
