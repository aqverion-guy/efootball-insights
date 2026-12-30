import { LEAGUE_IMAGES, resolveLeagueImage } from '../assets/images/index.ts';
import type {
  AuthProfile,
  GoalDTO,
  HeadToHeadDTO,
  LeagueSummaryDTO,
  MatchDTO,
  MatchStatus,
  OcrExtractedMatch,
  PlayerStandingDTO,
  SeasonDTO,
  TournamentDTO,
} from '../types/league.ts';

const STORAGE_KEY = 'apexpitch_standalone_db_v1';

interface StoredPlayer {
  id: number;
  playerCode: string;
  username: string;
  fullName: string;
  teamTag: string;
  avatarUrl: string | null;
  preferredClub: string;
  country: string;
}

interface StoredGoal {
  id: number;
  matchId: number;
  playerId: number;
  scorerName: string;
  assistPlayerId: number | null;
  assistName: string | null;
  minute: number;
}

interface StoredMatch {
  id: number;
  seasonId: number;
  tournamentId: number | null;
  player1Id: number;
  player2Id: number;
  player1Score: number;
  player2Score: number;
  matchDate: string;
  status: MatchStatus;
  screenshotData: string | null;
  notes: string | null;
  ocrConfidence: string | null;
  createdAt: string;
}

interface StoredTournament {
  id: number;
  seasonId: number;
  name: string;
  format: string;
  status: 'upcoming' | 'active' | 'completed';
  prizePool: string;
  startDate: string;
  endDate: string | null;
  winnerPlayerId: number | null;
}

interface StoredUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'admin' | 'player';
  createdAt: string;
}

interface LocalDB {
  nextIds: {
    season: number;
    player: number;
    tournament: number;
    match: number;
    goal: number;
    user: number;
  };
  seasons: SeasonDTO[];
  players: StoredPlayer[];
  tournaments: StoredTournament[];
  matches: StoredMatch[];
  goals: StoredGoal[];
  users: StoredUser[];
}

export const LOCAL_ADMIN_PROFILE: AuthProfile = {
  id: 1,
  uid: 'local-admin',
  email: 'admin@apexpitch.local',
  displayName: 'League Admin',
  role: 'admin',
};

let forcedStandalone = false;

export function isStandaloneMode(): boolean {
  if (forcedStandalone) return true;
  if (import.meta.env.VITE_STANDALONE === 'true') return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith('.github.io')) return true;
  return false;
}

export function enableStandaloneFallback(): void {
  forcedStandalone = true;
}

