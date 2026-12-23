import 'drizzle-orm/postgres/client/node';
import { drizzle } from 'drizzle-orm/postgres';
import { config } from '../config';
import { authRelations } from './schema';

export const db = drizzle(config.database.url, {
  relations: authRelations,
});
