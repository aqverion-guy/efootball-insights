import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { goals, matches, players, seasons, tournaments } from './schema.ts';
import type {
  GoalDTO,
  HeadToHeadDTO,
  LeagueSummaryDTO,
  MatchDTO,
  MatchStatus,
  PlayerStandingDTO,
  SeasonDTO,
  TournamentDTO,
} from '../types/league.ts';

const AVATAR_PATHS = {
  striker: '/src/assets/images/avatar_pro_striker_1798529954110.jpg',
  playmaker: '/src/assets/images/avatar_pro_playmaker_1798529954017.jpg',
  captain: '/src/assets/images/avatar_pro_captain_1798529952984.jpg',
  tactician: '/src/assets/images/avatar_pro_tactician_1798529954028.jpg',
};

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }
  seedPromise = (async () => {
    try {
      const existingSeasons = await db.select({ id: seasons.id }).from(seasons).limit(1);
      if (existingSeasons.length > 0) {
        return;
      }

      const [season] = await db
        .insert(seasons)
        .values({
          name: 'Season 4 — Apex Premier',
          isActive: true,
          startDate: '2026-10-01',
          endDate: '2027-01-31',
        })
        .returning();

      if (!season) return;

      const insertedPlayers = await db
        .insert(players)
        .values([
          {
            playerCode: 'EF-1001',
            username: 'KairoVex',
            fullName: 'Daniel Mercer',
            teamTag: 'VNM',
            avatarUrl: AVATAR_PATHS.striker,
            preferredClub: 'FC Barcelona',
            country: 'Spain',
          },
          {
            playerCode: 'EF-1002',
            username: 'NovaLin',
            fullName: 'Linnea Sato',
            teamTag: 'VLC',
            avatarUrl: AVATAR_PATHS.playmaker,
            preferredClub: 'Manchester City',
            country: 'Japan',
          },
          {
            playerCode: 'EF-1003',
            username: 'KenjiArc',
            fullName: 'Kenji Takahashi',
            teamTag: 'KRY',
            avatarUrl: AVATAR_PATHS.captain,
            preferredClub: 'Bayern Munich',
            country: 'Japan',
          },
          {
            playerCode: 'EF-1004',
            username: 'Cipher23',
            fullName: 'Marcus Sterling',
            teamTag: 'NVA',
            avatarUrl: AVATAR_PATHS.tactician,
            preferredClub: 'Arsenal FC',
            country: 'England',
          },
          {
            playerCode: 'EF-1005',
            username: 'RafaPulse',
            fullName: 'Rafael Costa',
            teamTag: 'PLS',
            avatarUrl: null,
            preferredClub: 'Real Madrid',
            country: 'Portugal',
          },
          {
            playerCode: 'EF-1006',
            username: 'ZaneOrbit',
            fullName: 'Zane Al-Mansoor',
            teamTag: 'ORB',
            avatarUrl: null,
            preferredClub: 'Inter Milan',
            country: 'UAE',
          },
          {
            playerCode: 'EF-1007',
            username: 'VexTomas',
            fullName: 'Tomas Novak',
            teamTag: 'APX',
            avatarUrl: null,
            preferredClub: 'AC Milan',
            country: 'Czechia',
          },
          {
            playerCode: 'EF-1008',
            username: 'KodaNine',
            fullName: 'Lucas Meyer',
            teamTag: 'KDA',
            avatarUrl: null,
            preferredClub: 'Liverpool FC',
            country: 'Germany',
          },
        ])
        .returning();

      const p = new Map(insertedPlayers.map((pl) => [pl.username, pl]));
      const pid = (name: string) => p.get(name)!.id;

      const insertedTournaments = await db
        .insert(tournaments)
        .values([
          {
            seasonId: season.id,
            name: 'Apex Premier League',
            format: 'League',
            status: 'active',
            prizePool: '$12,500 Championship Pool',
            startDate: '2026-10-01',
            endDate: '2027-01-31',
          },
          {
            seasonId: season.id,
            name: 'Mid-Season Knockout Cup',
            format: 'Knockout',
            status: 'upcoming',
            prizePool: '$5,000 + Golden Trophy',
            startDate: '2027-01-10',
            endDate: '2027-01-24',
          },
          {
            seasonId: season.id,
            name: 'Season 3 Super Cup',
            format: 'Super Cup',
            status: 'completed',
            prizePool: '$3,000 Super Shield',
            startDate: '2026-09-12',
            endDate: '2026-09-20',
            winnerPlayerId: pid('KairoVex'),
          },
        ])
        .returning();

      const mainLeagueId = insertedTournaments[0]!.id;

      const sampleMatches: Array<{
        p1: string;
        p2: string;
        s1: number;
        s2: number;
        date: string;
        status: MatchStatus;
        ocr?: string;
        notes?: string;
        goals: Array<{
          side: 'p1' | 'p2';
          scorer: string;
          assist?: string;
          min: number;
        }>;
      }> = [
        {
          p1: 'KairoVex',
          p2: 'NovaLin',
          s1: 3,
          s2: 1,
          date: '2026-12-26',
          status: 'approved',
          ocr: 'high',
          notes: 'Matchday 6 headline clash',
          goals: [
            { side: 'p1', scorer: 'L. Yamal', assist: 'Pedri', min: 14 },
            { side: 'p2', scorer: 'E. Haaland', assist: 'K. De Bruyne', min: 32 },
            { side: 'p1', scorer: 'R. Lewandowski', assist: 'Raphinha', min: 61 },
            { side: 'p1', scorer: 'Raphinha', assist: 'L. Yamal', min: 84 },
          ],
        },
        {
          p1: 'KenjiArc',
          p2: 'Cipher23',
          s1: 2,
          s2: 2,
          date: '2026-12-25',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p1', scorer: 'H. Kane', assist: 'J. Musiala', min: 19 },
            { side: 'p2', scorer: 'B. Saka', assist: 'M. Ødegaard', min: 41 },
            { side: 'p1', scorer: 'J. Musiala', assist: 'M. Olise', min: 68 },
            { side: 'p2', scorer: 'K. Havertz', assist: 'B. Saka', min: 89 },
          ],
        },
        {
          p1: 'RafaPulse',
          p2: 'ZaneOrbit',
          s1: 4,
          s2: 1,
          date: '2026-12-24',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p1', scorer: 'Vini Jr.', assist: 'J. Bellingham', min: 9 },
            { side: 'p1', scorer: 'K. Mbappé', assist: 'Vini Jr.', min: 27 },
            { side: 'p2', scorer: 'L. Martínez', assist: 'N. Barella', min: 52 },
            { side: 'p1', scorer: 'K. Mbappé', assist: 'F. Valverde', min: 71 },
            { side: 'p1', scorer: 'J. Bellingham', assist: 'Rodrygo', min: 88 },
          ],
        },
        {
          p1: 'KairoVex',
          p2: 'Cipher23',
          s1: 2,
          s2: 0,
          date: '2026-12-21',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p1', scorer: 'R. Lewandowski', assist: 'Gavi', min: 35 },
            { side: 'p1', scorer: 'L. Yamal', assist: 'Pedri', min: 74 },
          ],
        },
        {
          p1: 'NovaLin',
          p2: 'KenjiArc',
          s1: 3,
          s2: 2,
          date: '2026-12-19',
          status: 'approved',
          ocr: 'medium',
          goals: [
            { side: 'p1', scorer: 'E. Haaland', assist: 'P. Foden', min: 11 },
            { side: 'p2', scorer: 'H. Kane', assist: 'L. Sané', min: 23 },
            { side: 'p1', scorer: 'P. Foden', assist: 'K. De Bruyne', min: 47 },
            { side: 'p2', scorer: 'M. Olise', assist: 'J. Musiala', min: 66 },
            { side: 'p1', scorer: 'E. Haaland', assist: 'Rodri', min: 82 },
          ],
        },
        {
          p1: 'VexTomas',
          p2: 'KodaNine',
          s1: 1,
          s2: 3,
          date: '2026-12-17',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p2', scorer: 'M. Salah', assist: 'D. Szoboszlai', min: 16 },
            { side: 'p1', scorer: 'R. Leão', assist: 'C. Pulisic', min: 40 },
            { side: 'p2', scorer: 'L. Díaz', assist: 'M. Salah', min: 59 },
            { side: 'p2', scorer: 'M. Salah', assist: 'T. Alexander-Arnold', min: 77 },
          ],
        },
        {
          p1: 'KairoVex',
          p2: 'RafaPulse',
          s1: 3,
          s2: 2,
          date: '2026-12-14',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p2', scorer: 'K. Mbappé', assist: 'J. Bellingham', min: 12 },
            { side: 'p1', scorer: 'Raphinha', assist: 'L. Yamal', min: 28 },
            { side: 'p1', scorer: 'R. Lewandowski', assist: 'Pedri', min: 54 },
            { side: 'p2', scorer: 'Vini Jr.', assist: 'L. Modrić', min: 70 },
            { side: 'p1', scorer: 'L. Yamal', assist: 'F. de Jong', min: 90 },
          ],
        },
        {
          p1: 'NovaLin',
          p2: 'RafaPulse',
          s1: 2,
          s2: 1,
          date: '2026-12-10',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p1', scorer: 'E. Haaland', assist: 'Bernardo Silva', min: 21 },
            { side: 'p2', scorer: 'K. Mbappé', assist: 'Vini Jr.', min: 45 },
            { side: 'p1', scorer: 'K. De Bruyne', assist: 'P. Foden', min: 79 },
          ],
        },
        {
          p1: 'KenjiArc',
          p2: 'KodaNine',
          s1: 4,
          s2: 2,
          date: '2026-12-07',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p1', scorer: 'H. Kane', assist: 'J. Kimmich', min: 8 },
            { side: 'p2', scorer: 'M. Salah', assist: 'A. Mac Allister', min: 25 },
            { side: 'p1', scorer: 'J. Musiala', assist: 'H. Kane', min: 38 },
            { side: 'p1', scorer: 'H. Kane', assist: 'M. Olise', min: 55 },
            { side: 'p2', scorer: 'D. Núñez', assist: 'M. Salah', min: 64 },
            { side: 'p1', scorer: 'L. Sané', assist: 'J. Musiala', min: 87 },
          ],
        },
        {
          p1: 'Cipher23',
          p2: 'ZaneOrbit',
          s1: 3,
          s2: 0,
          date: '2026-12-05',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p1', scorer: 'B. Saka', assist: 'D. Rice', min: 15 },
            { side: 'p1', scorer: 'G. Martinelli', assist: 'M. Ødegaard', min: 51 },
            { side: 'p1', scorer: 'M. Ødegaard', assist: 'B. Saka', min: 78 },
          ],
        },
        {
          p1: 'ZaneOrbit',
          p2: 'VexTomas',
          s1: 2,
          s2: 1,
          date: '2026-12-02',
          status: 'approved',
          ocr: 'medium',
          goals: [
            { side: 'p1', scorer: 'L. Martínez', assist: 'M. Thuram', min: 29 },
            { side: 'p2', scorer: 'R. Leão', assist: 'T. Hernández', min: 60 },
            { side: 'p1', scorer: 'M. Thuram', assist: 'H. Çalhanoğlu', min: 83 },
          ],
        },
        {
          p1: 'KairoVex',
          p2: 'KenjiArc',
          s1: 1,
          s2: 1,
          date: '2026-11-29',
          status: 'approved',
          ocr: 'high',
          goals: [
            { side: 'p1', scorer: 'R. Lewandowski', assist: 'L. Yamal', min: 34 },
            { side: 'p2', scorer: 'H. Kane', assist: 'J. Musiala', min: 72 },
          ],
        },
        // Pending match awaiting admin approval
        {
          p1: 'NovaLin',
          p2: 'Cipher23',
          s1: 2,
          s2: 1,
          date: '2026-12-28',
          status: 'pending',
          ocr: 'high',
          notes: 'Submitted with scoreboard screenshot — pending review',
          goals: [
            { side: 'p1', scorer: 'E. Haaland', assist: 'P. Foden', min: 22 },
            { side: 'p2', scorer: 'B. Saka', assist: 'D. Rice', min: 58 },
            { side: 'p1', scorer: 'P. Foden', assist: 'K. De Bruyne', min: 86 },
          ],
        },
        {
          p1: 'RafaPulse',
          p2: 'KodaNine',
          s1: 3,
          s2: 3,
          date: '2026-12-27',
          status: 'pending',
          ocr: 'medium',
          notes: 'Awaiting scorer verification',
          goals: [
            { side: 'p1', scorer: 'K. Mbappé', assist: 'Vini Jr.', min: 14 },
            { side: 'p2', scorer: 'M. Salah', assist: 'L. Díaz', min: 26 },
            { side: 'p1', scorer: 'J. Bellingham', assist: 'F. Valverde', min: 44 },
            { side: 'p2', scorer: 'M. Salah', assist: 'D. Szoboszlai', min: 65 },
            { side: 'p1', scorer: 'Vini Jr.', assist: 'K. Mbappé', min: 79 },
            { side: 'p2', scorer: 'C. Gakpo', assist: 'M. Salah', min: 90 },
          ],
        },
      ];

      for (const m of sampleMatches) {
        const p1Id = pid(m.p1);
        const p2Id = pid(m.p2);
        const [insertedMatch] = await db
          .insert(matches)
          .values({
            seasonId: season.id,
            tournamentId: mainLeagueId,
            player1Id: p1Id,
            player2Id: p2Id,
            player1Score: m.s1,
            player2Score: m.s2,
            matchDate: m.date,
            status: m.status,
            ocrConfidence: m.ocr ?? null,
            notes: m.notes ?? null,
            reviewedAt: m.status === 'approved' ? new Date() : null,
          })
          .returning();

        if (insertedMatch && m.goals.length > 0) {
          await db.insert(goals).values(
            m.goals.map((g) => ({
              matchId: insertedMatch.id,
              playerId: g.side === 'p1' ? p1Id : p2Id,
              scorerName: g.scorer,
              assistPlayerId: g.assist ? (g.side === 'p1' ? p1Id : p2Id) : null,
              assistName: g.assist ?? null,
              minute: g.min,
            })),
          );
        }
      }
    } catch (error) {
      seedPromise = null;
      console.error('Seed check error:', error);
    }
  })();

  return seedPromise;
}

