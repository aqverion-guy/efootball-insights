import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import { goals, matches, players, seasons, tournaments } from './src/db/schema.ts';
import {
  computeStandings,
  ensureSeedData,
  generateNextPlayerCode,
  getHeadToHead,
  getLeagueSummary,
  getSeasons,
  listMatches,
  listTournaments,
} from './src/db/league.ts';
import {
  createEmailUser,
  getUserByEmailWithSecret,
  listUsers,
  updateUserRole,
} from './src/db/users.ts';
import { hashPassword, signSessionToken, verifyPassword } from './src/lib/sessionAuth.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { extractMatchFromScreenshot } from './src/lib/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '12mb' }));

const playerSchema = z.object({
  username: z.string().trim().min(2).max(32),
  fullName: z.string().trim().min(2).max(60),
  teamTag: z.string().trim().min(2).max(5).default('APX'),
  preferredClub: z.string().trim().min(2).max(50).default('FC Barcelona'),
  country: z.string().trim().min(2).max(40).default('Global'),
  avatarUrl: z.string().trim().nullable().optional(),
});

const goalInputSchema = z.object({
  side: z.enum(['player1', 'player2']),
  scorerName: z.string().trim().min(1).max(60),
  assistName: z.string().trim().max(60).optional().nullable(),
  minute: z.number().int().min(1).max(130).default(45),
});

const createMatchSchema = z
  .object({
    seasonId: z.number().int().positive().optional(),
    tournamentId: z.number().int().positive().nullable().optional(),
    player1Id: z.number().int().positive(),
    player2Id: z.number().int().positive(),
    player1Score: z.number().int().min(0).max(99),
    player2Score: z.number().int().min(0).max(99),
    matchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    screenshotData: z.string().max(10_000_000).nullable().optional(),
    notes: z.string().max(500).nullable().optional(),
    ocrConfidence: z.enum(['high', 'medium', 'low']).nullable().optional(),
    autoApprove: z.boolean().optional(),
    goals: z.array(goalInputSchema).max(40).default([]),
  })
  .refine((d) => d.player1Id !== d.player2Id, {
    message: 'Player 1 and Player 2 must be different players.',
  });

const updateMatchSchema = z
  .object({
    player1Id: z.number().int().positive().optional(),
    player2Id: z.number().int().positive().optional(),
    player1Score: z.number().int().min(0).max(99),
    player2Score: z.number().int().min(0).max(99),
    matchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(['pending', 'approved', 'rejected']).optional(),
    notes: z.string().max(500).nullable().optional(),
    goals: z.array(goalInputSchema).max(40).optional(),
  });

