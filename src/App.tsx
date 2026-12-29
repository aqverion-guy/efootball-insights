import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { auth, authFetch, logOut, optionalAuthFetch, signInWithGoogle } from './lib/firebase.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { PlayersPage } from './pages/PlayersPage.tsx';
import { LeaderboardPage } from './pages/LeaderboardPage.tsx';
import { MatchesPage } from './pages/MatchesPage.tsx';
import { GoalScorersPage } from './pages/GoalScorersPage.tsx';
import { HeadToHeadPage } from './pages/HeadToHeadPage.tsx';
import { StatisticsPage } from './pages/StatisticsPage.tsx';
import { TournamentsPage } from './pages/TournamentsPage.tsx';
import { LegendsPage } from './pages/LegendsPage.tsx';
import { SettingsAdminPage } from './pages/SettingsAdminPage.tsx';
import type {
  AuthProfile,
  LeagueSummaryDTO,
  MatchDTO,
  PageKey,
} from './types/league.ts';

export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [matchesInitialTab, setMatchesInitialTab] = useState<'history' | 'record'>('history');
  const [adminInitialTab, setAdminInitialTab] = useState<
    'approvals' | 'players' | 'tournaments' | 'seasons' | 'accounts'
  >('approvals');
  const [h2hPlayerAId, setH2hPlayerAId] = useState<number | null>(null);

  const [userProfile, setUserProfile] = useState<AuthProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [selectedSeasonId, setSelectedSeasonId] = useState<number | null>(null);
  const [summary, setSummary] = useState<LeagueSummaryDTO | null>(null);
  const [allMatches, setAllMatches] = useState<MatchDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync Firebase auth session with backend profile & role
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        return;
      }
      try {
        const res = await authFetch('/api/me');
        if (res.ok) {
          const data = await res.json();
          setUserProfile(data.user as AuthProfile);
        }
      } catch (err) {
        console.error('Failed to sync user profile:', err);
      }
    });
    return () => unsub();
  }, []);

  const fetchLeagueData = useCallback(async (seasonOverride?: number | null) => {
    const sid = seasonOverride !== undefined ? seasonOverride : selectedSeasonId;
    const query = sid ? `?seasonId=${sid}` : '';
    try {
      setError(null);
      const [sumRes, matchRes] = await Promise.all([
        optionalAuthFetch(`/api/league/summary${query}`),
        optionalAuthFetch(`/api/matches${query}`),
      ]);
      if (!sumRes.ok || !matchRes.ok) {
        throw new Error('Unable to load league data from server.');
      }
      const [sumJson, matchJson] = await Promise.all([
        sumRes.json() as Promise<LeagueSummaryDTO>,
        matchRes.json() as Promise<{ matches: MatchDTO[] }>,
      ]);
      setSummary(sumJson);
      setAllMatches(matchJson.matches ?? []);
      if (sid === null && sumJson.activeSeason) {
        setSelectedSeasonId(sumJson.activeSeason.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load league data.');
    } finally {
      setLoading(false);
    }
  }, [selectedSeasonId]);

  useEffect(() => {
    fetchLeagueData();
  }, [fetchLeagueData]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setAuthError(msg);
      window.setTimeout(() => setAuthError(null), 5000);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setUserProfile(null);
  };

  const navigate = (page: PageKey) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pendingCount = summary?.totals.matchesPending ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#05080f] text-slate-100">
      <Sidebar
        activePage={activePage}
        onSelect={(page) => {
          if (page === 'matches') setMatchesInitialTab('history');
          navigate(page);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenMobile={() => setMobileMenuOpen(true)}
        pendingCount={pendingCount}
        userProfile={userProfile}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main
        className={`flex-1 transition-[padding] duration-200 pb-24 lg:pb-12 ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[248px]'
        }`}
      >
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 lg:pt-8 space-y-6">
          {/* Compact top context bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="text-white font-medium capitalize">
                {activePage === 'h2h' ? 'Head-to-Head' : activePage === 'scorers' ? 'Goal Scorers' : activePage}
              </span>
              {summary?.activeSeason && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{summary.activeSeason.name}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {summary && summary.seasons.length > 1 && (
                <select
                  value={selectedSeasonId ?? summary.activeSeason?.id ?? ''}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    setSelectedSeasonId(nextId);
                    fetchLeagueData(nextId);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0e1729] border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-[#a3ff12]/40"
                >
                  {summary.seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => fetchLeagueData()}
                title="Refresh league data"
                className="p-2 rounded-lg bg-[#0e1729] border border-white/10 text-slate-300 hover:text-[#a3ff12] hover:border-[#a3ff12]/35 transition-colors cursor-pointer"
                aria-label="Refresh data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
              {authError}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300 flex items-center justify-between gap-4">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => fetchLeagueData()}
                className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-white text-xs font-medium cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loading && !summary ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-[380px] rounded-3xl bg-[#0e1729]/70 border border-white/5" />
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-5">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-32 rounded-2xl bg-[#0e1729]/70 border border-white/5" />
                ))}
              </div>
              <div className="h-64 rounded-2xl bg-[#0e1729]/70 border border-white/5" />
            </div>
          ) : summary ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                {activePage === 'dashboard' && (
                  <DashboardPage
                    summary={summary}
                    onNavigate={navigate}
                    onQuickRecordMatch={() => {
                      setMatchesInitialTab('record');
                      navigate('matches');
                    }}
                  />
                )}
                {activePage === 'players' && (
                  <PlayersPage
                    players={summary.standings}
                    isAdmin={userProfile?.role === 'admin'}
                    onOpenAdminPlayers={() => {
                      setAdminInitialTab('players');
                      navigate('settings');
                    }}
                    onComparePlayer={(pid) => {
                      setH2hPlayerAId(pid);
                      navigate('h2h');
                    }}
                  />
                )}
                {activePage === 'leaderboard' && (
                  <LeaderboardPage
                    standings={summary.standings}
                    seasonName={summary.activeSeason?.name ?? 'Current Season'}
                  />
                )}
                {activePage === 'matches' && (
                  <MatchesPage
                    matches={allMatches}
                    players={summary.standings}
                    tournaments={summary.tournaments}
                    activeSeasonId={summary.activeSeason?.id ?? null}
                    userProfile={userProfile}
                    initialTab={matchesInitialTab}
                    onRequireSignIn={handleSignIn}
                    onRefresh={() => fetchLeagueData()}
                  />
                )}
                {activePage === 'scorers' && (
                  <GoalScorersPage scorers={summary.scorers} />
                )}
                {activePage === 'h2h' && (
                  <HeadToHeadPage
                    players={summary.standings}
                    initialPlayerAId={h2hPlayerAId}
                    seasonId={summary.activeSeason?.id ?? null}
                  />
                )}
                {activePage === 'statistics' && (
                  <StatisticsPage summary={summary} />
                )}
                {activePage === 'tournaments' && (
                  <TournamentsPage
                    tournaments={summary.tournaments}
                    leader={summary.standings[0] ?? null}
                    seasonName={summary.activeSeason?.name ?? 'Current Season'}
                    isAdmin={userProfile?.role === 'admin'}
                    onOpenAdminTournaments={() => {
                      setAdminInitialTab('tournaments');
                      navigate('settings');
                    }}
                  />
                )}
                {activePage === 'legends' && <LegendsPage />}
                {activePage === 'settings' && (
                  <SettingsAdminPage
                    userProfile={userProfile}
                    players={summary.standings}
                    matches={allMatches}
                    tournaments={summary.tournaments}
                    seasons={summary.seasons}
                    activeSeason={summary.activeSeason}
                    initialAdminTab={adminInitialTab}
                    onSignIn={handleSignIn}
                    onSignOut={handleSignOut}
                    onRefresh={() => fetchLeagueData()}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          ) : null}
        </div>
      </main>
    </div>
  );
}
