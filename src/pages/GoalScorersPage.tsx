import { motion } from 'framer-motion';
import { Target } from 'lucide-react';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import { GoldenBoot3D } from '../components/three/GoldenBoot3D.tsx';
import type { PlayerStandingDTO } from '../types/league.ts';

interface GoalScorersPageProps {
  scorers: PlayerStandingDTO[];
}

export function GoalScorersPage({ scorers }: GoalScorersPageProps) {
  const maxGoals = Math.max(...scorers.map((s) => s.goalsFor), 1);
  const leader = scorers[0];

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Golden Boot & Goal Scorers
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Ranked by total goals scored across approved league matches, with assists and scoring rate
        </p>
      </div>

      {/* Golden boot spotlight with 3D Golden Boot Trophy */}
      {leader && (
        <section className="glass-panel rounded-3xl p-6 sm:p-8 border-[#a3ff12]/25 grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center gap-5">
              <PlayerAvatar
                username={leader.username}
                teamTag={leader.teamTag}
                avatarUrl={leader.avatarUrl}
                size="xl"
                rank={1}
              />
              <div>
                <div className="flex items-center gap-2 text-xs text-[#a3ff12] font-medium">
                  <Target className="w-3.5 h-3.5" />
                  <span>Current Top Scorer</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                  {leader.username}
                </h2>
                <p className="text-sm text-slate-400">
                  {leader.preferredClub} · {leader.played} matches played
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 sm:gap-6 max-w-md text-center">
              <div className="rounded-xl bg-[#05080f]/60 border border-white/[0.06] py-3">
                <div className="font-display text-3xl font-bold text-[#a3ff12] glow-lime tabular-nums">
                  {leader.goalsFor}
                </div>
                <div className="text-xs text-slate-400 mt-1">Goals</div>
              </div>
              <div className="rounded-xl bg-[#05080f]/60 border border-white/[0.06] py-3">
                <div className="font-display text-3xl font-bold text-white tabular-nums">
                  {leader.assists}
                </div>
                <div className="text-xs text-slate-400 mt-1">Assists</div>
              </div>
              <div className="rounded-xl bg-[#05080f]/60 border border-white/[0.06] py-3">
                <div className="font-display text-3xl font-bold text-emerald-400 tabular-nums">
                  {leader.goalsPerMatch.toFixed(2)}
                </div>
                <div className="text-xs text-slate-400 mt-1">Goals / Match</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 h-[240px] sm:h-[260px] flex items-center justify-center">
            <GoldenBoot3D />
          </div>
        </section>
      )}

      {/* Animated Horizontal Bars */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="hidden sm:grid grid-cols-12 text-xs text-slate-400 pb-3 border-b border-white/[0.08] font-medium">
          <div className="col-span-4">Rank & Player</div>
          <div className="col-span-4">Output vs Leader</div>
          <div className="col-span-1 text-right">Goals</div>
          <div className="col-span-1 text-right">Ast</div>
          <div className="col-span-2 text-right">Goals / Match</div>
        </div>

        <div className="space-y-4">
          {scorers.map((p, idx) => {
            const pct = Math.max(4, Math.round((p.goalsFor / maxGoals) * 100));
            return (
              <div
                key={p.id}
                className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 pb-4 border-b border-white/[0.05] last:border-b-0 last:pb-0"
              >
                <div className="sm:col-span-4 flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 font-mono text-sm font-bold tabular-nums shrink-0 ${
                      idx === 0 ? 'text-amber-300' : idx < 3 ? 'text-[#a3ff12]' : 'text-slate-400'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <PlayerAvatar
                    username={p.username}
                    teamTag={p.teamTag}
                    avatarUrl={p.avatarUrl}
                    size="sm"
                    rank={idx + 1}
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{p.username}</div>
                    <div className="text-[11px] text-slate-400 truncate">{p.preferredClub}</div>
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <div className="h-3 w-full rounded-full bg-[#05080f] border border-white/[0.06] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.65, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full rounded-full ${
                        idx === 0
                          ? 'bg-gradient-to-r from-[#10b981] to-[#a3ff12]'
                          : idx < 3
                            ? 'bg-[#10b981]'
                            : 'bg-slate-500'
                      }`}
                    />
                  </div>
                </div>

                <div className="sm:col-span-4 flex items-center justify-between sm:grid sm:grid-cols-4 text-sm tabular-nums font-mono">
                  <div className="sm:text-right">
                    <span className="sm:hidden text-xs text-slate-400 mr-1">G:</span>
                    <span className="font-bold text-[#a3ff12]">{p.goalsFor}</span>
                  </div>
                  <div className="sm:text-right">
                    <span className="sm:hidden text-xs text-slate-400 mr-1">A:</span>
                    <span className="text-slate-200">{p.assists}</span>
                  </div>
                  <div className="sm:col-span-2 sm:text-right">
                    <span className="sm:hidden text-xs text-slate-400 mr-1">G/M:</span>
                    <span className="text-emerald-400">{p.goalsPerMatch.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