export async function getSeasons(): Promise<{
  activeSeason: SeasonDTO | null;
  seasons: SeasonDTO[];
}> {
  try {
    await ensureSeedData();
    const rows = await db.select().from(seasons).orderBy(desc(seasons.id));
    const list: SeasonDTO[] = rows.map((s) => ({
      id: s.id,
      name: s.name,
      isActive: s.isActive,
      startDate: s.startDate,
      endDate: s.endDate,
    }));
    const activeSeason = list.find((s) => s.isActive) ?? list[0] ?? null;
    return { activeSeason, seasons: list };
  } catch (error) {
    console.error('Failed to fetch seasons:', error);
    throw new Error('Failed to load seasons.', { cause: error });
  }
}

export async function computeStandings(seasonId?: number): Promise<PlayerStandingDTO[]> {
  try {
    await ensureSeedData();
    const allPlayers = await db.select().from(players).orderBy(players.id);

    const approvedMatches = seasonId
      ? await db
          .select()
          .from(matches)
          .where(and(eq(matches.status, 'approved'), eq(matches.seasonId, seasonId)))
          .orderBy(desc(matches.matchDate), desc(matches.id))
      : await db
          .select()
          .from(matches)
          .where(eq(matches.status, 'approved'))
          .orderBy(desc(matches.matchDate), desc(matches.id));

    const approvedMatchIds = approvedMatches.map((m) => m.id);
    const goalRows = approvedMatchIds.length
      ? await db.select().from(goals).where(inArray(goals.matchId, approvedMatchIds))
      : [];

    const stats = new Map<
      number,
      {
        played: number;
        wins: number;
        draws: number;
        losses: number;
        goalsFor: number;
        goalsAgainst: number;
        assists: number;
        form: Array<'W' | 'D' | 'L'>;
      }
    >();

    for (const p of allPlayers) {
      stats.set(p.id, {
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        assists: 0,
        form: [],
      });
    }

    for (const m of approvedMatches) {
      const s1 = stats.get(m.player1Id);
      const s2 = stats.get(m.player2Id);
      if (!s1 || !s2) continue;

      s1.played += 1;
      s2.played += 1;
      s1.goalsFor += m.player1Score;
      s1.goalsAgainst += m.player2Score;
      s2.goalsFor += m.player2Score;
      s2.goalsAgainst += m.player1Score;

      if (m.player1Score > m.player2Score) {
        s1.wins += 1;
        s2.losses += 1;
        if (s1.form.length < 5) s1.form.push('W');
        if (s2.form.length < 5) s2.form.push('L');
      } else if (m.player1Score < m.player2Score) {
        s2.wins += 1;
        s1.losses += 1;
        if (s1.form.length < 5) s1.form.push('L');
        if (s2.form.length < 5) s2.form.push('W');
      } else {
        s1.draws += 1;
        s2.draws += 1;
        if (s1.form.length < 5) s1.form.push('D');
        if (s2.form.length < 5) s2.form.push('D');
      }
    }

    for (const g of goalRows) {
      if (g.assistPlayerId) {
        const s = stats.get(g.assistPlayerId);
        if (s) s.assists += 1;
      } else if (g.assistName) {
        const s = stats.get(g.playerId);
        if (s) s.assists += 1;
      }
    }

    const unsorted: PlayerStandingDTO[] = allPlayers.map((p) => {
      const st = stats.get(p.id)!;
      const gd = st.goalsFor - st.goalsAgainst;
      const pts = st.wins * 3 + st.draws;
      return {
        id: p.id,
        playerCode: p.playerCode,
        username: p.username,
        fullName: p.fullName,
        teamTag: p.teamTag,
        avatarUrl: p.avatarUrl,
        preferredClub: p.preferredClub,
        country: p.country,
        rank: 0,
        played: st.played,
        wins: st.wins,
        draws: st.draws,
        losses: st.losses,
        goalsFor: st.goalsFor,
        goalsAgainst: st.goalsAgainst,
        goalDifference: gd,
        points: pts,
        winPercentage: st.played > 0 ? Math.round((st.wins / st.played) * 100) : 0,
        assists: st.assists,
        goalsPerMatch:
          st.played > 0 ? Number((st.goalsFor / st.played).toFixed(2)) : 0,
        form: st.form.reverse(),
      };
    });

    unsorted.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference)
        return b.goalDifference - a.goalDifference;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      return a.username.localeCompare(b.username);
    });

    return unsorted.map((item, idx) => ({ ...item, rank: idx + 1 }));
  } catch (error) {
    console.error('Failed to compute standings:', error);
    throw new Error('Failed to calculate league standings.', { cause: error });
  }
}

