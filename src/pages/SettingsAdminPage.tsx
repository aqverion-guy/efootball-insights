import { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  LogIn,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { LEAGUE_IMAGES } from '../assets/images/index.ts';
import type {
  AuthProfile,
  MatchDTO,
  PlayerStandingDTO,
  SeasonDTO,
  TournamentDTO,
} from '../types/league.ts';

interface SettingsAdminPageProps {
  userProfile: AuthProfile | null;
  players: PlayerStandingDTO[];
  matches: MatchDTO[];
  tournaments: TournamentDTO[];
  seasons: SeasonDTO[];
  activeSeason: SeasonDTO | null;
  initialAdminTab?: 'approvals' | 'players' | 'tournaments' | 'seasons' | 'accounts';
  onSignIn: () => void;
  onSignOut: () => void;
  onRefresh: () => Promise<void>;
}

const AVATAR_PRESETS = [
  { label: 'Monogram Crest', value: '' },
  { label: 'Pro Striker', value: LEAGUE_IMAGES.avatarStriker },
  { label: 'Pro Playmaker', value: LEAGUE_IMAGES.avatarPlaymaker },
  { label: 'Pro Captain', value: LEAGUE_IMAGES.avatarCaptain },
  { label: 'Pro Tactician', value: LEAGUE_IMAGES.avatarTactician },
];

export function SettingsAdminPage({
  userProfile,
  players,
  matches,
  tournaments,
  seasons,
  activeSeason,
  initialAdminTab = 'approvals',
  onSignIn,
  onSignOut,
  onRefresh,
}: SettingsAdminPageProps) {
  const [adminTab, setAdminTab] = useState(initialAdminTab);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Confirm modal state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    destructive: boolean;
    action: () => Promise<void>;
  } | null>(null);

  // Player form
  const [editingPlayerId, setEditingPlayerId] = useState<number | null>(null);
  const [playerForm, setPlayerForm] = useState({
    username: '',
    fullName: '',
    teamTag: 'APX',
    preferredClub: 'FC Barcelona',
    country: 'Global',
    avatarUrl: '',
  });

  // Match score edit modal
  const [editingMatch, setEditingMatch] = useState<MatchDTO | null>(null);
  const [matchEditScore1, setMatchEditScore1] = useState(0);
  const [matchEditScore2, setMatchEditScore2] = useState(0);
  const [matchEditDate, setMatchEditDate] = useState('');
  const [matchEditStatus, setMatchEditStatus] = useState<'pending' | 'approved' | 'rejected'>('approved');

  // Tournament form
  const [tourForm, setTourForm] = useState({
    name: '',
    format: 'Knockout' as 'League' | 'Knockout' | 'Champions Cup' | 'Super Cup',
    status: 'upcoming' as 'upcoming' | 'active' | 'completed',
    prizePool: '$5,000 Championship Cup',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
  });

  // Season form
  const [seasonForm, setSeasonForm] = useState({
    name: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    setActive: true,
  });

  // Accounts list (admin only)
  const [accounts, setAccounts] = useState<Array<AuthProfile & { createdAt: string }>>([]);

  const isAdmin = userProfile?.role === 'admin';
  const pendingMatches = matches.filter((m) => m.status === 'pending');

  useEffect(() => {
    setAdminTab(initialAdminTab);
  }, [initialAdminTab]);

  useEffect(() => {
    if (!isAdmin || adminTab !== 'accounts') return;
    authFetch('/api/admin/users')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.users)) setAccounts(data.users);
      })
      .catch(() => {
        // silent fallback
      });
  }, [isAdmin, adminTab]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 5000);
  };

  const runConfirm = async () => {
    if (!confirmState) return;
    setBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const updateMatchStatus = async (matchId: number, status: 'approved' | 'rejected') => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/matches/${matchId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update match status.');
      showToast('success', status === 'approved' ? 'Match approved and standings updated.' : 'Match rejected.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update match.');
    } finally {
      setBusy(false);
    }
  };

  const savePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerForm.username.trim() || !playerForm.fullName.trim()) {
      showToast('error', 'Username and full name are required.');
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch(
        editingPlayerId ? `/api/players/${editingPlayerId}` : '/api/players',
        {
          method: editingPlayerId ? 'PUT' : 'POST',
          body: JSON.stringify({
            ...playerForm,
            avatarUrl: playerForm.avatarUrl || null,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save player.');
      showToast('success', editingPlayerId ? 'Player profile updated.' : 'New player added to the roster.');
      setEditingPlayerId(null);
      setPlayerForm({
        username: '',
        fullName: '',
        teamTag: 'APX',
        preferredClub: 'FC Barcelona',
        country: 'Global',
        avatarUrl: '',
      });
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save player.');
    } finally {
      setBusy(false);
    }
  };

  const saveMatchEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMatch) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/matches/${editingMatch.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          player1Score: matchEditScore1,
          player2Score: matchEditScore2,
          matchDate: matchEditDate,
          status: matchEditStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update match.');
      setEditingMatch(null);
      showToast('success', 'Match updated and standings recalculated.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save match edit.');
    } finally {
      setBusy(false);
    }
  };

  const createTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tourForm.name.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/tournaments', {
        method: 'POST',
        body: JSON.stringify({
          seasonId: activeSeason?.id,
          name: tourForm.name.trim(),
          format: tourForm.format,
          status: tourForm.status,
          prizePool: tourForm.prizePool.trim(),
          startDate: tourForm.startDate,
          endDate: tourForm.endDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to create tournament.');
      setTourForm({ ...tourForm, name: '', endDate: '' });
      showToast('success', 'Tournament created.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to create tournament.');
    } finally {
      setBusy(false);
    }
  };

  const updateTournamentStatus = async (id: number, status: 'upcoming' | 'active' | 'completed') => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/tournaments/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update tournament.');
      await onRefresh();
      showToast('success', 'Tournament status updated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const createSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seasonForm.name.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/seasons', {
        method: 'POST',
        body: JSON.stringify({
          name: seasonForm.name.trim(),
          startDate: seasonForm.startDate,
          endDate: seasonForm.endDate || null,
          setActive: seasonForm.setActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to create season.');
      setSeasonForm({ ...seasonForm, name: '', endDate: '' });
      showToast('success', 'New league season created.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to create season.');
    } finally {
      setBusy(false);
    }
  };

  const activateSeason = async (seasonId: number) => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/seasons/${seasonId}/activate`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to switch season.');
      showToast('success', 'Active season updated.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to switch season.');
    } finally {
      setBusy(false);
    }
  };

  const toggleRole = async (uid: number, role: 'admin' | 'player') => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/admin/users/${uid}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update role.');
      setAccounts((prev) => prev.map((a) => (a.id === uid ? { ...a, role } : a)));
      showToast('success', 'User role updated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update role.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Settings & Admin Panel
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage your account, approve submitted matches, edit players, configure tournaments, and start new seasons
        </p>
      </div>

      {/* Account Card */}
      <section className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {userProfile ? (
          <>
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#ff2a3a]/15 border border-[#ff2a3a]/30 flex items-center justify-center font-display text-lg font-bold text-[#ff2a3a] shrink-0">
                {(userProfile.displayName || userProfile.email).slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-bold text-white truncate">
                  {userProfile.displayName || userProfile.email}
                </div>
                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <span className="truncate">{userProfile.email}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#ff2a3a] font-medium capitalize">
                    {userProfile.role === 'admin' ? 'Administrator' : 'Member'}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 text-sm font-medium cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <div className="font-display text-lg font-bold text-white">Sign in to Morden Football</div>
              <p className="text-sm text-slate-400">
                Sign in or create an account to submit matches. Only the authorized league owner can access the Admin Panel.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ff2a3a] hover:bg-[#ff4757] text-white text-sm font-semibold cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <LogIn className="w-4 h-4" />
              Sign In / Create Account
            </button>
          </>
        )}
      </section>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border ${
            notice.type === 'success'
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Admin Workspace */}
      {isAdmin ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#14141b] border border-white/10 w-fit">
            {[
              { key: 'approvals' as const, label: `Approvals (${pendingMatches.length})` },
              { key: 'players' as const, label: 'Players' },
              { key: 'tournaments' as const, label: 'Tournaments' },
              { key: 'seasons' as const, label: 'Seasons' },
              { key: 'accounts' as const, label: 'Accounts' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setAdminTab(t.key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  adminTab === t.key ? 'bg-[#ff2a3a] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {adminTab === 'approvals' && (
            <div className="space-y-6">
              {/* Pending queue */}
              <div className="glass-panel rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-white">Pending Submissions</h2>
                  <span className="text-xs text-slate-400 tabular-nums">{pendingMatches.length} waiting</span>
                </div>
                {pendingMatches.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">
                    All submitted matches have been reviewed.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {pendingMatches.map((m) => (
                      <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="font-display text-base font-bold text-white">
                            {m.player1Username}{' '}
                            <span className="text-[#ff2a3a] font-mono mx-1">
                              {m.player1Score} – {m.player2Score}
                            </span>{' '}
                            {m.player2Username}
                          </div>
                          <div className="text-xs text-slate-400">
                            {m.matchDate} {m.notes ? `· ${m.notes}` : ''}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => updateMatchStatus(m.id, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => updateMatchStatus(m.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMatch(m);
                              setMatchEditScore1(m.player1Score);
                              setMatchEditScore2(m.player2Score);
                              setMatchEditDate(m.matchDate);
                              setMatchEditStatus(m.status);
                            }}
                            className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                            aria-label="Edit match"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* All matches quick edit/delete */}
              <div className="glass-panel rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/[0.08]">
                  <h2 className="font-display text-lg font-bold text-white">All Match Records</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-slate-400 border-b border-white/[0.06]">
                      <tr>
                        <th className="py-3 pl-6 pr-3 text-left font-medium">Match</th>
                        <th className="py-3 px-3 text-left font-medium">Date</th>
                        <th className="py-3 px-3 text-left font-medium">Status</th>
                        <th className="py-3 pl-3 pr-6 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {matches.map((m) => (
                        <tr key={m.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 pl-6 pr-3 font-medium text-white whitespace-nowrap">
                            {m.player1Username}{' '}
                            <span className="font-mono text-[#ff2a3a] mx-1">
                              {m.player1Score}–{m.player2Score}
                            </span>{' '}
                            {m.player2Username}
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-400 font-mono">{m.matchDate}</td>
                          <td className="py-3 px-3 text-xs capitalize text-slate-300">{m.status}</td>
                          <td className="py-3 pl-3 pr-6 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMatch(m);
                                setMatchEditScore1(m.player1Score);
                                setMatchEditScore2(m.player2Score);
                                setMatchEditDate(m.matchDate);
                                setMatchEditStatus(m.status);
                              }}
                              className="inline-flex p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                              aria-label="Edit match"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: 'Delete Match Record',
                                  description: `Delete ${m.player1Username} vs ${m.player2Username}? Official standings will recalculate automatically.`,
                                  confirmLabel: 'Delete Match',
                                  destructive: true,
                                  action: async () => {
                                    const res = await authFetch(`/api/matches/${m.id}`, {
                                      method: 'DELETE',
                                    });
                                    if (!res.ok) throw new Error('Unable to delete match.');
                                    await onRefresh();
                                    showToast('success', 'Match deleted.');
                                  },
                                })
                              }
                              className="inline-flex p-1.5 rounded-lg border border-rose-500/20 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                              aria-label="Delete match"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {adminTab === 'players' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form onSubmit={savePlayer} className="xl:col-span-5 glass-panel rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  {editingPlayerId ? 'Edit Player Profile' : 'Add New Player'}
                </h2>
                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Player Username (e.g. AceRico)"
                    value={playerForm.username}
                    onChange={(e) => setPlayerForm({ ...playerForm, username: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={playerForm.fullName}
                    onChange={(e) => setPlayerForm({ ...playerForm, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Tag (APX)"
                      maxLength={5}
                      value={playerForm.teamTag}
                      onChange={(e) => setPlayerForm({ ...playerForm, teamTag: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                    />
                    <input
                      type="text"
                      placeholder="Country"
                      value={playerForm.country}
                      onChange={(e) => setPlayerForm({ ...playerForm, country: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Preferred Club"
                    value={playerForm.preferredClub}
                    onChange={(e) => setPlayerForm({ ...playerForm, preferredClub: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  />
                  <select
                    value={playerForm.avatarUrl}
                    onChange={(e) => setPlayerForm({ ...playerForm, avatarUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  >
                    {AVATAR_PRESETS.map((a) => (
                      <option key={a.label} value={a.value}>
                        Avatar: {a.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#ff2a3a] hover:bg-[#ff4757] text-white text-sm font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {editingPlayerId ? 'Save Changes' : 'Add Player'}
                  </button>
                  {editingPlayerId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlayerId(null);
                        setPlayerForm({
                          username: '',
                          fullName: '',
                          teamTag: 'APX',
                          preferredClub: 'FC Barcelona',
                          country: 'Global',
                          avatarUrl: '',
                        });
                      }}
                      className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="xl:col-span-7 glass-panel rounded-2xl overflow-hidden">
                <div className="divide-y divide-white/[0.06]">
                  {players.map((p) => (
                    <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          username={p.username}
                          teamTag={p.teamTag}
                          avatarUrl={p.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{p.username}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {p.playerCode} · {p.fullName} · {p.preferredClub}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPlayerId(p.id);
                            setPlayerForm({
                              username: p.username,
                              fullName: p.fullName,
                              teamTag: p.teamTag,
                              preferredClub: p.preferredClub,
                              country: p.country,
                              avatarUrl: p.avatarUrl ?? '',
                            });
                          }}
                          className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                          aria-label="Edit player"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: 'Remove Player',
                              description: `Remove ${p.username} from the league? Their match records will also be removed.`,
                              confirmLabel: 'Remove Player',
                              destructive: true,
                              action: async () => {
                                const res = await authFetch(`/api/players/${p.id}`, {
                                  method: 'DELETE',
                                });
                                if (!res.ok) throw new Error('Unable to remove player.');
                                await onRefresh();
                                showToast('success', 'Player removed.');
                              },
                            })
                          }
                          className="p-1.5 rounded-lg border border-rose-500/20 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          aria-label="Delete player"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {adminTab === 'tournaments' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form onSubmit={createTournament} className="xl:col-span-5 glass-panel rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">Create Tournament</h2>
                <input
                  type="text"
                  placeholder="Tournament Name"
                  value={tourForm.name}
                  onChange={(e) => setTourForm({ ...tourForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={tourForm.format}
                    onChange={(e) =>
                      setTourForm({ ...tourForm, format: e.target.value as typeof tourForm.format })
                    }
                    className="px-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  >
                    <option value="League">League</option>
                    <option value="Knockout">Knockout</option>
                    <option value="Champions Cup">Champions Cup</option>
                    <option value="Super Cup">Super Cup</option>
                  </select>
                  <select
                    value={tourForm.status}
                    onChange={(e) =>
                      setTourForm({ ...tourForm, status: e.target.value as typeof tourForm.status })
                    }
                    className="px-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Prize Pool"
                  value={tourForm.prizePool}
                  onChange={(e) => setTourForm({ ...tourForm, prizePool: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={tourForm.startDate}
                    onChange={(e) => setTourForm({ ...tourForm, startDate: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  />
                  <input
                    type="date"
                    value={tourForm.endDate}
                    onChange={(e) => setTourForm({ ...tourForm, endDate: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-[#ff2a3a] hover:bg-[#ff4757] text-white text-sm font-semibold cursor-pointer"
                >
                  Create Tournament
                </button>
              </form>

              <div className="xl:col-span-7 glass-panel rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                {tournaments.map((t) => (
                  <div key={t.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-base font-bold text-white">{t.name}</div>
                      <div className="text-xs text-slate-400">
                        {t.format} · {t.prizePool} · {t.startDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={t.status}
                        onChange={(e) =>
                          updateTournamentStatus(
                            t.id,
                            e.target.value as 'upcoming' | 'active' | 'completed',
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#050507] border border-white/10 text-xs text-white"
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: 'Delete Tournament',
                            description: `Delete ${t.name}? Linked matches will remain in the season.`,
                            confirmLabel: 'Delete',
                            destructive: true,
                            action: async () => {
                              const res = await authFetch(`/api/tournaments/${t.id}`, {
                                method: 'DELETE',
                              });
                              if (!res.ok) throw new Error('Delete failed.');
                              await onRefresh();
                              showToast('success', 'Tournament deleted.');
                            },
                          })
                        }
                        className="p-1.5 rounded-lg border border-rose-500/20 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'seasons' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form onSubmit={createSeason} className="xl:col-span-5 glass-panel rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">Start New Season</h2>
                <input
                  type="text"
                  placeholder="Season Name (e.g. Season 5 — Pro Series)"
                  value={seasonForm.name}
                  onChange={(e) => setSeasonForm({ ...seasonForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={seasonForm.startDate}
                    onChange={(e) => setSeasonForm({ ...seasonForm, startDate: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  />
                  <input
                    type="date"
                    value={seasonForm.endDate}
                    onChange={(e) => setSeasonForm({ ...seasonForm, endDate: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seasonForm.setActive}
                    onChange={(e) => setSeasonForm({ ...seasonForm, setActive: e.target.checked })}
                    className="accent-[#ff2a3a]"
                  />
                  Make this the active league season immediately
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-[#ff2a3a] hover:bg-[#ff4757] text-white text-sm font-semibold cursor-pointer"
                >
                  Create Season
                </button>
              </form>

              <div className="xl:col-span-7 glass-panel rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                {seasons.map((s) => (
                  <div key={s.id} className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-display text-base font-bold text-white flex items-center gap-2">
                        {s.name}
                        {s.isActive && <span className="text-xs font-sans text-[#ff2a3a]">Active</span>}
                      </div>
                      <div className="text-xs text-slate-400">
                        {s.startDate} {s.endDate ? `— ${s.endDate}` : ''}
                      </div>
                    </div>
                    {!s.isActive && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => activateSeason(s.id)}
                        className="px-3.5 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-[#ff2a3a]/40 cursor-pointer"
                      >
                        Set Active
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'accounts' && (
            <div className="glass-panel rounded-2xl overflow-hidden divide-y divide-white/[0.06]">
              {accounts.map((a) => (
                <div key={a.id} className="p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{a.displayName || a.email}</div>
                    <div className="text-xs text-slate-400 truncate">{a.email}</div>
                  </div>
                  <select
                    value={a.role}
                    onChange={(e) => toggleRole(a.id, e.target.value as 'admin' | 'player')}
                    className="px-3 py-1.5 rounded-lg bg-[#050507] border border-white/10 text-xs text-white"
                  >
                    <option value="player">Player</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-8 flex items-start sm:items-center gap-4 text-slate-300 border-white/10">
          <ShieldCheck className="w-8 h-8 text-amber-400 shrink-0" />
          <div className="space-y-1">
            <div className="font-display text-base font-bold text-white">
              Admin Panel Restricted
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              {userProfile
                ? 'Your account has standard player access. Only the league administrator can approve matches or manage players, tournaments, seasons, and accounts.'
                : 'Sign in with the league administrator account to unlock match approvals, roster management, tournaments, and season controls.'}
            </p>
          </div>
        </div>
      )}

      {/* Match Edit Modal */}
      {editingMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingMatch(null)}
            className="absolute inset-0 bg-black/75"
          />
          <form
            onSubmit={saveMatchEdit}
            className="relative z-10 w-full max-w-md rounded-2xl glass-panel border border-white/15 p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-white">
              Edit Match: {editingMatch.player1Username} vs {editingMatch.player2Username}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-slate-400">{editingMatch.player1Username}</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={matchEditScore1}
                  onChange={(e) => setMatchEditScore1(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/10 text-lg font-mono font-bold text-[#ff2a3a] text-center"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-400">{editingMatch.player2Username}</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={matchEditScore2}
                  onChange={(e) => setMatchEditScore2(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/10 text-lg font-mono font-bold text-[#ff2a3a] text-center"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={matchEditDate}
                onChange={(e) => setMatchEditDate(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
              />
              <select
                value={matchEditStatus}
                onChange={(e) => setMatchEditStatus(e.target.value as typeof matchEditStatus)}
                className="px-3 py-2 rounded-xl bg-[#050507] border border-white/10 text-sm text-white"
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMatch(null)}
                className="px-4 py-2 rounded-xl border border-white/10 text-sm text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#ff2a3a] text-white text-sm font-semibold cursor-pointer"
              >
                Save Match
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmState?.open}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        loading={busy}
        onConfirm={runConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
