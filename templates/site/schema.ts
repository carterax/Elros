// The waitlist table. Change it here, then run `npm run db:generate`; never edit a migration by hand.
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const waitlist = sqliteTable('waitlist', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  answer: text('answer'),
  source: text('source'),
  createdAt: text('created_at').notNull(),
});