export async function listMatches(filters?: {
  seasonId?: number;
  status?: MatchStatus;
  playerId?: number;
  includeScreenshots?: boolean;
}): Promise<MatchDTO[]> {
  try {
    await ensureSeedData();
    const allPlayers = await db.select().from(players);
    const playerMap = new Map(allPlayers.map((p) => [p.id, p]));

    const allTournaments = await db.select().from(tournaments);
    const tourMap = new Map(allTournaments.map((t) => [t.id, t]));

    const conditions = [];
    if (filters?.seasonId) {
      conditions.push(eq(matches.seasonId, filters.seasonId));
    }
    if (filters?.status) {
      conditions.push(eq(matches.status, filters.status));
    }

    const rawMatches = conditions.length
      ? await db
          .select()
          .from(matches)
          .where(and(...conditions))
          .orderBy(desc(matches.matchDate), desc(matches.id))
      : await db
          .select()
          .from(matches)
          .orderBy(desc(matches.matchDate), desc(matches.id));

    const filteredMatches = filters?.playerId
      ? rawMatches.filter(
          (m) => m.player1Id === filters.playerId || m.player2Id === filters.playerId,
        )
      : rawMatches;

    if (filteredMatches.length === 0) return [];

    const matchIds = filteredMatches.map((m) => m.id);
    const goalRows = await db
      .select()
      .from(goals)
      .where(inArray(goals.matchId, matchIds))
      .orderBy(goals.minute, goals.id);

    const goalsByMatch = new Map<number, GoalDTO[]>();
    for (const g of goalRows) {
      const scorerPlayer = playerMap.get(g.playerId);
      const assistPlayer = g.assistPlayerId ? playerMap.get(g.assistPlayerId) : null;
      const dto: GoalDTO = {
        id: g.id,
        matchId: g.matchId,
        playerId: g.playerId,
        playerUsername: scorerPlayer?.username ?? 'Unknown',
        scorerName: g.scorerName,
        assistPlayerId: g.assistPlayerId,
        assistPlayerUsername: assistPlayer?.username ?? null,
        assistName: g.assistName,
        minute: g.minute,
      };
      const arr = goalsByMatch.get(g.matchId) ?? [];
      arr.push(dto);
      goalsByMatch.set(g.matchId, arr);
    }

    return filteredMatches.map((m) => {
      const p1 = playerMap.get(m.player1Id);
      const p2 = playerMap.get(m.player2Id);
      const tour = m.tournamentId ? tourMap.get(m.tournamentId) : null;
      return {
        id: m.id,
        seasonId: m.seasonId,
        tournamentId: m.tournamentId,
        tournamentName: tour?.name ?? null,
        player1Id: m.player1Id,
        player1Username: p1?.username ?? 'Unknown',
        player1Tag: p1?.teamTag ?? 'P1',
        player1Avatar: p1?.avatarUrl ?? null,
        player2Id: m.player2Id,
        player2Username: p2?.username ?? 'Unknown',
        player2Tag: p2?.teamTag ?? 'P2',
        player2Avatar: p2?.avatarUrl ?? null,
        player1Score: m.player1Score,
        player2Score: m.player2Score,
        matchDate: m.matchDate,
        status: m.status as MatchStatus,
        screenshotData: filters?.includeScreenshots === false ? null : m.screenshotData,
        notes: m.notes,
        ocrConfidence: m.ocrConfidence,
        createdAt: m.createdAt.toISOString(),
        goals: goalsByMatch.get(m.id) ?? [],
      };
    });
  } catch (error) {
    console.error('Failed to list matches:', error);
    throw new Error('Failed to load match records.', { cause: error });
  }
}