function createSeedDB(): LocalDB {
  const seasons: SeasonDTO[] = [
    {
      id: 1,
      name: 'Season 4 — Apex Premier',
      isActive: true,
      startDate: '2026-10-01',
      endDate: '2027-01-31',
    },
  ];

  const players: StoredPlayer[] = [
    {
      id: 1,
      playerCode: 'EF-1001',
      username: 'KairoVex',
      fullName: 'Daniel Mercer',
      teamTag: 'VNM',
      avatarUrl: LEAGUE_IMAGES.avatarStriker,
      preferredClub: 'FC Barcelona',
      country: 'Spain',
    },
    {
      id: 2,
      playerCode: 'EF-1002',
      username: 'NovaLin',
      fullName: 'Linnea Sato',
      teamTag: 'VLC',
      avatarUrl: LEAGUE_IMAGES.avatarPlaymaker,
      preferredClub: 'Manchester City',
      country: 'Japan',
    },
    {
      id: 3,
      playerCode: 'EF-1003',
      username: 'KenjiArc',
      fullName: 'Kenji Takahashi',
      teamTag: 'KRY',
      avatarUrl: LEAGUE_IMAGES.avatarCaptain,
      preferredClub: 'Bayern Munich',
      country: 'Japan',
    },
    {
      id: 4,
      playerCode: 'EF-1004',
      username: 'Cipher23',
      fullName: 'Marcus Sterling',
      teamTag: 'NVA',
      avatarUrl: LEAGUE_IMAGES.avatarTactician,
      preferredClub: 'Arsenal FC',
      country: 'England',
    },
    {
      id: 5,
      playerCode: 'EF-1005',
      username: 'RafaPulse',
      fullName: 'Rafael Costa',
      teamTag: 'PLS',
      avatarUrl: null,
      preferredClub: 'Real Madrid',
      country: 'Portugal',
    },
    {
      id: 6,
      playerCode: 'EF-1006',
      username: 'ZaneOrbit',
      fullName: 'Zane Al-Mansoor',
      teamTag: 'ORB',
      avatarUrl: null,
      preferredClub: 'Inter Milan',
      country: 'UAE',
    },
    {
      id: 7,
      playerCode: 'EF-1007',
      username: 'VexTomas',
      fullName: 'Tomas Novak',
      teamTag: 'APX',
      avatarUrl: null,
      preferredClub: 'AC Milan',
      country: 'Czechia',
    },
    {
      id: 8,
      playerCode: 'EF-1008',
      username: 'KodaNine',
      fullName: 'Lucas Meyer',
      teamTag: 'KDA',
      avatarUrl: null,
      preferredClub: 'Liverpool FC',
      country: 'Germany',
    },
  ];

  const tournaments: StoredTournament[] = [
    {
      id: 1,
      seasonId: 1,
      name: 'Apex Premier League',
      format: 'League',
      status: 'active',
      prizePool: '$5,000 + Apex Crown',
      startDate: '2026-10-01',
      endDate: '2027-01-31',
      winnerPlayerId: null,
    },
    {
      id: 2,
      seasonId: 1,
      name: 'Champions Knockout Cup',
      format: 'Knockout',
      status: 'upcoming',
      prizePool: '$2,500 + Cup Trophy',
      startDate: '2027-02-05',
      endDate: '2027-02-28',
      winnerPlayerId: null,
    },
    {
      id: 3,
      seasonId: 1,
      name: 'Pre-Season Super Cup',
      format: 'Super Cup',
      status: 'completed',
      prizePool: '$1,000 Trophy',
      startDate: '2026-09-12',
      endDate: '2026-09-25',
      winnerPlayerId: 1,
    },
  ];

  let goalId = 1;
  const matches: StoredMatch[] = [];
  const goals: StoredGoal[] = [];

  const addMatch = (
    id: number,
    p1: number,
    p2: number,
    s1: number,
    s2: number,
    matchDate: string,
    status: MatchStatus,
    tournamentId: number,
    goalList: Array<{ side: 'p1' | 'p2'; scorer: string; assist: string | null; min: number }>,
    ocrConfidence: string | null = 'high',
    notes: string | null = null,
  ) => {
    matches.push({
      id,
      seasonId: 1,
      tournamentId,
      player1Id: p1,
      player2Id: p2,
      player1Score: s1,
      player2Score: s2,
      matchDate,
      status,
      screenshotData: null,
      notes,
      ocrConfidence,
      createdAt: `${matchDate}T20:00:00.000Z`,
    });
    for (const g of goalList) {
      const pid = g.side === 'p1' ? p1 : p2;
      goals.push({
        id: goalId++,
        matchId: id,
        playerId: pid,
        scorerName: g.scorer,
        assistPlayerId: g.assist ? pid : null,
        assistName: g.assist,
        minute: g.min,
      });
    }
  };

  addMatch(1, 1, 2, 3, 2, '2026-12-26', 'approved', 1, [
    { side: 'p1', scorer: 'R. Lewandowski', assist: 'L. Yamal', min: 14 },
    { side: 'p2', scorer: 'E. Haaland', assist: 'K. De Bruyne', min: 27 },
    { side: 'p1', scorer: 'L. Yamal', assist: 'Pedri', min: 43 },
    { side: 'p2', scorer: 'P. Foden', assist: 'K. De Bruyne', min: 66 },
    { side: 'p1', scorer: 'Raphinha', assist: 'R. Lewandowski', min: 84 },
  ]);
  addMatch(2, 3, 4, 2, 2, '2026-12-24', 'approved', 1, [
    { side: 'p1', scorer: 'H. Kane', assist: 'J. Musiala', min: 18 },
    { side: 'p2', scorer: 'B. Saka', assist: 'M. Ødegaard', min: 39 },
    { side: 'p1', scorer: 'J. Musiala', assist: 'H. Kane', min: 61 },
    { side: 'p2', scorer: 'K. Havertz', assist: 'B. Saka', min: 88 },
  ]);
  addMatch(3, 1, 4, 4, 1, '2026-12-22', 'approved', 1, [
    { side: 'p1', scorer: 'L. Yamal', assist: 'Pedri', min: 11 },
    { side: 'p1', scorer: 'R. Lewandowski', assist: 'Raphinha', min: 33 },
    { side: 'p2', scorer: 'B. Saka', assist: 'D. Rice', min: 49 },
    { side: 'p1', scorer: 'R. Lewandowski', assist: 'L. Yamal', min: 70 },
    { side: 'p1', scorer: 'Pedri', assist: 'F. de Jong', min: 85 },
  ]);
  addMatch(4, 5, 6, 3, 1, '2026-12-20', 'approved', 1, [
    { side: 'p1', scorer: 'K. Mbappé', assist: 'Vini Jr.', min: 19 },
    { side: 'p2', scorer: 'L. Martínez', assist: 'N. Barella', min: 44 },
    { side: 'p1', scorer: 'Vini Jr.', assist: 'J. Bellingham', min: 63 },
    { side: 'p1', scorer: 'K. Mbappé', assist: 'L. Modrić', min: 81 },
  ]);
  addMatch(5, 2, 3, 2, 1, '2026-12-19', 'approved', 1, [
    { side: 'p1', scorer: 'K. De Bruyne', assist: 'P. Foden', min: 22 },
    { side: 'p2', scorer: 'H. Kane', assist: 'L. Sané', min: 52 },
    { side: 'p1', scorer: 'E. Haaland', assist: 'Rodri', min: 82 },
  ]);
  addMatch(6, 7, 8, 1, 3, '2026-12-17', 'approved', 1, [
    { side: 'p2', scorer: 'M. Salah', assist: 'D. Szoboszlai', min: 16 },
    { side: 'p1', scorer: 'R. Leão', assist: 'C. Pulisic', min: 40 },
    { side: 'p2', scorer: 'L. Díaz', assist: 'M. Salah', min: 59 },
    { side: 'p2', scorer: 'M. Salah', assist: 'T. Alexander-Arnold', min: 77 },
  ]);
  addMatch(7, 1, 5, 3, 2, '2026-12-14', 'approved', 1, [
    { side: 'p2', scorer: 'K. Mbappé', assist: 'J. Bellingham', min: 12 },
    { side: 'p1', scorer: 'Raphinha', assist: 'L. Yamal', min: 28 },
    { side: 'p1', scorer: 'R. Lewandowski', assist: 'Pedri', min: 54 },
    { side: 'p2', scorer: 'Vini Jr.', assist: 'L. Modrić', min: 70 },
    { side: 'p1', scorer: 'L. Yamal', assist: 'F. de Jong', min: 90 },
  ]);
  addMatch(8, 2, 5, 2, 1, '2026-12-10', 'approved', 1, [
    { side: 'p1', scorer: 'E. Haaland', assist: 'Bernardo Silva', min: 21 },
    { side: 'p2', scorer: 'K. Mbappé', assist: 'Vini Jr.', min: 45 },
    { side: 'p1', scorer: 'K. De Bruyne', assist: 'P. Foden', min: 79 },
  ]);
  addMatch(9, 3, 8, 4, 2, '2026-12-07', 'approved', 1, [
    { side: 'p1', scorer: 'H. Kane', assist: 'J. Kimmich', min: 8 },
    { side: 'p2', scorer: 'M. Salah', assist: 'A. Mac Allister', min: 25 },
    { side: 'p1', scorer: 'J. Musiala', assist: 'H. Kane', min: 38 },
    { side: 'p1', scorer: 'H. Kane', assist: 'M. Olise', min: 55 },
    { side: 'p2', scorer: 'D. Núñez', assist: 'M. Salah', min: 64 },
    { side: 'p1', scorer: 'L. Sané', assist: 'J. Musiala', min: 87 },
  ]);
  addMatch(10, 4, 6, 3, 0, '2026-12-05', 'approved', 1, [
    { side: 'p1', scorer: 'B. Saka', assist: 'D. Rice', min: 15 },
    { side: 'p1', scorer: 'G. Martinelli', assist: 'M. Ødegaard', min: 51 },
    { side: 'p1', scorer: 'M. Ødegaard', assist: 'B. Saka', min: 78 },
  ]);
  addMatch(11, 6, 7, 2, 1, '2026-12-02', 'approved', 1, [
    { side: 'p1', scorer: 'L. Martínez', assist: 'M. Thuram', min: 29 },
    { side: 'p2', scorer: 'R. Leão', assist: 'T. Hernández', min: 60 },
    { side: 'p1', scorer: 'M. Thuram', assist: 'H. Çalhanoğlu', min: 83 },
  ], 'medium');
  addMatch(12, 1, 3, 1, 1, '2026-11-29', 'approved', 1, [
    { side: 'p1', scorer: 'R. Lewandowski', assist: 'L. Yamal', min: 34 },
    { side: 'p2', scorer: 'H. Kane', assist: 'J. Musiala', min: 72 },
  ]);
  addMatch(13, 2, 4, 2, 0, '2026-12-28', 'pending', 1, [
    { side: 'p1', scorer: 'E. Haaland', assist: 'K. De Bruyne', min: 31 },
    { side: 'p1', scorer: 'P. Foden', assist: 'Rodri', min: 74 },
  ], 'high', 'Awaiting admin review.');
  addMatch(14, 5, 8, 2, 2, '2026-12-27', 'pending', 1, [
    { side: 'p1', scorer: 'K. Mbappé', assist: 'Vini Jr.', min: 19 },
    { side: 'p2', scorer: 'M. Salah', assist: 'L. Díaz', min: 48 },
    { side: 'p1', scorer: 'J. Bellingham', assist: 'K. Mbappé', min: 71 },
    { side: 'p2', scorer: 'C. Gakpo', assist: 'M. Salah', min: 89 },
  ], 'medium', 'Submitted from mobile screenshot.');

  return {
    nextIds: {
      season: 2,
      player: 9,
      tournament: 4,
      match: 15,
      goal: goalId,
      user: 2,
    },
    seasons,
    players,
    tournaments,
    matches,
    goals,
    users: [
      {
        ...LOCAL_ADMIN_PROFILE,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

function loadDB(): LocalDB {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDB;
      if (parsed && Array.isArray(parsed.players) && Array.isArray(parsed.seasons)) {
        return parsed;
      }
    }
  } catch {
    // Corrupted storage falls back to fresh seed
  }
  const seed = createSeedDB();
  saveDB(seed);
  return seed;
}

function saveDB(db: LocalDB): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage quota full — silently keep in memory for this session
  }
}