const tournamentSchema = z.object({
  seasonId: z.number().int().positive().optional(),
  name: z.string().trim().min(2).max(80),
  format: z.enum(['League', 'Knockout', 'Champions Cup', 'Super Cup']).default('League'),
  status: z.enum(['upcoming', 'active', 'completed']).default('upcoming'),
  prizePool: z.string().trim().min(1).max(80).default('League Trophy'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  winnerPlayerId: z.number().int().positive().nullable().optional(),
});

const seasonSchema = z.object({
  name: z.string().trim().min(2).max(80),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  setActive: z.boolean().default(true),
});

function parseId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

const registerSchema = z.object({
  displayName: z.string().trim().min(2).max(50),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

// Email/password authentication
app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid signup details.' });
      return;
    }
    const existing = await getUserByEmailWithSecret(parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const user = await createEmailUser(
      parsed.data.email,
      parsed.data.displayName,
      hashPassword(parsed.data.password),
    );
    const token = signSessionToken(user);
    res.status(201).json({ user, token });
  } catch (error) {
    console.error('POST /api/auth/register error:', error);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email and password.' });
      return;
    }
    const record = await getUserByEmailWithSecret(parsed.data.email);
    if (!record || !record.passwordHash || !verifyPassword(parsed.data.password, record.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const safeUser = {
      id: record.id,
      uid: record.uid,
      email: record.email,
      displayName: record.displayName,
      role: record.role === 'admin' ? ('admin' as const) : ('player' as const),
      createdAt: record.createdAt,
    };
    const token = signSessionToken(safeUser);
    res.json({ user: safeUser, token });
  } catch (error) {
    console.error('POST /api/auth/login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

// Current user profile
app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

// League dashboard summary
app.get('/api/league/summary', optionalAuth, async (req: Request, res: Response) => {
  try {
    const seasonIdRaw = req.query.seasonId;
    const seasonId =
      typeof seasonIdRaw === 'string' && seasonIdRaw ? parseId(seasonIdRaw) ?? undefined : undefined;
    const summary = await getLeagueSummary(seasonId);
    res.json(summary);
  } catch (error) {
    console.error('GET /api/league/summary error:', error);
    res.status(500).json({ error: 'Unable to load league summary.' });
  }
});

// Players CRUD
app.get('/api/players', optionalAuth, async (req: Request, res: Response) => {
  try {
    const seasonIdRaw = req.query.seasonId;
    const seasonId =
      typeof seasonIdRaw === 'string' && seasonIdRaw ? parseId(seasonIdRaw) ?? undefined : undefined;
    const standings = await computeStandings(seasonId);
    res.json({ players: standings });
  } catch (error) {
    console.error('GET /api/players error:', error);
    res.status(500).json({ error: 'Unable to load players.' });
  }
});

app.post('/api/players', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = playerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid player data.' });
      return;
    }
    const playerCode = await generateNextPlayerCode();
    const [created] = await db
      .insert(players)
      .values({
        playerCode,
        username: parsed.data.username,
        fullName: parsed.data.fullName,
        teamTag: parsed.data.teamTag.toUpperCase(),
        preferredClub: parsed.data.preferredClub,
        country: parsed.data.country,
        avatarUrl: parsed.data.avatarUrl || null,
      })
      .returning();
    res.status(201).json({ player: created });
  } catch (error: unknown) {
    console.error('POST /api/players error:', error);
    const pgErr = error as { code?: string; cause?: { code?: string } };
    const code = pgErr.code ?? pgErr.cause?.code;
    if (code === '23505') {
      res.status(409).json({ error: 'A player with that username already exists.' });
      return;
    }
    res.status(500).json({ error: 'Unable to create player.' });
  }
});

app.put('/api/players/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid player ID.' });
      return;
    }
    const parsed = playerSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid player data.' });
      return;
    }
    const updateValues: Partial<typeof players.$inferInsert> = {};
    if (parsed.data.username !== undefined) updateValues.username = parsed.data.username;
    if (parsed.data.fullName !== undefined) updateValues.fullName = parsed.data.fullName;
    if (parsed.data.teamTag !== undefined) updateValues.teamTag = parsed.data.teamTag.toUpperCase();
    if (parsed.data.preferredClub !== undefined)
      updateValues.preferredClub = parsed.data.preferredClub;
    if (parsed.data.country !== undefined) updateValues.country = parsed.data.country;
    if (parsed.data.avatarUrl !== undefined) updateValues.avatarUrl = parsed.data.avatarUrl || null;

    const [updated] = await db
      .update(players)
      .set(updateValues)
      .where(eq(players.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    res.json({ player: updated });
  } catch (error: unknown) {
    console.error('PUT /api/players/:id error:', error);
    const pgErr = error as { code?: string; cause?: { code?: string } };
    const code = pgErr.code ?? pgErr.cause?.code;
    if (code === '23505') {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    res.status(500).json({ error: 'Unable to update player.' });
  }
});

app.delete('/api/players/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid player ID.' });
      return;
    }
    const [deleted] = await db.delete(players).where(eq(players.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    console.error('DELETE /api/players/:id error:', error);
    res.status(500).json({ error: 'Unable to delete player.' });
  }
});