export async function listTournaments(seasonId?: number): Promise<TournamentDTO[]> {
  try {
    await ensureSeedData();
    const allPlayers = await db.select().from(players);
    const playerMap = new Map(allPlayers.map((p) => [p.id, p]));

    const rows = seasonId
      ? await db
          .select()
          .from(tournaments)
          .where(eq(tournaments.seasonId, seasonId))
          .orderBy(desc(tournaments.id))
      : await db.select().from(tournaments).orderBy(desc(tournaments.id));

    const matchCounts = await db
      .select({
        tournamentId: matches.tournamentId,
        count: sql<number>`count(*)::int`,
      })
      .from(matches)
      .groupBy(matches.tournamentId);
    const countMap = new Map(
      matchCounts
        .filter((r) => r.tournamentId !== null)
        .map((r) => [r.tournamentId as number, r.count]),
    );

    return rows.map((t) => ({
      id: t.id,
      seasonId: t.seasonId,
      name: t.name,
      format: t.format,
      status: t.status as 'upcoming' | 'active' | 'completed',
      prizePool: t.prizePool,
      startDate: t.startDate,
      endDate: t.endDate,
      winnerPlayerId: t.winnerPlayerId,
      winnerUsername: t.winnerPlayerId
        ? playerMap.get(t.winnerPlayerId)?.username ?? null
        : null,
      matchCount: countMap.get(t.id) ?? 0,
    }));
  } catch (error) {
    console.error('Failed to list tournaments:', error);
    throw new Error('Failed to load tournaments.', { cause: error });
  }
}

