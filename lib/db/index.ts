import { drizzle } from 'drizzle-orm/postgres';
import { config } from '../config';

export const db = drizzle(config.database.url);
