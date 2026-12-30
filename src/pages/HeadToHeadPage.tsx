import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeftRight } from 'lucide-react';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import { publicFetch } from '../lib/firebase.ts';
import type { HeadToHeadDTO, PlayerStandingDTO } from '../types/league.ts';

interface HeadToHeadPageProps {
  players: PlayerStandingDTO[];
  initialPlayerAId?: number | null;
  seasonId: number | null;
}

export function HeadToHeadPage({
  players,
  initialPlayerAId,
  seasonId,
}: HeadToHeadPageProps) {
  const [playerAId, setPlayerAId] = useState<number>(
    initialPlayerAId ?? players[0]?.id ?? 0,
  );
  const [playerBId, setPlayerBId] = useState<number>(() => {
    const candidate = players.find((p) => p.id !== (initialPlayerAId ?? players[0]?.id));
    return candidate?.id ?? players[1]?.id ?? 0;
  });
  const [data, setData] = useState<HeadToHeadDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialPlayerAId && initialPlayerAId !== playerAId) {
      setPlayerAId(initialPlayerAId);
      if (initialPlayerAId === playerBId) {
        const alt = players.find((p) => p.id !== initialPlayerAId);
        if (alt) setPlayerBId(alt.id);
      }
    }
  }, [initialPlayerAId]);

  useEffect(() => {
    if (!playerAId || !playerBId || playerAId === playerBId) return;
    let active = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      playerA: String(playerAId),
      playerB: String(playerBId),
    });
    if (seasonId) params.set('seasonId', String(seasonId));

    publicFetch(`/api/head-to-head?${params.toString()}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load comparison.');
        return json as HeadToHeadDTO;
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to compare players.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [playerAId, playerBId, seasonId]);

  const swap = () => {
    setPlayerAId(playerBId);
    setPlayerBId(playerAId);
  };

  const chartData = data
    ? [
        { metric: 'H2H Wins', [data.playerA.username]: data.playerAWins, [data.playerB.username]: data.playerBWins },
        { metric: 'H2H Goals', [data.playerA.username]: data.playerAGoals, [data.playerB.username]: data.playerBGoals },
        { metric: 'League Pts', [data.playerA.username]: data.playerA.points, [data.playerB.username]: data.playerB.points },
        { metric: 'League Goals', [data.playerA.username]: data.playerA.goalsFor, [data.playerB.username]: data.playerB.goalsFor },
      ]
    : [];

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Head-to-Head Analytics
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Select two players to compare direct rivalry history, win splits, and goal averages
        </p>
      </div>

      {/* Selector bar */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-4">
        <div className="w-full sm:flex-1 space-y-1.5">
          <label className="text-xs text-slate-400">Player A</label>
          <select
            value={playerAId}
            onChange={(e) => setPlayerAId(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
          >
            {players.map((p) => (
              <option key={p.id} value={p.id} disabled={p.id === playerBId}>
                #{p.rank} {p.username}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={swap}
          title="Swap players"
          className="mt-4 sm:mt-5 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#a3ff12] transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        <div className="w-full sm:flex-1 space-y-1.5">
          <label className="text-xs text-slate-400">Player B</label>
          <select
            value={playerBId}
            onChange={(e) => setPlayerBId(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
          >
            {players.map((p) => (
              <option key={p.id} value={p.id} disabled={p.id === playerAId}>
                #{p.rank} {p.username}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-sm text-slate-400">
          {loading ? 'Loading comparison...' : 'Select two players to view head-to-head stats.'}
        </div>
      ) : (
        <>
          {/* Face-off Summary Card */}
          <section className="glass-panel rounded-3xl p-6 sm:p-8">
            <div className="grid grid-cols-1 md:grid-cols-11 items-center gap-6">
              <div className="md:col-span-4 flex flex-col items-center text-center gap-2">
                <PlayerAvatar
                  username={data.playerA.username}
                  teamTag={data.playerA.teamTag}
                  avatarUrl={data.playerA.avatarUrl}
                  size="xl"
                  rank={data.playerA.rank}
                />
                <div className="font-display text-xl font-bold text-white">
                  {data.playerA.username}
                </div>
                <div className="text-xs text-slate-400">{data.playerA.preferredClub}</div>
                <div className="font-display text-4xl font-bold text-[#a3ff12] tabular-nums mt-1">
                  {data.playerAWins}
                </div>
                <div className="text-xs text-slate-400">Wins</div>
              </div>

              <div className="md:col-span-3 flex flex-col items-center text-center space-y-3 py-4 border-y md:border-y-0 md:border-x border-white/[0.08]">
                <div className="text-xs text-slate-400 uppercase tracking-wider">Direct Clashes</div>
                <div className="font-display text-4xl font-bold text-white tabular-nums">
                  {data.totalMatches}
                </div>
                <div className="grid grid-cols-2 gap-4 w-full pt-2 text-center">
                  <div>
                    <div className="font-mono text-base font-bold text-slate-200 tabular-nums">
                      {data.draws}
                    </div>
                    <div className="text-[11px] text-slate-400">Draws</div>
                  </div>
                  <div>
                    <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                      {data.avgGoals}
                    </div>
                    <div className="text-[11px] text-slate-400">Avg Goals</div>
                  </div>
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  {data.totalGoals} total goals scored
                </div>
              </div>

              <div className="md:col-span-4 flex flex-col items-center text-center gap-2">
                <PlayerAvatar
                  username={data.playerB.username}
                  teamTag={data.playerB.teamTag}
                  avatarUrl={data.playerB.avatarUrl}
                  size="xl"
                  rank={data.playerB.rank}
                />
                <div className="font-display text-xl font-bold text-white">
                  {data.playerB.username}
                </div>
                <div className="text-xs text-slate-400">{data.playerB.preferredClub}</div>
                <div className="font-display text-4xl font-bold text-emerald-400 tabular-nums mt-1">
                  {data.playerBWins}
                </div>
                <div className="text-xs text-slate-400">Wins</div>
              </div>
            </div>
          </section>

          {/* Chart & History */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 glass-panel rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-white mb-4">
                Comparison Metrics
              </h2>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} barGap={6}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="metric" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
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
                    <Bar dataKey={data.playerA.username} fill="#a3ff12" radius={[6, 6, 0, 0]} />
                    <Bar dataKey={data.playerB.username} fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-5 glass-panel rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/[0.08]">
                <h2 className="font-display text-lg font-bold text-white">Direct History</h2>
              </div>
              {data.matches.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  These two players have not played an approved match against each other yet.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {data.matches.map((m) => (
                    <div key={m.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm text-white font-medium truncate">
                          {m.player1Username} vs {m.player2Username}
                        </div>
                        <div className="text-[11px] text-slate-400">{m.matchDate}</div>
                      </div>
                      <div className="px-3 py-1 rounded-lg bg-[#05080f] border border-white/10 font-mono text-sm font-bold text-[#a3ff12] tabular-nums shrink-0">
                        {m.player1Score} – {m.player2Score}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
