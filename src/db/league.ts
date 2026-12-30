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

      await db.insert(seasons).values({
        name: 'Season 1',
        isActive: true,
        startDate: new Date().toISOString().slice(0, 10),
        endDate: null,
      });
    } catch (error) {
      seedPromise = null;
      console.error('Season initialization error:', error);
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
