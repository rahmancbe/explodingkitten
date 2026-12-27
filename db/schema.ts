import { sqliteTable, text, integer, primaryKey, index } from 'drizzle-orm/sqlite-core';
export const rooms = sqliteTable('rooms', {
 code: text('code').primaryKey(), state: text('state').notNull(),
 version: integer('version').notNull().default(0), expires: integer('expires').notNull()
});
export const limits = sqliteTable('request_limits', {
 key: text('key').primaryKey(), count: integer('count').notNull(), expires: integer('expires').notNull()
});

export const playerAccounts = sqliteTable('player_accounts', {
 avatarId: integer('avatar_id'), comicAvatar: integer('comic_avatar'),
 photo: text('photo'), photoKey: text('photo_key'),
 id: text('id').primaryKey(), username: text('username').notNull().unique(), name: text('name').notNull(),
 pinHash: text('pin_hash').notNull(), salt: text('salt').notNull(), signupKey: text('signup_key').notNull().unique(), created: integer('created').notNull()
});
export const playerSessions = sqliteTable('player_sessions', {
 tokenHash: text('token_hash').primaryKey(), accountId: text('account_id').notNull().references(()=>playerAccounts.id), expires: integer('expires').notNull()
}, (table)=>[index('player_sessions_expiry').on(table.expires)]);
export const gameResults = sqliteTable('game_results', {
 roomCode: text('room_code').notNull(), round: integer('round').notNull(), accountId: text('account_id').notNull().references(()=>playerAccounts.id),
 mode: text('mode').notNull(), recipe: text('recipe'), won: integer('won').notNull(), points: integer('points').notNull(), place: integer('place'), playerCount: integer('player_count').notNull(), finished: integer('finished').notNull()
}, (table)=>[primaryKey({columns:[table.roomCode,table.round,table.accountId]}),index('game_results_account').on(table.accountId,table.mode)]);

export const adminAudit = sqliteTable('admin_audit', {
 id: text('id').primaryKey(), actor: text('actor').notNull(),
 action: text('action').notNull(), detail: text('detail').notNull(),
 created: integer('created').notNull()
});
