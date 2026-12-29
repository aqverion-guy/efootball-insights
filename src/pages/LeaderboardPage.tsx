import { motion } from 'framer-motion';
import { Award, Medal, Trophy } from 'lucide-react';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import type { PlayerStandingDTO } from '../types/league.ts';

interface LeaderboardPageProps {
  standings: PlayerStandingDTO[];
  seasonName: string;
}

export function LeaderboardPage({ standings, seasonName }: LeaderboardPageProps) {
  const topThree = standings.slice(0, 3);

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            League Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {seasonName} · Win = 3 pts · Draw = 1 pt · Loss = 0 pts
          </p>
        </div>
      </div>

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {topThree.map((p, idx) => {
            const Icon = idx === 0 ? Trophy : idx === 1 ? Medal : Award;
            const accent =
              idx === 0
                ? 'border-amber-400/40 bg-gradient-to-b from-amber-500/10 to-[#0e1729]/90'
                : idx === 1
                  ? 'border-slate-300/30 bg-gradient-to-b from-slate-300/10 to-[#0e1729]/90'
                  : 'border-amber-700/35 bg-gradient-to-b from-amber-700/10 to-[#0e1729]/90';
            const iconColor =
              idx === 0 ? 'text-amber-300' : idx === 1 ? 'text-slate-200' : 'text-amber-500';
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08 }}
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-4 ${accent}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <PlayerAvatar
                      username={p.username}
                      teamTag={p.teamTag}
                      avatarUrl={p.avatarUrl}
                      size="lg"
                      rank={p.rank}
                    />
                    <div className="min-w-0">
                      <div className="text-xs text-slate-300 font-medium">
                        Position #{p.rank}
                      </div>
                      <div className="font-display text-xl font-bold text-white truncate">
                        {p.username}
                      </div>
                      <div className="text-xs text-slate-400 truncate">{p.preferredClub}</div>
                    </div>
                  </div>
                  <Icon className={`w-6 h-6 shrink-0 ${iconColor}`} />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.08] text-center">
                  <div>
                    <div className="font-display text-2xl font-bold text-[#a3ff12] tabular-nums">
                      {p.points}
                    </div>
                    <div className="text-[11px] text-slate-400">Points</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold text-white tabular-nums">
                      {p.goalDifference > 0 ? `+${p.goalDifference}` : p.goalDifference}
                    </div>
                    <div className="text-[11px] text-slate-400">GD</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                      {p.winPercentage}%
                    </div>
                    <div className="text-[11px] text-slate-400">Win %</div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </section>
      )}

      {/* Full League Table */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-400 border-b border-white/[0.08] bg-white/[0.02]">
                <th className="py-3.5 pl-6 pr-3 text-left font-medium">Pos</th>
                <th className="py-3.5 px-3 text-left font-medium">Player</th>
                <th className="py-3.5 px-3 text-right font-medium">MP</th>
                <th className="py-3.5 px-3 text-right font-medium">W</th>
                <th className="py-3.5 px-3 text-right font-medium">D</th>
                <th className="py-3.5 px-3 text-right font-medium">L</th>
                <th className="py-3.5 px-3 text-right font-medium">GF</th>
                <th className="py-3.5 px-3 text-right font-medium">GA</th>
                <th className="py-3.5 px-3 text-right font-medium">GD</th>
                <th className="py-3.5 px-3 text-right font-medium">Form</th>
                <th className="py-3.5 pl-3 pr-6 text-right font-medium">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {standings.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    No standings yet. Approve matches to compute official rankings.
                  </td>
                </tr>
              ) : (
                standings.map((p) => (
                  <tr
                    key={p.id}
                    className={`transition-colors hover:bg-white/[0.04] ${
                      p.rank === 1
                        ? 'bg-amber-400/[0.04]'
                        : p.rank <= 3
                          ? 'bg-[#a3ff12]/[0.025]'
                          : ''
                    }`}
                  >
                    <td className="py-3.5 pl-6 pr-3 font-mono tabular-nums font-bold">
                      <span
                        className={
                          p.rank === 1
                            ? 'text-amber-300'
                            : p.rank === 2
                              ? 'text-slate-200'
                              : p.rank === 3
                                ? 'text-amber-500'
                                : 'text-slate-400'
                        }
                      >
                        {p.rank}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar
                          username={p.username}
                          teamTag={p.teamTag}
                          avatarUrl={p.avatarUrl}
                          size="sm"
                          rank={p.rank}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white whitespace-nowrap">{p.username}</div>
                          <div className="text-[11px] text-slate-400 whitespace-nowrap">
                            {p.playerCode} · {p.preferredClub}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-300">{p.played}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-400">{p.wins}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-300">{p.draws}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-rose-400">{p.losses}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-white">{p.goalsFor}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-400">{p.goalsAgainst}</td>
                    <td
                      className={`py-3.5 px-3 text-right font-mono tabular-nums font-medium ${
                        p.goalDifference > 0
                          ? 'text-emerald-400'
                          : p.goalDifference < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {p.goalDifference > 0 ? `+${p.goalDifference}` : p.goalDifference}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs whitespace-nowrap">
                      {p.form.length === 0 ? (
                        <span className="text-slate-500">—</span>
                      ) : (
                        p.form.map((f, i) => (
                          <span
                            key={i}
                            className={`ml-1 font-semibold ${
                              f === 'W' ? 'text-emerald-400' : f === 'D' ? 'text-slate-300' : 'text-rose-400'
                            }`}
                          >
                            {f}
                          </span>
                        ))
                      )}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums font-bold text-base text-[#a3ff12]">
                      {p.points}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