// Matches list & screenshot fetch
app.get('/api/matches', optionalAuth, async (req: Request, res: Response) => {
  try {
    const seasonId =
      typeof req.query.seasonId === 'string' && req.query.seasonId
        ? parseId(req.query.seasonId) ?? undefined
        : undefined;
    const playerId =
      typeof req.query.playerId === 'string' && req.query.playerId
        ? parseId(req.query.playerId) ?? undefined
        : undefined;
    const statusRaw = req.query.status;
    const status =
      statusRaw === 'pending' || statusRaw === 'approved' || statusRaw === 'rejected'
        ? statusRaw
        : undefined;
    const includeScreenshots = req.query.screenshots === 'true';

    const list = await listMatches({ seasonId, playerId, status, includeScreenshots });
    res.json({ matches: list });
  } catch (error) {
    console.error('GET /api/matches error:', error);
    res.status(500).json({ error: 'Unable to load matches.' });
  }
});

app.get('/api/matches/:id/screenshot', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }
    const [row] = await db
      .select({ screenshotData: matches.screenshotData })
      .from(matches)
      .where(eq(matches.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    res.json({ screenshotData: row.screenshotData });
  } catch (error) {
    console.error('GET /api/matches/:id/screenshot error:', error);
    res.status(500).json({ error: 'Unable to load screenshot.' });
  }
});

// OCR extraction via Gemini multimodal API
app.post('/api/matches/ocr', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      imageDataUrl: z.string().min(40).max(10_000_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please upload a valid match screenshot image.' });
      return;
    }

    await ensureSeedData();
    const roster = await db.select({ username: players.username }).from(players);
    const extracted = await extractMatchFromScreenshot(
      parsed.data.imageDataUrl,
      roster.map((r) => r.username),
    );
    res.json({ extracted });
  } catch (error: unknown) {
    console.error('POST /api/matches/ocr error:', error);
    const msg =
      error instanceof Error
        ? error.message
        : 'Unable to analyze screenshot right now.';
    res.status(500).json({ error: msg });
  }
});

// Submit match
app.post('/api/matches', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid match submission.' });
      return;
    }

    const { activeSeason } = await getSeasons();
    const targetSeasonId = parsed.data.seasonId ?? activeSeason?.id;
    if (!targetSeasonId) {
      res.status(400).json({ error: 'No active league season found.' });
      return;
    }

    const isAdmin = req.dbUser?.role === 'admin';
    const initialStatus = isAdmin && parsed.data.autoApprove ? 'approved' : 'pending';

    let tournamentId = parsed.data.tournamentId ?? null;
    if (!tournamentId) {
      const seasonTours = await db
        .select()
        .from(tournaments)
        .where(eq(tournaments.seasonId, targetSeasonId));
      const activeTour = seasonTours.find((t) => t.status === 'active') ?? seasonTours[0];
      tournamentId = activeTour?.id ?? null;
    }

    const [created] = await db
      .insert(matches)
      .values({
        seasonId: targetSeasonId,
        tournamentId,
        player1Id: parsed.data.player1Id,
        player2Id: parsed.data.player2Id,
        player1Score: parsed.data.player1Score,
        player2Score: parsed.data.player2Score,
        matchDate: parsed.data.matchDate,
        status: initialStatus,
        screenshotData: parsed.data.screenshotData || null,
        notes: parsed.data.notes || null,
        ocrConfidence: parsed.data.ocrConfidence || null,
        submittedByUserId: req.dbUser?.id ?? null,
        reviewedByUserId: initialStatus === 'approved' ? req.dbUser?.id ?? null : null,
        reviewedAt: initialStatus === 'approved' ? new Date() : null,
      })
      .returning();

    if (created && parsed.data.goals.length > 0) {
      await db.insert(goals).values(
        parsed.data.goals.map((g) => {
          const ownerId =
            g.side === 'player1' ? parsed.data.player1Id : parsed.data.player2Id;
          return {
            matchId: created.id,
            playerId: ownerId,
            scorerName: g.scorerName,
            assistPlayerId: g.assistName ? ownerId : null,
            assistName: g.assistName || null,
            minute: g.minute ?? 45,
          };
        }),
      );
    }

    res.status(201).json({ match: created, status: initialStatus });
  } catch (error) {
    console.error('POST /api/matches error:', error);
    res.status(500).json({ error: 'Unable to submit match record.' });
  }
});