export function resetLocalLeagueData(): void {
  saveDB(createSeedDB());
}

function getActiveSeason(db: LocalDB): SeasonDTO | null {
  return db.seasons.find((s) => s.isActive) ?? db.seasons[0] ?? null;
}

function buildStandings(db: LocalDB, seasonId?: number): PlayerStandingDTO[] {
  const targetSeason = seasonId ?? getActiveSeason(db)?.id;
  const approved = db.matches
    .filter((m) => m.status === 'approved' && (!targetSeason || m.seasonId === targetSeason))
    .sort((a, b) => a.matchDate.localeCompare(b.matchDate) || a.id - b.id);

  const playerMap = new Map<number, PlayerStandingDTO>();
  for (const p of db.players) {
    playerMap.set(p.id, {
      id: p.id,
      playerCode: p.playerCode,
      username: p.username,
      fullName: p.fullName,
      teamTag: p.teamTag,
      avatarUrl: resolveLeagueImage(p.avatarUrl),
      preferredClub: p.preferredClub,
      country: p.country,
      rank: 0,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      winPercentage: 0,
      assists: 0,
      goalsPerMatch: 0,
      form: [],
    });
  }

  const approvedIds = new Set<number>();
  for (const m of approved) {
    approvedIds.add(m.id);
    const p1 = playerMap.get(m.player1Id);
    const p2 = playerMap.get(m.player2Id);
    if (!p1 || !p2) continue;
    p1.played += 1;
    p2.played += 1;
    p1.goalsFor += m.player1Score;
    p1.goalsAgainst += m.player2Score;
    p2.goalsFor += m.player2Score;
    p2.goalsAgainst += m.player1Score;
    if (m.player1Score > m.player2Score) {
      p1.wins += 1;
      p1.points += 3;
      p1.form.push('W');
      p2.losses += 1;
      p2.form.push('L');
    } else if (m.player2Score > m.player1Score) {
      p2.wins += 1;
      p2.points += 3;
      p2.form.push('W');
      p1.losses += 1;
      p1.form.push('L');
    } else {
      p1.draws += 1;
      p2.draws += 1;
      p1.points += 1;
      p2.points += 1;
      p1.form.push('D');
      p2.form.push('D');
    }
  }

  for (const g of db.goals) {
    if (!approvedIds.has(g.matchId)) continue;
    if (g.assistPlayerId) {
      const ap = playerMap.get(g.assistPlayerId);
      if (ap) ap.assists += 1;
    }
  }

  const list = Array.from(playerMap.values()).map((s) => ({
    ...s,
    goalDifference: s.goalsFor - s.goalsAgainst,
    winPercentage: s.played > 0 ? Number(((s.wins / s.played) * 100).toFixed(1)) : 0,
    goalsPerMatch: s.played > 0 ? Number((s.goalsFor / s.played).toFixed(2)) : 0,
    form: s.form.slice(-5).reverse(),
  }));

  list.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.username.localeCompare(b.username);
  });

  return list.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function buildMatches(
  db: LocalDB,
  filters?: { seasonId?: number; playerId?: number; status?: MatchStatus },
): MatchDTO[] {
  const playerMap = new Map(db.players.map((p) => [p.id, p]));
  const tourMap = new Map(db.tournaments.map((t) => [t.id, t]));
  const goalsByMatch = new Map<number, GoalDTO[]>();

  for (const g of db.goals) {
    const arr = goalsByMatch.get(g.matchId) ?? [];
    arr.push({
      id: g.id,
      matchId: g.matchId,
      playerId: g.playerId,
      playerUsername: playerMap.get(g.playerId)?.username ?? 'Unknown',
      scorerName: g.scorerName,
      assistPlayerId: g.assistPlayerId,
      assistPlayerUsername: g.assistPlayerId
        ? playerMap.get(g.assistPlayerId)?.username ?? null
        : null,
      assistName: g.assistName,
      minute: g.minute,
    });
    goalsByMatch.set(g.matchId, arr);
  }

  return db.matches
    .filter((m) => {
      if (filters?.seasonId && m.seasonId !== filters.seasonId) return false;
      if (filters?.status && m.status !== filters.status) return false;
      if (
        filters?.playerId &&
        m.player1Id !== filters.playerId &&
        m.player2Id !== filters.playerId
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.matchDate.localeCompare(a.matchDate) || b.id - a.id)
    .map((m) => {
      const p1 = playerMap.get(m.player1Id);
      const p2 = playerMap.get(m.player2Id);
      return {
        id: m.id,
        seasonId: m.seasonId,
        tournamentId: m.tournamentId,
        tournamentName: m.tournamentId ? tourMap.get(m.tournamentId)?.name ?? null : null,
        player1Id: m.player1Id,
        player1Username: p1?.username ?? 'Unknown',
        player1Tag: p1?.teamTag ?? 'APX',
        player1Avatar: resolveLeagueImage(p1?.avatarUrl),
        player2Id: m.player2Id,
        player2Username: p2?.username ?? 'Unknown',
        player2Tag: p2?.teamTag ?? 'APX',
        player2Avatar: resolveLeagueImage(p2?.avatarUrl),
        player1Score: m.player1Score,
        player2Score: m.player2Score,
        matchDate: m.matchDate,
        status: m.status,
        screenshotData: m.screenshotData ? 'has-screenshot' : null,
        notes: m.notes,
        ocrConfidence: m.ocrConfidence,
        createdAt: m.createdAt,
        goals: (goalsByMatch.get(m.id) ?? []).sort((a, b) => a.minute - b.minute),
      };
    });
}

function buildTournaments(db: LocalDB, seasonId?: number): TournamentDTO[] {
  const playerMap = new Map(db.players.map((p) => [p.id, p]));
  return db.tournaments
    .filter((t) => !seasonId || t.seasonId === seasonId)
    .map((t) => ({
      id: t.id,
      seasonId: t.seasonId,
      name: t.name,
      format: t.format,
      status: t.status,
      prizePool: t.prizePool,
      startDate: t.startDate,
      endDate: t.endDate,
      winnerPlayerId: t.winnerPlayerId,
      winnerUsername: t.winnerPlayerId
        ? playerMap.get(t.winnerPlayerId)?.username ?? null
        : null,
      matchCount: db.matches.filter((m) => m.tournamentId === t.id && m.status === 'approved')
        .length,
    }));
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parseBody(init?: RequestInit): Record<string, unknown> {
  if (!init?.body || typeof init.body !== 'string') return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function handleStandaloneRequest(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = new URL(input, 'http://local.apexpitch');
  const path = url.pathname;
  const method = (init.method ?? 'GET').toUpperCase();
  const db = loadDB();

  // Auth profile
  if (path === '/api/me' && method === 'GET') {
    return jsonResponse({ user: LOCAL_ADMIN_PROFILE });
  }

  // League summary
  if (path === '/api/league/summary' && method === 'GET') {
    const reqSeason = Number(url.searchParams.get('seasonId')) || undefined;
    const active = getActiveSeason(db);
    const targetSeasonId = reqSeason ?? active?.id;
    const standings = buildStandings(db, targetSeasonId);
    const allMatches = buildMatches(db, { seasonId: targetSeasonId });
    const approved = allMatches.filter((m) => m.status === 'approved');
    const pending = allMatches.filter((m) => m.status === 'pending');
    const totalGoals = approved.reduce((s, m) => s + m.player1Score + m.player2Score, 0);
    const leagueWins = approved.filter((m) => m.player1Score !== m.player2Score).length;
    const scorers = [...standings].sort((a, b) => {
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      if (b.assists !== a.assists) return b.assists - a.assists;
      return b.goalsPerMatch - a.goalsPerMatch;
    });
    const dateMap = new Map<string, { goals: number; matches: number }>();
    for (const m of [...approved].reverse()) {
      const prev = dateMap.get(m.matchDate) ?? { goals: 0, matches: 0 };
      dateMap.set(m.matchDate, {
        goals: prev.goals + m.player1Score + m.player2Score,
        matches: prev.matches + 1,
      });
    }
    const summary: LeagueSummaryDTO = {
      activeSeason: db.seasons.find((s) => s.id === targetSeasonId) ?? active,
      seasons: db.seasons,
      totals: {
        players: standings.length,
        matchesApproved: approved.length,
        matchesPending: pending.length,
        goalsScored: totalGoals,
        leagueWins,
        avgGoalsPerMatch:
          approved.length > 0 ? Number((totalGoals / approved.length).toFixed(2)) : 0,
      },
      standings,
      scorers,
      recentMatches: approved.slice(0, 6),
      tournaments: buildTournaments(db, targetSeasonId),
      goalsByMatchday: Array.from(dateMap.entries())
        .slice(-8)
        .map(([date, val]) => ({ label: date.slice(5), goals: val.goals, matches: val.matches })),
    };
    return jsonResponse(summary);
  }

  // Players
  if (path === '/api/players' && method === 'GET') {
    const sid = Number(url.searchParams.get('seasonId')) || undefined;
    return jsonResponse({ players: buildStandings(db, sid) });
  }
  if (path === '/api/players' && method === 'POST') {
    const body = parseBody(init);
    const username = String(body.username ?? '').trim();
    if (username.length < 2) return jsonResponse({ error: 'Username must be at least 2 characters.' }, 400);
    if (db.players.some((p) => p.username.toLowerCase() === username.toLowerCase())) {
      return jsonResponse({ error: 'A player with that username already exists.' }, 409);
    }
    const nextCodeNum = 1000 + db.nextIds.player;
    const player: StoredPlayer = {
      id: db.nextIds.player++,
      playerCode: `EF-${nextCodeNum}`,
      username,
      fullName: String(body.fullName ?? username).trim(),
      teamTag: String(body.teamTag ?? 'APX').trim().toUpperCase().slice(0, 5),
      preferredClub: String(body.preferredClub ?? 'FC Barcelona').trim(),
      country: String(body.country ?? 'Global').trim(),
      avatarUrl: body.avatarUrl ? String(body.avatarUrl) : null,
    };
    db.players.push(player);
    saveDB(db);
    return jsonResponse({ player }, 201);
  }
  const playerIdMatch = /^\/api\/players\/(\d+)$/.exec(path);
  if (playerIdMatch) {
    const id = Number(playerIdMatch[1]);
    const idx = db.players.findIndex((p) => p.id === id);
    if (idx === -1) return jsonResponse({ error: 'Player not found.' }, 404);
    if (method === 'PUT') {
      const body = parseBody(init);
      const curr = db.players[idx]!;
      db.players[idx] = {
        ...curr,
        username: body.username !== undefined ? String(body.username).trim() : curr.username,
        fullName: body.fullName !== undefined ? String(body.fullName).trim() : curr.fullName,
        teamTag: body.teamTag !== undefined ? String(body.teamTag).trim().toUpperCase() : curr.teamTag,
        preferredClub:
          body.preferredClub !== undefined ? String(body.preferredClub).trim() : curr.preferredClub,
        country: body.country !== undefined ? String(body.country).trim() : curr.country,
        avatarUrl: body.avatarUrl !== undefined ? (body.avatarUrl ? String(body.avatarUrl) : null) : curr.avatarUrl,
      };
      saveDB(db);
      return jsonResponse({ player: db.players[idx] });
    }
    if (method === 'DELETE') {
      db.players.splice(idx, 1);
      const removedMatchIds = new Set(
        db.matches.filter((m) => m.player1Id === id || m.player2Id === id).map((m) => m.id),
      );
      db.matches = db.matches.filter((m) => !removedMatchIds.has(m.id));
      db.goals = db.goals.filter((g) => !removedMatchIds.has(g.matchId));
      saveDB(db);
      return jsonResponse({ deleted: true, id });
    }
  }

  // Matches
  if (path === '/api/matches' && method === 'GET') {
    const seasonId = Number(url.searchParams.get('seasonId')) || undefined;
    const playerId = Number(url.searchParams.get('playerId')) || undefined;
    const statusRaw = url.searchParams.get('status');
    const status =
      statusRaw === 'pending' || statusRaw === 'approved' || statusRaw === 'rejected'
        ? statusRaw
        : undefined;
    return jsonResponse({ matches: buildMatches(db, { seasonId, playerId, status }) });
  }

  const shotMatch = /^\/api\/matches\/(\d+)\/screenshot$/.exec(path);
  if (shotMatch && method === 'GET') {
    const id = Number(shotMatch[1]);
    const found = db.matches.find((m) => m.id === id);
    if (!found) return jsonResponse({ error: 'Match not found.' }, 404);
    return jsonResponse({ screenshotData: found.screenshotData });
  }

  if (path === '/api/matches/ocr' && method === 'POST') {
    const today = new Date().toISOString().slice(0, 10);
    const extracted: OcrExtractedMatch = {
      player1Name: db.players[0]?.username ?? '',
      player2Name: db.players[1]?.username ?? '',
      player1Score: 0,
      player2Score: 0,
      matchDate: today,
      confidence: 'low',
      goals: [],
      rawSummary:
        'Automatic screenshot OCR requires the live server API. Please confirm the score and goal scorers manually below.',
    };
    return jsonResponse({ extracted });
  }

  if (path === '/api/matches' && method === 'POST') {
    const body = parseBody(init);
    const p1Id = Number(body.player1Id);
    const p2Id = Number(body.player2Id);
    if (!p1Id || !p2Id || p1Id === p2Id) {
      return jsonResponse({ error: 'Select two different players.' }, 400);
    }
    const seasonId = Number(body.seasonId) || getActiveSeason(db)?.id || 1;
    const status: MatchStatus = body.autoApprove ? 'approved' : 'pending';
    const match: StoredMatch = {
      id: db.nextIds.match++,
      seasonId,
      tournamentId: body.tournamentId ? Number(body.tournamentId) : null,
      player1Id: p1Id,
      player2Id: p2Id,
      player1Score: Number(body.player1Score) || 0,
      player2Score: Number(body.player2Score) || 0,
      matchDate: String(body.matchDate ?? new Date().toISOString().slice(0, 10)),
      status,
      screenshotData: body.screenshotData ? String(body.screenshotData) : null,
      notes: body.notes ? String(body.notes) : null,
      ocrConfidence: body.ocrConfidence ? String(body.ocrConfidence) : null,
      createdAt: new Date().toISOString(),
    };
    db.matches.push(match);
    const goalList = Array.isArray(body.goals) ? body.goals : [];
    for (const g of goalList as Array<Record<string, unknown>>) {
      const pid = g.side === 'player2' ? p2Id : p1Id;
      const assist = g.assistName ? String(g.assistName).trim() : null;
      db.goals.push({
        id: db.nextIds.goal++,
        matchId: match.id,
        playerId: pid,
        scorerName: String(g.scorerName ?? 'Unknown').trim(),
        assistPlayerId: assist ? pid : null,
        assistName: assist,
        minute: Number(g.minute) || 45,
      });
    }
    saveDB(db);
    return jsonResponse({ match, status }, 201);
  }

  const matchStatusRe = /^\/api\/matches\/(\d+)\/status$/.exec(path);
  if (matchStatusRe && method === 'PATCH') {
    const id = Number(matchStatusRe[1]);
    const found = db.matches.find((m) => m.id === id);
    if (!found) return jsonResponse({ error: 'Match not found.' }, 404);
    const body = parseBody(init);
    if (body.status === 'pending' || body.status === 'approved' || body.status === 'rejected') {
      found.status = body.status;
      saveDB(db);
      return jsonResponse({ match: found });
    }
    return jsonResponse({ error: 'Invalid status.' }, 400);
  }

  const matchIdRe = /^\/api\/matches\/(\d+)$/.exec(path);
  if (matchIdRe) {
    const id = Number(matchIdRe[1]);
    const idx = db.matches.findIndex((m) => m.id === id);
    if (idx === -1) return jsonResponse({ error: 'Match not found.' }, 404);
    if (method === 'PUT') {
      const body = parseBody(init);
      const curr = db.matches[idx]!;
      curr.player1Score = Number(body.player1Score ?? curr.player1Score);
      curr.player2Score = Number(body.player2Score ?? curr.player2Score);
      if (body.matchDate) curr.matchDate = String(body.matchDate);
      if (body.status === 'pending' || body.status === 'approved' || body.status === 'rejected') {
        curr.status = body.status;
      }
      if (body.notes !== undefined) curr.notes = body.notes ? String(body.notes) : null;
      if (Array.isArray(body.goals)) {
        db.goals = db.goals.filter((g) => g.matchId !== id);
        for (const g of body.goals as Array<Record<string, unknown>>) {
          const pid = g.side === 'player2' ? curr.player2Id : curr.player1Id;
          const assist = g.assistName ? String(g.assistName).trim() : null;
          db.goals.push({
            id: db.nextIds.goal++,
            matchId: id,
            playerId: pid,
            scorerName: String(g.scorerName ?? 'Unknown').trim(),
            assistPlayerId: assist ? pid : null,
            assistName: assist,
            minute: Number(g.minute) || 45,
          });
        }
      }
      saveDB(db);
      return jsonResponse({ match: curr });
    }
    if (method === 'DELETE') {
      db.matches.splice(idx, 1);
      db.goals = db.goals.filter((g) => g.matchId !== id);
      saveDB(db);
      return jsonResponse({ deleted: true, id });
    }
  }

  // Head-to-head
  if (path === '/api/head-to-head' && method === 'GET') {
    const aId = Number(url.searchParams.get('playerA'));
    const bId = Number(url.searchParams.get('playerB'));
    const sid = Number(url.searchParams.get('seasonId')) || undefined;
    if (!aId || !bId || aId === bId) {
      return jsonResponse({ error: 'Please select two different players to compare.' }, 400);
    }
    const standings = buildStandings(db, sid);
    const playerA = standings.find((p) => p.id === aId);
    const playerB = standings.find((p) => p.id === bId);
    if (!playerA || !playerB) return jsonResponse({ error: 'Selected players were not found.' }, 404);
    const between = buildMatches(db, { seasonId: sid, status: 'approved' }).filter(
      (m) =>
        (m.player1Id === aId && m.player2Id === bId) ||
        (m.player1Id === bId && m.player2Id === aId),
    );
    let playerAWins = 0;
    let playerBWins = 0;
    let draws = 0;
    let playerAGoals = 0;
    let playerBGoals = 0;
    for (const m of between) {
      const aScore = m.player1Id === aId ? m.player1Score : m.player2Score;
      const bScore = m.player1Id === bId ? m.player1Score : m.player2Score;
      playerAGoals += aScore;
      playerBGoals += bScore;
      if (aScore > bScore) playerAWins += 1;
      else if (bScore > aScore) playerBWins += 1;
      else draws += 1;
    }
    const totalGoals = playerAGoals + playerBGoals;
    const h2h: HeadToHeadDTO = {
      playerA,
      playerB,
      totalMatches: between.length,
      playerAWins,
      playerBWins,
      draws,
      playerAGoals,
      playerBGoals,
      totalGoals,
      avgGoals: between.length > 0 ? Number((totalGoals / between.length).toFixed(2)) : 0,
      matches: between,
    };
    return jsonResponse(h2h);
  }

  // Tournaments
  if (path === '/api/tournaments' && method === 'GET') {
    const sid = Number(url.searchParams.get('seasonId')) || undefined;
    return jsonResponse({ tournaments: buildTournaments(db, sid) });
  }
  if (path === '/api/tournaments' && method === 'POST') {
    const body = parseBody(init);
    const seasonId = Number(body.seasonId) || getActiveSeason(db)?.id || 1;
    const tour: StoredTournament = {
      id: db.nextIds.tournament++,
      seasonId,
      name: String(body.name ?? 'New Tournament').trim(),
      format: String(body.format ?? 'League'),
      status: (body.status === 'active' || body.status === 'completed' ? body.status : 'upcoming'),
      prizePool: String(body.prizePool ?? 'League Trophy').trim(),
      startDate: String(body.startDate ?? new Date().toISOString().slice(0, 10)),
      endDate: body.endDate ? String(body.endDate) : null,
      winnerPlayerId: body.winnerPlayerId ? Number(body.winnerPlayerId) : null,
    };
    db.tournaments.push(tour);
    saveDB(db);
    return jsonResponse({ tournament: tour }, 201);
  }
  const tourRe = /^\/api\/tournaments\/(\d+)$/.exec(path);
  if (tourRe) {
    const id = Number(tourRe[1]);
    const idx = db.tournaments.findIndex((t) => t.id === id);
    if (idx === -1) return jsonResponse({ error: 'Tournament not found.' }, 404);
    if (method === 'PUT') {
      const body = parseBody(init);
      const curr = db.tournaments[idx]!;
      db.tournaments[idx] = {
        ...curr,
        name: body.name !== undefined ? String(body.name).trim() : curr.name,
        format: body.format !== undefined ? String(body.format) : curr.format,
        status:
          body.status === 'upcoming' || body.status === 'active' || body.status === 'completed'
            ? body.status
            : curr.status,
        prizePool: body.prizePool !== undefined ? String(body.prizePool).trim() : curr.prizePool,
        startDate: body.startDate !== undefined ? String(body.startDate) : curr.startDate,
        endDate: body.endDate !== undefined ? (body.endDate ? String(body.endDate) : null) : curr.endDate,
        winnerPlayerId:
          body.winnerPlayerId !== undefined
            ? body.winnerPlayerId
              ? Number(body.winnerPlayerId)
              : null
            : curr.winnerPlayerId,
      };
      saveDB(db);
      return jsonResponse({ tournament: db.tournaments[idx] });
    }
    if (method === 'DELETE') {
      db.tournaments.splice(idx, 1);
      saveDB(db);
      return jsonResponse({ deleted: true, id });
    }
  }

  // Seasons
  if (path === '/api/seasons' && method === 'POST') {
    const body = parseBody(init);
    const setActive = body.setActive !== false;
    if (setActive) {
      db.seasons = db.seasons.map((s) => ({ ...s, isActive: false }));
    }
    const season: SeasonDTO = {
      id: db.nextIds.season++,
      name: String(body.name ?? `Season ${db.nextIds.season - 1}`).trim(),
      isActive: setActive,
      startDate: String(body.startDate ?? new Date().toISOString().slice(0, 10)),
      endDate: body.endDate ? String(body.endDate) : null,
    };
    db.seasons.unshift(season);
    saveDB(db);
    return jsonResponse({ season }, 201);
  }
  const actRe = /^\/api\/seasons\/(\d+)\/activate$/.exec(path);
  if (actRe && method === 'POST') {
    const id = Number(actRe[1]);
    const found = db.seasons.find((s) => s.id === id);
    if (!found) return jsonResponse({ error: 'Season not found.' }, 404);
    db.seasons = db.seasons.map((s) => ({ ...s, isActive: s.id === id }));
    saveDB(db);
    return jsonResponse({ season: { ...found, isActive: true } });
  }

  // Admin users
  if (path === '/api/admin/users' && method === 'GET') {
    return jsonResponse({ users: db.users });
  }
  const roleRe = /^\/api\/admin\/users\/(\d+)\/role$/.exec(path);
  if (roleRe && method === 'PATCH') {
    const id = Number(roleRe[1]);
    const body = parseBody(init);
    const user = db.users.find((u) => u.id === id);
    if (!user) return jsonResponse({ error: 'User not found.' }, 404);
    if (body.role === 'admin' || body.role === 'player') {
      user.role = body.role;
      saveDB(db);
      return jsonResponse({ user });
    }
    return jsonResponse({ error: 'Invalid role.' }, 400);
  }

  return jsonResponse({ error: 'API endpoint not found.' }, 404);
}
