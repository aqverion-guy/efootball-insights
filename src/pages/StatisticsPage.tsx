import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LeagueSummaryDTO } from '../types/league.ts';

interface StatisticsPageProps {
  summary: LeagueSummaryDTO;
}

export function StatisticsPage({ summary }: StatisticsPageProps) {
  const { standings, goalsByMatchday, totals } = summary;

  const attackDefenseData = standings.map((p) => ({
    name: p.username,
    'Goals For': p.goalsFor,
    'Goals Against': p.goalsAgainst,
  }));

  const winRateData = [...standings]
    .sort((a, b) => b.winPercentage - a.winPercentage)
    .map((p) => ({
      name: p.username,
      'Win %': p.winPercentage,
    }));

  const bestDefense = [...standings]
    .filter((p) => p.played > 0)
    .sort((a, b) => a.goalsAgainst / a.played - b.goalsAgainst / b.played)[0];

  const highestScoring = [...standings].sort((a, b) => b.goalsFor - a.goalsFor)[0];

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          League Statistics
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Visual analytics computed strictly from approved matches in {summary.activeSeason?.name ?? 'current season'}
        </p>
      </div>

      {/* Key Analytical Callouts */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-panel rounded-2xl p-5">
          <div className="text-xs text-slate-400">Goals per Match</div>
          <div className="font-display text-3xl font-bold text-[#a3ff12] tabular-nums mt-2">
            {totals.avgGoalsPerMatch.toFixed(2)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {totals.goalsScored} goals across {totals.matchesApproved} matches
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="text-xs text-slate-400">Strongest Attack</div>
          <div className="font-display text-2xl font-bold text-white truncate mt-2">
            {highestScoring ? highestScoring.username : '—'}
          </div>
          <div className="text-xs text-emerald-400 mt-1 tabular-nums">
            {highestScoring ? `${highestScoring.goalsFor} goals (${highestScoring.goalsPerMatch} / match)` : 'No data yet'}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="text-xs text-slate-400">Tightest Defense</div>
          <div className="font-display text-2xl font-bold text-white truncate mt-2">
            {bestDefense ? bestDefense.username : '—'}
          </div>
          <div className="text-xs text-emerald-400 mt-1 tabular-nums">
            {bestDefense
              ? `${(bestDefense.goalsAgainst / Math.max(1, bestDefense.played)).toFixed(2)} conceded / match`
              : 'No data yet'}
          </div>
        </div>
      </section>

      {/* Goals per matchday */}
      <section className="glass-panel rounded-2xl p-6">
        <h2 className="font-display text-lg font-bold text-white mb-4">
          Scoring Trend by Matchday
        </h2>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={goalsByMatchday}>
              <defs>
                <linearGradient id="goalsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a3ff12" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#a3ff12" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#09101d',
                  borderColor: 'rgba(255,255,255,0.12)',
                  borderRadius: '12px',
                  color: '#f8fafc',
                }}
              />
              <Area
                type="monotone"
                dataKey="goals"
                stroke="#a3ff12"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#goalsGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Attack vs Defense */}
        <section className="glass-panel rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-white mb-4">
            Attack vs Defense (GF / GA)
          </h2>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attackDefenseData}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#09101d',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Goals For" fill="#a3ff12" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Goals Against" fill="#334155" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Win rate chart */}
        <section className="glass-panel rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-white mb-4">
            Win Percentage by Player
          </h2>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={winRateData} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" stroke="#e2e8f0" fontSize={12} width={88} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#09101d',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="Win %" fill="#10b981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
