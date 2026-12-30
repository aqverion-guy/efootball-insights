import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Crown,
  Plus,
  Swords,
  Target,
  Trophy,
  Users,
} from 'lucide-react';

const HeroFootball3D = lazy(() =>
  import('../components/three/HeroFootball3D.tsx').then((m) => ({ default: m.HeroFootball3D })),
);
const StadiumField3D = lazy(() =>
  import('../components/three/StadiumField3D.tsx').then((m) => ({ default: m.StadiumField3D })),
);
import { AnimatedNumber } from '../components/AnimatedNumber.tsx';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import { FOOTBALL_LEGENDS } from '../data/legends.ts';
import { LEAGUE_IMAGES } from '../assets/images/index.ts';
import type { LeagueSummaryDTO, PageKey } from '../types/league.ts';

interface DashboardPageProps {
  summary: LeagueSummaryDTO;
  onNavigate: (page: PageKey) => void;
  onQuickRecordMatch: () => void;
}

const HERO_STADIUM = LEAGUE_IMAGES.heroStadiumBackdrop;

export function DashboardPage({
  summary,
  onNavigate,
  onQuickRecordMatch,
}: DashboardPageProps) {
  const { totals, standings, recentMatches, activeSeason } = summary;
  const topThree = standings.slice(0, 3);
  const standingsPreview = standings.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Hero section with stadium backdrop & 3D rotating football */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 min-h-[380px] lg:min-h-[420px] flex items-stretch">
        <img
          src={HERO_STADIUM}
          alt="Futuristic esports football stadium at night"
          referrerPolicy="no-referrer"
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(5,8,15,0.96) 0%, rgba(5,8,15,0.82) 48%, rgba(5,8,15,0.48) 100%)',
          }}
        />
        <div className="absolute inset-0 pitch-grid opacity-30 pointer-events-none" />

        <div className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-6 p-7 sm:p-10 lg:p-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-5"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 font-medium">
              <span className="text-[#a3ff12]">{activeSeason?.name ?? 'Current Season'}</span>
              <span aria-hidden="true">·</span>
              <span>{totals.matchesApproved} approved matches</span>
              {totals.matchesPending > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">{totals.matchesPending} awaiting review</span>
                </>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.08] max-w-xl [text-wrap:balance]">
              Welcome to Your eFootball League
            </h1>

            <p className="text-slate-300 text-sm sm:text-base max-w-lg leading-relaxed">
              Track verified scores, official standings, goal scorers, head-to-head rivalries, and tournament champions in one live esports hub.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onQuickRecordMatch}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#a3ff12] hover:bg-[#b5ff42] text-[#05080f] text-sm font-semibold transition-colors cursor-pointer glow-emerald whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Record Match
              </button>
              <button
                type="button"
                onClick={() => onNavigate('leaderboard')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0e1729]/90 hover:bg-[#16233d] border border-white/15 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                View Standings
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>

          {/* 3D Rotating Football Viewport */}
          <div className="lg:col-span-5 h-[270px] sm:h-[310px] lg:h-[340px] w-full flex items-center justify-center">
            <Suspense
              fallback={
                <div className="w-44 h-44 rounded-full border border-[#a3ff12]/25 bg-[#a3ff12]/5 animate-pulse" />
              }
            >
              <HeroFootball3D />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Primary KPI row */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {[
          {
            label: 'Registered Players',
            value: totals.players,
            sub: 'Active league roster',
            icon: Users,
            accent: 'text-[#a3ff12]',
          },
          {
            label: 'Matches Played',
            value: totals.matchesApproved,
            sub: `${totals.matchesPending} pending approval`,
            icon: Swords,
            accent: 'text-emerald-400',
          },
          {
            label: 'Goals Scored',
            value: totals.goalsScored,
            sub: `${totals.avgGoalsPerMatch} avg per match`,
            icon: Target,
            accent: 'text-[#a3ff12]',
          },
          {
            label: 'League Wins',
            value: totals.leagueWins,
            sub: `${Math.max(0, totals.matchesApproved - totals.leagueWins)} draws recorded`,
            icon: Trophy,
            accent: 'text-amber-300',
          },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.35 }}
              className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-slate-400">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
              </div>
              <div>
                <div className={`font-display text-3xl sm:text-4xl font-bold ${card.accent} glow-lime`}>
                  <AnimatedNumber value={card.value} />
                </div>
                <p className="mt-1 text-xs text-slate-400 tabular-nums">{card.sub}</p>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Top Ranked Players */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Top-Ranked Players</h2>
            <p className="text-xs text-slate-400 mt-0.5">Leading contenders from official approved matches</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('players')}
            className="text-xs font-medium text-[#a3ff12] hover:underline cursor-pointer whitespace-nowrap"
          >
            All players
          </button>
        </div>

        {topThree.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-400">
            No players registered yet. Add players in Settings to populate the league.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {topThree.map((p, idx) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06, duration: 0.35 }}
                onClick={() => onNavigate('players')}
                className={`glass-panel glass-panel-hover rounded-2xl p-5 cursor-pointer relative overflow-hidden ${
                  idx === 0 ? 'border-[#a3ff12]/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <PlayerAvatar
                      username={p.username}
                      teamTag={p.teamTag}
                      avatarUrl={p.avatarUrl}
                      size="lg"
                      rank={p.rank}
                    />
                    <div className="min-w-0">
                      <div className="text-xs text-slate-400 font-medium">
                        Rank #{p.rank} · {p.teamTag}
                      </div>
                      <h3 className="font-display text-lg font-bold text-white truncate">
                        {p.username}
                      </h3>
                      <div className="text-xs text-slate-400 truncate">{p.preferredClub}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-2xl font-bold text-[#a3ff12] tabular-nums">
                      {p.points}
                    </div>
                    <div className="text-[11px] text-slate-400">pts</div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-white/[0.07] grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="font-mono text-sm font-semibold text-white tabular-nums">
                      {p.wins}-{p.draws}-{p.losses}
                    </div>
                    <div className="text-[11px] text-slate-400">W-D-L</div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-semibold text-white tabular-nums">
                      {p.goalsFor}
                    </div>
                    <div className="text-[11px] text-slate-400">Goals</div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                      {p.winPercentage}%
                    </div>
                    <div className="text-[11px] text-slate-400">Win rate</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Standings & Recent Matches split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Standings table preview */}
        <div className="xl:col-span-7 glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold text-white">Current Standings</h2>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="text-xs font-medium text-[#a3ff12] hover:underline cursor-pointer whitespace-nowrap"
            >
              Full table
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-400 border-b border-white/[0.06]">
                  <th className="py-3 pl-6 pr-2 text-left font-medium">#</th>
                  <th className="py-3 px-2 text-left font-medium">Player</th>
                  <th className="py-3 px-2 text-right font-medium">MP</th>
                  <th className="py-3 px-2 text-right font-medium">W-D-L</th>
                  <th className="py-3 px-2 text-right font-medium">GD</th>
                  <th className="py-3 pl-2 pr-6 text-right font-medium">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {standingsPreview.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 pl-6 pr-2 font-mono tabular-nums text-xs">
                      <span
                        className={
                          p.rank === 1
                            ? 'text-amber-300 font-bold'
                            : p.rank <= 3
                              ? 'text-[#a3ff12] font-semibold'
                              : 'text-slate-400'
                        }
                      >
                        {p.rank}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar
                          username={p.username}
                          teamTag={p.teamTag}
                          avatarUrl={p.avatarUrl}
                          size="sm"
                          rank={p.rank}
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-white truncate">{p.username}</div>
                          <div className="text-[11px] text-slate-400 truncate">{p.playerCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-300">
                      {p.played}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {p.wins}-{p.draws}-{p.losses}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-300">
                      {p.goalDifference > 0 ? `+${p.goalDifference}` : p.goalDifference}
                    </td>
                    <td className="py-3 pl-2 pr-6 text-right font-mono tabular-nums font-bold text-[#a3ff12]">
                      {p.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent match results */}
        <div className="xl:col-span-5 glass-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold text-white">Recent Results</h2>
            <button
              type="button"
              onClick={() => onNavigate('matches')}
              className="text-xs font-medium text-[#a3ff12] hover:underline cursor-pointer whitespace-nowrap"
            >
              Match history
            </button>
          </div>
          {recentMatches.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No approved matches yet. Record a match to see live results.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {recentMatches.map((m) => (
                <div
                  key={m.id}
                  className="px-5 py-3.5 hover:bg-white/[0.03] transition-colors flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`text-sm font-medium truncate ${
                          m.player1Score > m.player2Score ? 'text-white font-semibold' : 'text-slate-300'
                        }`}
                      >
                        {m.player1Username}
                      </span>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-[#05080f] border border-white/10 font-mono text-sm font-bold tabular-nums text-[#a3ff12] shrink-0">
                      {m.player1Score} – {m.player2Score}
                    </div>
                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                      <span
                        className={`text-sm font-medium truncate ${
                          m.player2Score > m.player1Score ? 'text-white font-semibold' : 'text-slate-300'
                        }`}
                      >
                        {m.player2Username}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{m.matchDate}</span>
                    <span>
                      {m.goals.length > 0
                        ? m.goals
                            .slice(0, 2)
                            .map((g) => g.scorerName)
                            .join(', ')
                        : 'Approved'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Interactive 3D Stadium Arena & Football Legends Showcase */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-6 glass-panel rounded-3xl p-6 flex flex-col justify-between gap-4 border-white/10">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">3D Match Arena</h2>
              <p className="text-xs text-slate-400 mt-0.5">Drag to orbit the night stadium and shot arc</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('statistics')}
              className="text-xs font-medium text-[#a3ff12] hover:underline cursor-pointer whitespace-nowrap"
            >
              Analytics
            </button>
          </div>
          <div className="h-[260px] sm:h-[290px] w-full flex items-center justify-center">
            <Suspense
              fallback={
                <div className="w-full h-full rounded-2xl bg-[#0a1220] border border-white/5 animate-pulse" />
              }
            >
              <StadiumField3D />
            </Suspense>
          </div>
        </div>

        <div className="xl:col-span-6 glass-panel rounded-3xl p-6 flex flex-col justify-between gap-5 border-amber-400/20">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-amber-300 font-medium">
                <Crown className="w-3.5 h-3.5" />
                <span>Hall of Fame</span>
              </div>
              <h2 className="font-display text-xl font-bold text-white mt-0.5">
                Football Legends
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('legends')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#a3ff12] hover:underline cursor-pointer whitespace-nowrap"
            >
              Explore 3D Cards
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3.5 flex-1">
            {FOOTBALL_LEGENDS.slice(0, 4).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onNavigate('legends')}
                className={`text-left rounded-2xl p-4 bg-gradient-to-br ${l.accentGradient} border border-white/10 hover:border-amber-400/50 transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[118px]`}
              >
                <div className="flex items-start justify-between">
                  <span className="font-display text-2xl font-bold text-amber-300 tabular-nums leading-none">
                    {l.rating}
                  </span>
                  <span className="text-[11px] font-mono text-white/70">#{l.shirtNumber}</span>
                </div>
                <div className="mt-4">
                  <div className="font-display text-base font-bold text-white truncate">
                    {l.name}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {l.position} · {l.country}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