// Admin approve / reject
app.patch('/api/matches/:id/status', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }
    const parsed = z
      .object({ status: z.enum(['approved', 'rejected', 'pending']) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid match status.' });
      return;
    }
    const [updated] = await db
      .update(matches)
      .set({
        status: parsed.data.status,
        reviewedByUserId: req.dbUser?.id ?? null,
        reviewedAt: new Date(),
      })
      .where(eq(matches.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    res.json({ match: updated });
  } catch (error) {
    console.error('PATCH /api/matches/:id/status error:', error);
    res.status(500).json({ error: 'Unable to update match status.' });
  }
});

// Admin edit match scores/goals
app.put('/api/matches/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }
    const parsed = updateMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid match update.' });
      return;
    }

    const [existing] = await db.select().from(matches).where(eq(matches.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const p1Id = parsed.data.player1Id ?? existing.player1Id;
    const p2Id = parsed.data.player2Id ?? existing.player2Id;

    const [updated] = await db
      .update(matches)
      .set({
        player1Id: p1Id,
        player2Id: p2Id,
        player1Score: parsed.data.player1Score,
        player2Score: parsed.data.player2Score,
        matchDate: parsed.data.matchDate,
        status: parsed.data.status ?? existing.status,
        notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
        reviewedByUserId: req.dbUser?.id ?? existing.reviewedByUserId,
        reviewedAt: new Date(),
      })
      .where(eq(matches.id, id))
      .returning();

    if (parsed.data.goals !== undefined) {
      await db.delete(goals).where(eq(goals.matchId, id));
      if (parsed.data.goals.length > 0) {
        await db.insert(goals).values(
          parsed.data.goals.map((g) => {
            const ownerId = g.side === 'player1' ? p1Id : p2Id;
            return {
              matchId: id,
              playerId: ownerId,
              scorerName: g.scorerName,
              assistPlayerId: g.assistName ? ownerId : null,
              assistName: g.assistName || null,
              minute: g.minute ?? 45,
            };
          }),
        );
      }
    }

    res.json({ match: updated });
  } catch (error) {
    console.error('PUT /api/matches/:id error:', error);
    res.status(500).json({ error: 'Unable to update match.' });
  }
});

app.delete('/api/matches/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }
    const [deleted] = await db.delete(matches).where(eq(matches.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    console.error('DELETE /api/matches/:id error:', error);
    res.status(500).json({ error: 'Unable to delete match.' });
  }
});

// Head-to-head analytics
app.get('/api/head-to-head', optionalAuth, async (req: Request, res: Response) => {
  try {
    const playerA = parseId(String(req.query.playerA ?? ''));
    const playerB = parseId(String(req.query.playerB ?? ''));
    if (!playerA || !playerB || playerA === playerB) {
      res.status(400).json({ error: 'Please select two different players to compare.' });
      return;
    }
    const seasonId =
      typeof req.query.seasonId === 'string' && req.query.seasonId
        ? parseId(req.query.seasonId) ?? undefined
        : undefined;
    const h2h = await getHeadToHead(playerA, playerB, seasonId);
    res.json(h2h);
  } catch (error: unknown) {
    console.error('GET /api/head-to-head error:', error);
    const msg =
      error instanceof Error ? error.message : 'Unable to load head-to-head comparison.';
    res.status(500).json({ error: msg });
  }
});

// Tournaments CRUD
app.get('/api/tournaments', optionalAuth, async (req: Request, res: Response) => {
  try {
    const seasonId =
      typeof req.query.seasonId === 'string' && req.query.seasonId
        ? parseId(req.query.seasonId) ?? undefined
        : undefined;
    const list = await listTournaments(seasonId);
    res.json({ tournaments: list });
  } catch (error) {
    console.error('GET /api/tournaments error:', error);
    res.status(500).json({ error: 'Unable to load tournaments.' });
  }
});

