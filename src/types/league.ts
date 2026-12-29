export type PageKey =
  | 'dashboard'
  | 'players'
  | 'leaderboard'
  | 'matches'
  | 'scorers'
  | 'h2h'
  | 'statistics'
  | 'tournaments'
  | 'legends'
  | 'settings';

export type MatchStatus = 'pending' | 'approved' | 'rejected';

export interface AuthProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'admin' | 'player';
}

export interface SeasonDTO {
  id: number;
  name: string;
  isActive: boolean;
  startDate: string;
  endDate: string | null;
}

export interface PlayerStandingDTO {
  id: number;
  playerCode: string;
  username: string;
  fullName: string;
  teamTag: string;
  avatarUrl: string | null;
  preferredClub: string;
  country: string;
  rank: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winPercentage: number;
  assists: number;
  goalsPerMatch: number;
  form: Array<'W' | 'D' | 'L'>;
}

export interface GoalDTO {
  id: number;
  matchId: number;
  playerId: number;
  playerUsername: string;
  scorerName: string;
  assistPlayerId: number | null;
  assistPlayerUsername: string | null;
  assistName: string | null;
  minute: number;
}

export interface MatchDTO {
  id: number;
  seasonId: number;
  tournamentId: number | null;
  tournamentName: string | null;
  player1Id: number;
  player1Username: string;
  player1Tag: string;
  player1Avatar: string | null;
  player2Id: number;
  player2Username: string;
  player2Tag: string;
  player2Avatar: string | null;
  player1Score: number;
  player2Score: number;
  matchDate: string;
  status: MatchStatus;
  screenshotData: string | null;
  notes: string | null;
  ocrConfidence: string | null;
  createdAt: string;
  goals: GoalDTO[];
}

export interface TournamentDTO {
  id: number;
  seasonId: number;
  name: string;
  format: string;
  status: 'upcoming' | 'active' | 'completed';
  prizePool: string;
  startDate: string;
  endDate: string | null;
  winnerPlayerId: number | null;
  winnerUsername: string | null;
  matchCount: number;
}

export interface LeagueSummaryDTO {
  activeSeason: SeasonDTO | null;
  seasons: SeasonDTO[];
  totals: {
    players: number;
    matchesApproved: number;
    matchesPending: number;
    goalsScored: number;
    leagueWins: number;
    avgGoalsPerMatch: number;
  };
  standings: PlayerStandingDTO[];
  scorers: PlayerStandingDTO[];
  recentMatches: MatchDTO[];
  tournaments: TournamentDTO[];
  goalsByMatchday: Array<{ label: string; goals: number; matches: number }>;
}

export interface HeadToHeadDTO {
  playerA: PlayerStandingDTO;
  playerB: PlayerStandingDTO;
  totalMatches: number;
  playerAWins: number;
  playerBWins: number;
  draws: number;
  playerAGoals: number;
  playerBGoals: number;
  totalGoals: number;
  avgGoals: number;
  matches: MatchDTO[];
}

export interface OcrExtractedMatch {
  player1Name: string;
  player2Name: string;
  player1Score: number;
  player2Score: number;
  matchDate: string;
  confidence: 'high' | 'medium' | 'low';
  goals: Array<{
    side: 'player1' | 'player2';
    scorerName: string;
    assistName?: string;
    minute?: number;
  }>;
  rawSummary: string;
}