export async function getLeagueSummary(requestedSeasonId?: number): Promise<LeagueSummaryDTO> {
  try {
    const { activeSeason, seasons: allSeasons } = await getSeasons();
    const targetSeasonId = requestedSeasonId ?? activeSeason?.id;

    const [standings, allMatches, tourList] = await Promise.all([
      computeStandings(targetSeasonId),
      listMatches({ seasonId: targetSeasonId, includeScreenshots: false }),
      listTournaments(targetSeasonId),
    ]);

    const approved = allMatches.filter((m) => m.status === 'approved');
    const pending = allMatches.filter((m) => m.status === 'pending');

    const totalGoals = approved.reduce(
      (sum, m) => sum + m.player1Score + m.player2Score,
      0,
    );
    const leagueWins = approved.filter((m) => m.player1Score !== m.player2Score).length;

    const scorers = [...standings].sort((a, b) => {
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      if (b.assists !== a.assists) return b.assists - a.assists;
      return b.goalsPerMatch - a.goalsPerMatch;
    });

    // Aggregate goals by date (last 8 matchdates)
    const dateMap = new Map<string, { goals: number; matches: number }>();
    for (const m of [...approved].reverse()) {
      const prev = dateMap.get(m.matchDate) ?? { goals: 0, matches: 0 };
      dateMap.set(m.matchDate, {
        goals: prev.goals + m.player1Score + m.player2Score,
        matches: prev.matches + 1,
      });
    }
    const goalsByMatchday = Array.from(dateMap.entries())
      .slice(-8)
      .map(([date, val]) => ({
        label: date.slice(5), // MM-DD
        goals: val.goals,
        matches: val.matches,
      }));

    return {
      activeSeason:
        allSeasons.find((s) => s.id === targetSeasonId) ?? activeSeason,
      seasons: allSeasons,
      totals: {
        players: standings.length,
        matchesApproved: approved.length,
        matchesPending: pending.length,
        goalsScored: totalGoals,
        leagueWins,
        avgGoalsPerMatch:
          approved.length > 0
            ? Number((totalGoals / approved.length).toFixed(2))
            : 0,
      },
      standings,
      scorers,
      recentMatches: approved.slice(0, 6),
      tournaments: tourList,
      goalsByMatchday,
    };
  } catch (error) {
    console.error('Failed to build league summary:', error);
    throw new Error('Failed to load dashboard summary.', { cause: error });
  }
}

