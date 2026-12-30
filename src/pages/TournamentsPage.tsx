import { Calendar, Shield, Trophy } from 'lucide-react';
import { Trophy3D } from '../components/three/Trophy3D.tsx';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import { LEAGUE_IMAGES } from '../assets/images/index.ts';
import type { PlayerStandingDTO, TournamentDTO } from '../types/league.ts';

interface TournamentsPageProps {
  tournaments: TournamentDTO[];
  leader: PlayerStandingDTO | null;
  seasonName: string;
  isAdmin: boolean;
  onOpenAdminTournaments: () => void;
}

const ARENA_BANNER = LEAGUE_IMAGES.tournamentArenaBanner;

export function TournamentsPage({
  tournaments,
  leader,
  seasonName,
  isAdmin,
  onOpenAdminTournaments,
}: TournamentsPageProps) {
  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Tournaments & Championship Trophy
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Drag to rotate the 3D championship trophy and track active competitions
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdminTournaments}
            className="px-4 py-2 rounded-xl bg-[#a3ff12] hover:bg-[#b5ff42] text-[#05080f] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Manage Tournaments
          </button>
        )}
      </div>

      {/* 3D Trophy Showcase Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 min-h-[340px]">
        <img
          src={ARENA_BANNER}
          alt="Championship tournament stage"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(5,8,15,0.95) 0%, rgba(5,8,15,0.75) 55%, rgba(5,8,15,0.5) 100%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 p-7 sm:p-10">
          <div className="lg:col-span-6 space-y-5">
            <div className="text-xs text-[#a3ff12] font-medium">
              {seasonName} · Championship Prize
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight max-w-md [text-wrap:balance]">
              The Apex Cup
            </h2>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Awarded to the top-ranked player at the conclusion of the league season. Rankings update automatically whenever official match results are approved.
            </p>

            {leader && (
              <div className="inline-flex items-center gap-4 rounded-2xl bg-[#0e1729]/85 border border-amber-400/25 p-4">
                <PlayerAvatar
                  username={leader.username}
                  teamTag={leader.teamTag}
                  avatarUrl={leader.avatarUrl}
                  size="lg"
                  rank={1}
                />
                <div>
                  <div className="text-[11px] text-amber-300 font-medium">Current Leader</div>
                  <div className="font-display text-xl font-bold text-white">{leader.username}</div>
                  <div className="text-xs text-slate-300 tabular-nums">
                    {leader.points} pts · {leader.wins}W {leader.draws}D {leader.losses}L
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 h-[290px] sm:h-[320px] flex items-center justify-center">
            <Trophy3D />
          </div>
        </div>
      </section>

      {/* Tournaments Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {tournaments.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
            No tournaments scheduled for this season yet.
          </div>
        ) : (
          tournaments.map((t) => (
            <div
              key={t.id}
              className="glass-panel glass-panel-hover rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{t.format}</span>
                  <span
                    className={`font-medium capitalize ${
                      t.status === 'active'
                        ? 'text-[#a3ff12]'
                        : t.status === 'completed'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-white">{t.name}</h3>
                <div className="text-sm text-emerald-400 font-medium">{t.prizePool}</div>
              </div>

              <div className="pt-4 border-t border-white/[0.08] space-y-2 text-xs text-slate-400">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {t.startDate}
                    {t.endDate ? ` — ${t.endDate}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-300">
                    <Shield className="w-3.5 h-3.5" />
                    {t.matchCount}
                  </span>
                </div>
                {t.winnerUsername && (
                  <div className="flex items-center gap-1.5 text-amber-300 font-medium">
                    <Trophy className="w-3.5 h-3.5" />
                    Champion: {t.winnerUsername}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
