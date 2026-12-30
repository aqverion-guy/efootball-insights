import avatarCaptain from './avatar_pro_captain_1798529952984.jpg';
import avatarPlaymaker from './avatar_pro_playmaker_1798529954017.jpg';
import avatarStriker from './avatar_pro_striker_1798529954110.jpg';
import avatarTactician from './avatar_pro_tactician_1798529954028.jpg';
import heroStadiumBackdrop from './hero_stadium_backdrop_1798529954950.jpg';
import tournamentArenaBanner from './tournament_arena_banner_1798529954052.jpg';

export const LEAGUE_IMAGES = {
  avatarCaptain,
  avatarPlaymaker,
  avatarStriker,
  avatarTactician,
  heroStadiumBackdrop,
  tournamentArenaBanner,
} as const;

export const LEGACY_IMAGE_MAP: Record<string, string> = {
  '/src/assets/images/avatar_pro_captain_1798529952984.jpg': avatarCaptain,
  '/src/assets/images/avatar_pro_playmaker_1798529954017.jpg': avatarPlaymaker,
  '/src/assets/images/avatar_pro_striker_1798529954110.jpg': avatarStriker,
  '/src/assets/images/avatar_pro_tactician_1798529954028.jpg': avatarTactician,
  '/src/assets/images/hero_stadium_backdrop_1798529954950.jpg': heroStadiumBackdrop,
  '/src/assets/images/tournament_arena_banner_1798529954052.jpg': tournamentArenaBanner,
};

export function resolveLeagueImage(url: string | null | undefined): string | null {
  if (!url) return null;
  return LEGACY_IMAGE_MAP[url] ?? url;
}
