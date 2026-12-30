export interface FootballPosterItem {
  id: string;
  src: string;
  title: string;
  subtitle: string;
  tag: string;
  alt: string;
  accent: string;
}

const posterUrl = (filename: string) => `${import.meta.env.BASE_URL}assets/aistudio/${filename}`;

export const FOOTBALL_POSTERS: FootballPosterItem[] = [
  {
    id: 'maldini',
    src: posterUrl('1136807130972775908_8dbb5f88.jpeg'),
    title: 'Paolo Maldini #3',
    subtitle: 'AC Milan · Il Capitano',
    tag: '01',
    alt: 'Paolo Maldini number 3 AC Milan editorial tribute poster',
    accent: '#ef4444',
  },
  {
    id: 'legends-anime',
    src: posterUrl('907053181215140294_b17c2d7e.jpeg'),
    title: 'Legends Anime Edition',
    subtitle: 'Icons Across Eras',
    tag: '02',
    alt: 'Anime-style collage of football legends including Pele, Maradona, Ronaldinho, and Messi',
    accent: '#ff2a3a',
  },
  {
    id: 'grand-football-auto',
    src: posterUrl('1113515076656383115_b5e604b2.jpeg'),
    title: 'Grand Football Auto',
    subtitle: 'Modern Superstars Cover',
    tag: '03',
    alt: 'Stylized Grand Football Auto poster featuring Yamal, Neymar, Mbappe, Ronaldo, Messi, and Haaland',
    accent: '#fbbf24',
  },
  {
    id: 'trio',
    src: posterUrl('1102678290077919103_335c1172.jpeg'),
    title: 'Messi · Ronaldo · Neymar',
    subtitle: 'The Golden Generation',
    tag: '04',
    alt: 'Classic trio poster of young Lionel Messi, Cristiano Ronaldo, and Neymar Jr.',
    accent: '#dc2626',
  },
  {
    id: 'cr7-ballondor',
    src: posterUrl('1115907613939679812_8ed20e1c.jpeg'),
    title: 'CR7 — Golden Ball',
    subtitle: 'Old Trafford Legacy',
    tag: '05',
    alt: 'Cristiano Ronaldo Manchester United and Ballon dOr collage poster',
    accent: '#f43f5e',
  },
  {
    id: 'yamal',
    src: posterUrl('yamal_____6bb2a71d.jpeg'),
    title: 'Lamine Yamal #19',
    subtitle: 'Barcelona Manga Edition',
    tag: '06',
    alt: 'Manga illustration poster of Lamine Yamal in FC Barcelona kit',
    accent: '#38bdf8',
  },
  {
    id: 'ramos',
    src: posterUrl('young_ramos____a21bd88b.jpeg'),
    title: 'Sergio Ramos #15',
    subtitle: 'Spain Euro 2008 Manga',
    tag: '07',
    alt: 'Manga illustration poster of young Sergio Ramos wearing Spain number 15',
    accent: '#f97316',
  },
  {
    id: 'barca-argentina',
    src: posterUrl('1097611740460113932_4d892141.jpeg'),
    title: 'Blaugrana & Albiceleste',
    subtitle: 'Comic Collector Collage',
    tag: '08',
    alt: 'Comic book collage celebrating Barcelona and Argentina football icons',
    accent: '#60a5fa',
  },
  {
    id: 'all-time-icons',
    src: posterUrl('___3__f1f581e4.jpeg'),
    title: 'All-Time Icons',
    subtitle: 'World Football Pantheon',
    tag: '09',
    alt: 'Illustrated collage of all-time football greats holding the World Cup',
    accent: '#eab308',
  },
];
