import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('player'), // 'admin' | 'player'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const seasons = pgTable('seasons', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const players = pgTable('players', {
  id: serial('id').primaryKey(),
  playerCode: text('player_code').notNull().unique(),
  username: text('username').notNull().unique(),
  fullName: text('full_name').notNull(),
  teamTag: text('team_tag').notNull().default('APX'),
  avatarUrl: text('avatar_url'),
  preferredClub: text('preferred_club').notNull().default('FC Barcelona'),
  country: text('country').notNull().default('Global'),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tournaments = pgTable('tournaments', {
  id: serial('id').primaryKey(),
  seasonId: integer('season_id')
    .references(() => seasons.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  format: text('format').notNull().default('League'), // 'League' | 'Knockout' | 'Champions Cup' | 'Super Cup'
  status: text('status').notNull().default('active'), // 'upcoming' | 'active' | 'completed'
  prizePool: text('prize_pool').notNull().default('League Trophy'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  winnerPlayerId: integer('winner_player_id').references(() => players.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const matches = pgTable('matches', {
  id: serial('id').primaryKey(),
  seasonId: integer('season_id')
    .references(() => seasons.id, { onDelete: 'cascade' })
    .notNull(),
  tournamentId: integer('tournament_id').references(() => tournaments.id, {
    onDelete: 'set null',
  }),
  player1Id: integer('player1_id')
    .references(() => players.id, { onDelete: 'cascade' })
    .notNull(),
  player2Id: integer('player2_id')
    .references(() => players.id, { onDelete: 'cascade' })
    .notNull(),
  player1Score: integer('player1_score').notNull(),
  player2Score: integer('player2_score').notNull(),
  matchDate: text('match_date').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  screenshotData: text('screenshot_data'),
  notes: text('notes'),
  ocrConfidence: text('ocr_confidence'),
  submittedByUserId: integer('submitted_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const goals = pgTable('goals', {
  id: serial('id').primaryKey(),
  matchId: integer('match_id')
    .references(() => matches.id, { onDelete: 'cascade' })
    .notNull(),
  playerId: integer('player_id')
    .references(() => players.id, { onDelete: 'cascade' })
    .notNull(),
  scorerName: text('scorer_name').notNull(),
  assistPlayerId: integer('assist_player_id').references(() => players.id, {
    onDelete: 'set null',
  }),
  assistName: text('assist_name'),
  minute: integer('minute').notNull().default(45),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  players: many(players),
}));

export const seasonsRelations = relations(seasons, ({ many }) => ({
  tournaments: many(tournaments),
  matches: many(matches),
}));

export const playersRelations = relations(players, ({ one, many }) => ({
  account: one(users, {
    fields: [players.userId],
    references: [users.id],
  }),
  homeMatches: many(matches, { relationName: 'player1' }),
  awayMatches: many(matches, { relationName: 'player2' }),
  goals: many(goals, { relationName: 'scorer' }),
}));

export const tournamentsRelations = relations(tournaments, ({ one, many }) => ({
  season: one(seasons, {
    fields: [tournaments.seasonId],
    references: [seasons.id],
  }),
  winner: one(players, {
    fields: [tournaments.winnerPlayerId],
    references: [players.id],
  }),
  matches: many(matches),
}));

export const matchesRelations = relations(matches, ({ one, many }) => ({
  season: one(seasons, {
    fields: [matches.seasonId],
    references: [seasons.id],
  }),
  tournament: one(tournaments, {
    fields: [matches.tournamentId],
    references: [tournaments.id],
  }),
  player1: one(players, {
    fields: [matches.player1Id],
    references: [players.id],
    relationName: 'player1',
  }),
  player2: one(players, {
    fields: [matches.player2Id],
    references: [players.id],
    relationName: 'player2',
  }),
  goals: many(goals),
}));

export const goalsRelations = relations(goals, ({ one }) => ({
  match: one(matches, {
    fields: [goals.matchId],
    references: [matches.id],
  }),
  player: one(players, {
    fields: [goals.playerId],
    references: [players.id],
    relationName: 'scorer',
  }),
  assistPlayer: one(players, {
    fields: [goals.assistPlayerId],
    references: [players.id],
  }),
}));
