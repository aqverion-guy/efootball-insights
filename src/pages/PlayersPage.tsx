import { useMemo, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { TiltCard } from '../components/TiltCard.tsx';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import type { PlayerStandingDTO } from '../types/league.ts';

interface PlayersPageProps {
  players: PlayerStandingDTO[];
  isAdmin: boolean;
  onOpenAdminPlayers: () => void;
  onComparePlayer: (playerId: number) => void;
}

export function PlayersPage({
  players,
  isAdmin,
  onOpenAdminPlayers,
  onComparePlayer,
}: PlayersPageProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'rank' | 'goals' | 'winPct'>('rank');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? players.filter(
          (p) =>
            p.username.toLowerCase().includes(q) ||
            p.fullName.toLowerCase().includes(q) ||
            p.playerCode.toLowerCase().includes(q) ||
            p.preferredClub.toLowerCase().includes(q),
        )
      : [...players];

    if (sortBy === 'goals') {
      list.sort((a, b) => b.goalsFor - a.goalsFor);
    } else if (sortBy === 'winPct') {
      list.sort((a, b) => b.winPercentage - a.winPercentage);
    } else {
      list.sort((a, b) => a.rank - b.rank);
    }
    return list;
  }, [players, query, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Player Roster
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {players.length} registered players with career statistics derived from approved matches
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminPlayers}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#a3ff12] hover:bg-[#b5ff42] text-[#05080f] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Manage Roster
            </button>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search username, ID, or club..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0e1729]/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#a3ff12]/50"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0e1729] border border-white/10 self-start">
          {[
            { key: 'rank' as const, label: 'Rank' },
            { key: 'goals' as const, label: 'Goals' },
            { key: 'winPct' as const, label: 'Win %' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSortBy(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                sortBy === tab.key
                  ? 'bg-[#a3ff12] text-[#05080f] font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
          No players match your search query.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((p) => (
            <TiltCard key={p.id}>
              <div className="glass-panel glass-panel-hover rounded-2xl p-5 h-full flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <PlayerAvatar
                        username={p.username}
                        teamTag={p.teamTag}
                        avatarUrl={p.avatarUrl}
                        size="xl"
                        rank={p.rank}
                      />
                      <div className="min-w-0">
                        <div className="text-xs text-slate-400 font-mono">
                          {p.playerCode} · {p.country}
                        </div>
                        <h3 className="font-display text-xl font-bold text-white truncate mt-0.5">
                          {p.username}
                        </h3>
                        <div className="text-xs text-slate-300 truncate">{p.fullName}</div>
                        <div className="text-xs text-emerald-400 truncate mt-0.5">{p.preferredClub}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-slate-400">Rank</div>
                      <div
                        className={`font-display text-2xl font-bold tabular-nums ${
                          p.rank === 1 ? 'text-amber-300' : p.rank <= 3 ? 'text-[#a3ff12]' : 'text-white'
                        }`}
                      >
                        #{p.rank}
                      </div>
                    </div>
                  </div>

                  {/* Primary stat grid */}
                  <div className="mt-5 pt-4 border-t border-white/[0.08] grid grid-cols-4 gap-2 text-center">
                    <div>
                      <div className="font-mono text-base font-bold text-white tabular-nums">{p.played}</div>
                      <div className="text-[11px] text-slate-400">Matches</div>
                    </div>
                    <div>
                      <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">{p.wins}</div>
                      <div className="text-[11px] text-slate-400">Wins</div>
                    </div>
                    <div>
                      <div className="font-mono text-base font-bold text-slate-200 tabular-nums">{p.draws}</div>
                      <div className="text-[11px] text-slate-400">Draws</div>
                    </div>
                    <div>
                      <div className="font-mono text-base font-bold text-rose-400 tabular-nums">{p.losses}</div>
                      <div className="text-[11px] text-slate-400">Losses</div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-[#05080f]/60 border border-white/[0.06] py-2">
                      <div className="font-mono text-sm font-semibold text-white tabular-nums">
                        {p.goalsFor}
                      </div>
                      <div className="text-[11px] text-slate-400">GF</div>
                    </div>
                    <div className="rounded-xl bg-[#05080f]/60 border border-white/[0.06] py-2">
                      <div className="font-mono text-sm font-semibold text-white tabular-nums">
                        {p.goalsAgainst}
                      </div>
                      <div className="text-[11px] text-slate-400">GA</div>
                    </div>
                    <div className="rounded-xl bg-[#05080f]/60 border border-white/[0.06] py-2">
                      <div className="font-mono text-sm font-semibold text-[#a3ff12] tabular-nums">
                        {p.winPercentage}%
                      </div>
                      <div className="text-[11px] text-slate-400">Win %</div>
                    </div>
                  </div>
                </div>

                {/* Form & Compare */}
                <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>Form:</span>
                    {p.form.length === 0 ? (
                      <span className="text-slate-500">—</span>
                    ) : (
                      <span className="font-mono tracking-wider">
                        {p.form.map((f, i) => (
                          <span
                            key={i}
                            className={`mr-1 font-semibold ${
                              f === 'W'
                                ? 'text-emerald-400'
                                : f === 'D'
                                  ? 'text-slate-300'
                                  : 'text-rose-400'
                            }`}
                          >
                            {f}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onComparePlayer(p.id)}
                    className="text-xs font-medium text-[#a3ff12] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Compare H2H
                  </button>
                </div>
              </div>
            </TiltCard>
          ))}
        </div>
      )}
    </div>
  );
}