export async function getHeadToHead(
  playerAId: number,
  playerBId: number,
  seasonId?: number,
): Promise<HeadToHeadDTO> {
  try {
    const standings = await computeStandings(seasonId);
    const playerA = standings.find((p) => p.id === playerAId);
    const playerB = standings.find((p) => p.id === playerBId);
    if (!playerA || !playerB) {
      throw new Error('Selected players were not found.');
    }

    const allApproved = await listMatches({
      seasonId,
      status: 'approved',
      includeScreenshots: false,
    });

    const between = allApproved.filter(
      (m) =>
        (m.player1Id === playerAId && m.player2Id === playerBId) ||
        (m.player1Id === playerBId && m.player2Id === playerAId),
    );

    let playerAWins = 0;
    let playerBWins = 0;
    let draws = 0;
    let playerAGoals = 0;
    let playerBGoals = 0;

    for (const m of between) {
      const aScore = m.player1Id === playerAId ? m.player1Score : m.player2Score;
      const bScore = m.player1Id === playerBId ? m.player1Score : m.player2Score;
      playerAGoals += aScore;
      playerBGoals += bScore;
      if (aScore > bScore) playerAWins += 1;
      else if (bScore > aScore) playerBWins += 1;
      else draws += 1;
    }

    const totalGoals = playerAGoals + playerBGoals;

    return {
      playerA,
      playerB,
      totalMatches: between.length,
      playerAWins,
      playerBWins,
      draws,
      playerAGoals,
      playerBGoals,
      totalGoals,
      avgGoals:
        between.length > 0 ? Number((totalGoals / between.length).toFixed(2)) : 0,
      matches: between,
    };
  } catch (error) {
    console.error('Failed to compute head-to-head:', error);
    throw error instanceof Error
      ? error
      : new Error('Failed to load head-to-head stats.', { cause: error });
  }
}

export async function generateNextPlayerCode(): Promise<string> {
  const existing = await db.select({ code: players.playerCode }).from(players);
  let maxNum = 1000;
  for (const row of existing) {
    const match = /EF-(\d+)/.exec(row.code);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `EF-${maxNum + 1}`;
}
