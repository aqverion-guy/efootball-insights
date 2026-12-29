export interface LegendPlayer {
  id: string;
  name: string;
  nickname: string;
  shirtNumber: number;
  position: string;
  roleGroup: 'Forwards' | 'Midfielders' | 'Defenders';
  country: string;
  era: string;
  rating: number;
  careerGoals: number;
  trophies: number;
  signatureMove: string;
  accentGradient: string;
  stats: {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defense: number;
    physical: number;
  };
  bio: string;
}

export const FOOTBALL_LEGENDS: LegendPlayer[] = [
  {
    id: 'pele',
    name: 'Pelé',
    nickname: 'O Rei',
    shirtNumber: 10,
    position: 'CF',
    roleGroup: 'Forwards',
    country: 'Brazil',
    era: '1956–1977',
    rating: 98,
    careerGoals: 757,
    trophies: 29,
    signatureMove: 'Precision Header & Snap Volley',
    accentGradient: 'from-amber-500/25 via-emerald-900/35 to-[#08101c]',
    stats: { pace: 95, shooting: 97, passing: 93, dribbling: 96, defense: 58, physical: 88 },
    bio: 'The only player in history to win three World Cups, redefining attacking football with blistering acceleration and clinical two-footed finishing.',
  },
  {
    id: 'maradona',
    name: 'Diego Maradona',
    nickname: 'El Pibe de Oro',
    shirtNumber: 10,
    position: 'CAM',
    roleGroup: 'Midfielders',
    country: 'Argentina',
    era: '1976–1997',
    rating: 98,
    careerGoals: 346,
    trophies: 12,
    signatureMove: 'Low-Gravity Slalom Dribble',
    accentGradient: 'from-sky-500/25 via-[#0e1e36] to-[#08101c]',
    stats: { pace: 93, shooting: 93, passing: 96, dribbling: 99, defense: 45, physical: 76 },
    bio: 'An unmatched close-control virtuoso whose balance, vision, and dead-ball mastery powered historic triumphs in Naples and Mexico 1986.',
  },
  {
    id: 'zidane',
    name: 'Zinedine Zidane',
    nickname: 'Zizou',
    shirtNumber: 10,
    position: 'CM / CAM',
    roleGroup: 'Midfielders',
    country: 'France',
    era: '1989–2006',
    rating: 96,
    careerGoals: 156,
    trophies: 15,
    signatureMove: 'La Roulette Turn',
    accentGradient: 'from-indigo-500/25 via-[#0e1930] to-[#08101c]',
    stats: { pace: 86, shooting: 91, passing: 97, dribbling: 96, defense: 74, physical: 84 },
    bio: 'Elegance under maximum pressure. Remembered for his iconic Champions League volley, silky first touch, and effortless command of midfield tempo.',
  },
  {
    id: 'ronaldo-r9',
    name: 'Ronaldo Nazário',
    nickname: 'O Fenômeno',
    shirtNumber: 9,
    position: 'ST',
    roleGroup: 'Forwards',
    country: 'Brazil',
    era: '1993–2011',
    rating: 97,
    careerGoals: 414,
    trophies: 18,
    signatureMove: 'High-Speed Stepover Elastico',
    accentGradient: 'from-yellow-400/25 via-emerald-950/50 to-[#08101c]',
    stats: { pace: 98, shooting: 97, passing: 83, dribbling: 96, defense: 42, physical: 86 },
    bio: 'A physical and technical force of nature who combined sprinter speed, explosive power, and goalkeeper-beating composure in every box.',
  },
  {
    id: 'cruyff',
    name: 'Johan Cruyff',
    nickname: 'El Salvador',
    shirtNumber: 14,
    position: 'SS / AMF',
    roleGroup: 'Forwards',
    country: 'Netherlands',
    era: '1964–1984',
    rating: 96,
    careerGoals: 401,
    trophies: 22,
    signatureMove: 'The Cruyff Turn',
    accentGradient: 'from-orange-500/25 via-[#181622] to-[#08101c]',
    stats: { pace: 93, shooting: 92, passing: 95, dribbling: 96, defense: 49, physical: 77 },
    bio: 'Architect of Total Football and winner of three Ballons d’Or, blending relentless positional intelligence with breathtaking improvisational skill.',
  },
  {
    id: 'maldini',
    name: 'Paolo Maldini',
    nickname: 'Il Capitano',
    shirtNumber: 3,
    position: 'LB / CB',
    roleGroup: 'Defenders',
    country: 'Italy',
    era: '1984–2009',
    rating: 96,
    careerGoals: 40,
    trophies: 26,
    signatureMove: 'Clean Sliding Interception',
    accentGradient: 'from-rose-500/25 via-[#131826] to-[#08101c]',
    stats: { pace: 89, shooting: 58, passing: 84, dribbling: 76, defense: 98, physical: 88 },
    bio: 'Five-time European Cup winner and the gold standard of defending—renowned for anticipation, composure, and unmatched club loyalty.',
  },
  {
    id: 'ronaldinho',
    name: 'Ronaldinho',
    nickname: 'O Bruxo',
    shirtNumber: 10,
    position: 'LW / CAM',
    roleGroup: 'Midfielders',
    country: 'Brazil',
    era: '1998–2015',
    rating: 95,
    careerGoals: 280,
    trophies: 14,
    signatureMove: 'No-Look Pass & Elastico',
    accentGradient: 'from-emerald-400/25 via-[#102030] to-[#08101c]',
    stats: { pace: 92, shooting: 91, passing: 93, dribbling: 98, defense: 41, physical: 78 },
    bio: 'Brought pure street-football joy to the world’s grandest stages, enchanting crowds with audacious flicks, free kicks, and effortless flair.',
  },
  {
    id: 'henry',
    name: 'Thierry Henry',
    nickname: 'Va Va Voom',
    shirtNumber: 14,
    position: 'ST / LW',
    roleGroup: 'Forwards',
    country: 'France',
    era: '1994–2014',
    rating: 95,
    careerGoals: 411,
    trophies: 17,
    signatureMove: 'Far-Post Curled Finesse',
    accentGradient: 'from-red-500/20 via-[#101c2d] to-[#08101c]',
    stats: { pace: 96, shooting: 94, passing: 86, dribbling: 92, defense: 47, physical: 82 },
    bio: 'The Invincibles talisman who glided down the left channel and invented the trademark low curled finish into the far corner.',
  },
];