app.post('/api/tournaments', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = tournamentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid tournament data.' });
      return;
    }
    const { activeSeason } = await getSeasons();
    const targetSeasonId = parsed.data.seasonId ?? activeSeason?.id;
    if (!targetSeasonId) {
      res.status(400).json({ error: 'No active season available.' });
      return;
    }
    const [created] = await db
      .insert(tournaments)
      .values({
        seasonId: targetSeasonId,
        name: parsed.data.name,
        format: parsed.data.format,
        status: parsed.data.status,
        prizePool: parsed.data.prizePool,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate || null,
        winnerPlayerId: parsed.data.winnerPlayerId || null,
      })
      .returning();
    res.status(201).json({ tournament: created });
  } catch (error) {
    console.error('POST /api/tournaments error:', error);
    res.status(500).json({ error: 'Unable to create tournament.' });
  }
});

app.put('/api/tournaments/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid tournament ID.' });
      return;
    }
    const parsed = tournamentSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid tournament update.' });
      return;
    }
    const updateValues: Partial<typeof tournaments.$inferInsert> = {};
    if (parsed.data.name !== undefined) updateValues.name = parsed.data.name;
    if (parsed.data.format !== undefined) updateValues.format = parsed.data.format;
    if (parsed.data.status !== undefined) updateValues.status = parsed.data.status;
    if (parsed.data.prizePool !== undefined) updateValues.prizePool = parsed.data.prizePool;
    if (parsed.data.startDate !== undefined) updateValues.startDate = parsed.data.startDate;
    if (parsed.data.endDate !== undefined) updateValues.endDate = parsed.data.endDate || null;
    if (parsed.data.winnerPlayerId !== undefined)
      updateValues.winnerPlayerId = parsed.data.winnerPlayerId || null;

    const [updated] = await db
      .update(tournaments)
      .set(updateValues)
      .where(eq(tournaments.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    res.json({ tournament: updated });
  } catch (error) {
    console.error('PUT /api/tournaments/:id error:', error);
    res.status(500).json({ error: 'Unable to update tournament.' });
  }
});

app.delete('/api/tournaments/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid tournament ID.' });
      return;
    }
    const [deleted] = await db
      .delete(tournaments)
      .where(eq(tournaments.id, id))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    console.error('DELETE /api/tournaments/:id error:', error);
    res.status(500).json({ error: 'Unable to delete tournament.' });
  }
});

// Seasons management
app.post('/api/seasons', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = seasonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid season data.' });
      return;
    }
    if (parsed.data.setActive) {
      await db.update(seasons).set({ isActive: false });
    }
    const [created] = await db
      .insert(seasons)
      .values({
        name: parsed.data.name,
        isActive: parsed.data.setActive,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate || null,
      })
      .returning();

    if (created) {
      await db.insert(tournaments).values({
        seasonId: created.id,
        name: `${created.name} League`,
        format: 'League',
        status: 'active',
        prizePool: 'Championship Trophy',
        startDate: created.startDate,
        endDate: created.endDate,
      });
    }
    res.status(201).json({ season: created });
  } catch (error) {
    console.error('POST /api/seasons error:', error);
    res.status(500).json({ error: 'Unable to create season.' });
  }
});

app.post('/api/seasons/:id/activate', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid season ID.' });
      return;
    }
    await db.update(seasons).set({ isActive: false });
    const [updated] = await db
      .update(seasons)
      .set({ isActive: true })
      .where(eq(seasons.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Season not found.' });
      return;
    }
    res.json({ season: updated });
  } catch (error) {
    console.error('POST /api/seasons/:id/activate error:', error);
    res.status(500).json({ error: 'Unable to activate season.' });
  }
});

// Admin users management
app.get('/api/admin/users', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await listUsers();
    res.json({ users: rows });
  } catch (error) {
    console.error('GET /api/admin/users error:', error);
    res.status(500).json({ error: 'Unable to load users.' });
  }
});

app.patch('/api/admin/users/:id/role', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const parsed = z.object({ role: z.enum(['admin', 'player']) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    const updated = await updateUserRole(id, parsed.data.role);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  } catch (error) {
    console.error('PATCH /api/admin/users/:id/role error:', error);
    res.status(500).json({ error: 'Unable to update user role.' });
  }
});

// Explicit JSON 404 for unmatched API paths (prevents SPA HTML fallback)
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve Vite in dev or static dist in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Morden Football server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
