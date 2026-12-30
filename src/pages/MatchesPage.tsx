import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Plus,
  ScanLine,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { authFetch, publicFetch } from '../lib/firebase.ts';
import { PlayerAvatar } from '../components/PlayerAvatar.tsx';
import type {
  AuthProfile,
  MatchDTO,
  OcrExtractedMatch,
  PlayerStandingDTO,
  TournamentDTO,
} from '../types/league.ts';

interface MatchesPageProps {
  matches: MatchDTO[];
  players: PlayerStandingDTO[];
  tournaments: TournamentDTO[];
  activeSeasonId: number | null;
  userProfile: AuthProfile | null;
  initialTab?: 'history' | 'record';
  onRequireSignIn: () => void;
  onRefresh: () => Promise<void>;
}

interface GoalRowForm {
  side: 'player1' | 'player2';
  scorerName: string;
  assistName: string;
  minute: number;
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not read uploaded image.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function fuzzyFindPlayerId(name: string, players: PlayerStandingDTO[]): number | null {
  const clean = name.trim().toLowerCase();
  if (!clean) return null;
  const exact = players.find(
    (p) =>
      p.username.toLowerCase() === clean ||
      p.fullName.toLowerCase() === clean ||
      p.preferredClub.toLowerCase() === clean,
  );
  if (exact) return exact.id;
  const partial = players.find(
    (p) =>
      p.username.toLowerCase().includes(clean) ||
      clean.includes(p.username.toLowerCase()) ||
      p.preferredClub.toLowerCase().includes(clean) ||
      clean.includes(p.preferredClub.toLowerCase()),
  );
  return partial?.id ?? null;
}

export function MatchesPage({
  matches,
  players,
  tournaments,
  activeSeasonId,
  userProfile,
  initialTab = 'history',
  onRequireSignIn,
  onRefresh,
}: MatchesPageProps) {
  const [tab, setTab] = useState<'history' | 'record'>(initialTab);

  // History filters
  const [playerFilter, setPlayerFilter] = useState<string>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'win' | 'draw'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  // Screenshot modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Record match state
  const defaultP1 = players[0]?.id ?? 0;
  const defaultP2 = players[1]?.id ?? 0;
  const [p1Id, setP1Id] = useState<number>(defaultP1);
  const [p2Id, setP2Id] = useState<number>(defaultP2);
  const [p1Score, setP1Score] = useState<number>(0);
  const [p2Score, setP2Score] = useState<number>(0);
  const [matchDate, setMatchDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [tournamentId, setTournamentId] = useState<string>(
    tournaments.find((t) => t.status === 'active')?.id?.toString() ?? '',
  );
  const [notes, setNotes] = useState('');
  const [goals, setGoals] = useState<GoalRowForm[]>([]);
  const [screenshotData, setScreenshotData] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrExtractedMatch | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [autoApprove, setAutoApprove] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = userProfile?.role === 'admin';

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (dateFilter && m.matchDate !== dateFilter) return false;
      if (playerFilter !== 'all') {
        const pid = Number(playerFilter);
        if (m.player1Id !== pid && m.player2Id !== pid) return false;
      }
      if (outcomeFilter === 'draw' && m.player1Score !== m.player2Score) return false;
      if (outcomeFilter === 'win' && m.player1Score === m.player2Score) return false;
      return true;
    });
  }, [matches, statusFilter, dateFilter, playerFilter, outcomeFilter]);

  const openScreenshot = async (m: MatchDTO) => {
    setPreviewTitle(`${m.player1Username} ${m.player1Score}–${m.player2Score} ${m.player2Username}`);
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewImg(null);
    try {
      const res = await publicFetch(`/api/matches/${m.id}/screenshot`);
      const data = await res.json();
      setPreviewImg(data.screenshotData ?? null);
    } catch {
      setPreviewImg(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setOcrResult(null);
    try {
      const compressed = await compressImage(file);
      setScreenshotData(compressed);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to process image.',
      });
    }
  };

  const runOcrScan = async () => {
    if (!userProfile) {
      onRequireSignIn();
      return;
    }
    if (!screenshotData) return;
    setOcrLoading(true);
    setFeedback(null);
    try {
      const res = await authFetch('/api/matches/ocr', {
        method: 'POST',
        body: JSON.stringify({ imageDataUrl: screenshotData }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Screenshot scan failed.');
      }
      const extracted = data.extracted as OcrExtractedMatch;
      setOcrResult(extracted);

      // Auto-fill matched fields for review before submitting
      const matched1 = fuzzyFindPlayerId(extracted.player1Name, players);
      const matched2 = fuzzyFindPlayerId(extracted.player2Name, players);
      if (matched1 && matched2 && matched1 !== matched2) {
        setP1Id(matched1);
        setP2Id(matched2);
      }
      setP1Score(Math.max(0, extracted.player1Score));
      setP2Score(Math.max(0, extracted.player2Score));
      if (/^\d{4}-\d{2}-\d{2}$/.test(extracted.matchDate)) {
        setMatchDate(extracted.matchDate);
      }
      if (extracted.goals?.length > 0) {
        setGoals(
          extracted.goals.map((g) => ({
            side: g.side,
            scorerName: g.scorerName,
            assistName: g.assistName ?? '',
            minute: g.minute ?? 45,
          })),
        );
      }
      setFeedback({
        type: 'success',
        text: `Extracted: ${extracted.rawSummary} Please review and confirm before submitting.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to read screenshot.',
      });
    } finally {
      setOcrLoading(false);
    }
  };

  const addGoalRow = (side: 'player1' | 'player2') => {
    setGoals((prev) => [
      ...prev,
      { side, scorerName: '', assistName: '', minute: 45 },
    ]);
  };

  const submitMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) {
      onRequireSignIn();
      return;
    }
    if (!p1Id || !p2Id || p1Id === p2Id) {
      setFeedback({ type: 'error', text: 'Please select two different players.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const cleanedGoals = goals
        .filter((g) => g.scorerName.trim().length > 0)
        .map((g) => ({
          side: g.side,
          scorerName: g.scorerName.trim(),
          assistName: g.assistName.trim() || null,
          minute: Number(g.minute) || 45,
        }));

      const res = await authFetch('/api/matches', {
        method: 'POST',
        body: JSON.stringify({
          seasonId: activeSeasonId ?? undefined,
          tournamentId: tournamentId ? Number(tournamentId) : null,
          player1Id: p1Id,
          player2Id: p2Id,
          player1Score: p1Score,
          player2Score: p2Score,
          matchDate,
          screenshotData,
          notes: notes.trim() || null,
          ocrConfidence: ocrResult?.confidence ?? null,
          autoApprove: isAdmin && autoApprove,
          goals: cleanedGoals,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Match submission failed.');
      }

      setFeedback({
        type: 'success',
        text:
          data.status === 'approved'
            ? 'Match recorded and approved. Official standings updated.'
            : 'Match submitted for admin verification. Standings will update once approved.',
      });
      setGoals([]);
      setNotes('');
      setScreenshotData(null);
      setOcrResult(null);
      setP1Score(0);
      setP2Score(0);
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit match.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Matches & Verification
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Review completed fixtures or submit new scores with screenshot OCR extraction
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0e1729] border border-white/10 self-start">
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'history' ? 'bg-[#a3ff12] text-[#05080f]' : 'text-slate-400 hover:text-white'
            }`}
          >
            Match History ({matches.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('record')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'record' ? 'bg-[#a3ff12] text-[#05080f]' : 'text-slate-400 hover:text-white'
            }`}
          >
            Record Match
          </button>
        </div>
      </div>

      {tab === 'history' ? (
        <div className="space-y-5">
          {/* Filters */}
          <div className="glass-panel rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={playerFilter}
              onChange={(e) => setPlayerFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
            >
              <option value="all">All players</option>
              {players.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.username}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-2 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
            >
              <option value="all">All statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending review</option>
              <option value="rejected">Rejected</option>
            </select>
            <select
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value as typeof outcomeFilter)}
              className="px-3 py-2 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
            >
              <option value="all">All outcomes</option>
              <option value="win">Decisive wins</option>
              <option value="draw">Draws</option>
            </select>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="p-2 rounded-xl border border-white/10 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Clear date filter"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Match cards */}
          {filteredMatches.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-slate-400">No matches found for the selected filters.</p>
              <button
                type="button"
                onClick={() => setTab('record')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#a3ff12] text-[#05080f] text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Record Match
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredMatches.map((m) => {
                const statusInfo =
                  m.status === 'approved'
                    ? { label: 'Approved', icon: CheckCircle2, color: 'text-emerald-400' }
                    : m.status === 'pending'
                      ? { label: 'Pending review', icon: Clock, color: 'text-amber-300' }
                      : { label: 'Rejected', icon: XCircle, color: 'text-rose-400' };
                const StatusIcon = statusInfo.icon;

                return (
                  <div
                    key={m.id}
                    className="glass-panel glass-panel-hover rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <div className="flex items-center gap-2">
                        <span>{m.matchDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.tournamentName ?? 'League Match'}</span>
                        {m.ocrConfidence && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>OCR: {m.ocrConfidence}</span>
                          </>
                        )}
                      </div>
                      <div className={`inline-flex items-center gap-1.5 font-medium ${statusInfo.color}`}>
                        <StatusIcon className="w-3.5 h-3.5" />
                        <span>{statusInfo.label}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-11 items-center gap-3">
                      <div className="col-span-4 flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          username={m.player1Username}
                          teamTag={m.player1Tag}
                          avatarUrl={m.player1Avatar}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div
                            className={`font-display text-base sm:text-lg truncate ${
                              m.player1Score > m.player2Score
                                ? 'text-white font-bold'
                                : 'text-slate-300 font-medium'
                            }`}
                          >
                            {m.player1Username}
                          </div>
                          <div className="text-[11px] text-slate-400">{m.player1Tag}</div>
                        </div>
                      </div>

                      <div className="col-span-3 flex items-center justify-center">
                        <div className="px-4 py-1.5 rounded-xl bg-[#05080f] border border-white/10 font-display text-xl sm:text-2xl font-bold tabular-nums text-[#a3ff12]">
                          {m.player1Score} – {m.player2Score}
                        </div>
                      </div>

                      <div className="col-span-4 flex items-center justify-end gap-3 min-w-0 text-right">
                        <div className="min-w-0">
                          <div
                            className={`font-display text-base sm:text-lg truncate ${
                              m.player2Score > m.player1Score
                                ? 'text-white font-bold'
                                : 'text-slate-300 font-medium'
                            }`}
                          >
                            {m.player2Username}
                          </div>
                          <div className="text-[11px] text-slate-400">{m.player2Tag}</div>
                        </div>
                        <PlayerAvatar
                          username={m.player2Username}
                          teamTag={m.player2Tag}
                          avatarUrl={m.player2Avatar}
                          size="md"
                        />
                      </div>
                    </div>

                    {/* Scorers & screenshot action */}
                    <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {m.goals.length === 0 ? (
                          <span>No goal scorer details recorded</span>
                        ) : (
                          m.goals.map((g) => (
                            <span key={g.id} className="text-slate-300">
                              <strong className="text-white font-medium">{g.scorerName}</strong>{' '}
                              <span className="font-mono text-[11px] text-slate-400">{g.minute}'</span>
                              {g.assistName && (
                                <span className="text-slate-500"> (ast: {g.assistName})</span>
                              )}
                            </span>
                          ))
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openScreenshot(m)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a3ff12] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        View Screenshot
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Record Match + OCR Upload */
        <form onSubmit={submitMatch} className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Screenshot OCR column */}
          <div className="xl:col-span-5 glass-panel rounded-2xl p-6 space-y-4 self-start">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Screenshot OCR Scanner
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Upload an eFootball full-time scoreboard screenshot to automatically extract teams, final score, and scorers for your review.
              </p>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-2xl border border-dashed border-white/20 hover:border-[#a3ff12]/50 bg-[#05080f]/60 p-6 flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer min-h-[180px]"
            >
              {screenshotData ? (
                <img
                  src={screenshotData}
                  alt="Uploaded match screenshot preview"
                  className="max-h-56 w-auto rounded-xl object-contain"
                />
              ) : (
                <>
                  <Upload className="w-7 h-7 text-[#a3ff12]" />
                  <span className="text-sm font-medium text-white">
                    Upload Match Screenshot
                  </span>
                  <span className="text-xs text-slate-400">
                    PNG, JPEG, or WebP scoreboard image
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={runOcrScan}
                disabled={!screenshotData || ocrLoading}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#10b981] hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                <ScanLine className="w-4 h-4" />
                {ocrLoading ? 'Scanning...' : 'Extract with OCR'}
              </button>
              {screenshotData && (
                <button
                  type="button"
                  onClick={() => {
                    setScreenshotData(null);
                    setOcrResult(null);
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 text-sm cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {ocrResult && (
              <div className="rounded-xl bg-[#05080f]/80 border border-[#a3ff12]/25 p-4 space-y-1.5 text-xs">
                <div className="font-semibold text-[#a3ff12]">
                  Extracted Preview (Confidence: {ocrResult.confidence})
                </div>
                <p className="text-slate-300 leading-relaxed">{ocrResult.rawSummary}</p>
                <p className="text-slate-400">
                  Detected score: {ocrResult.player1Name} {ocrResult.player1Score} – {ocrResult.player2Score} {ocrResult.player2Name}
                </p>
              </div>
            )}
          </div>

          {/* Match details form column */}
          <div className="xl:col-span-7 glass-panel rounded-2xl p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Review & Submit Result
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {userProfile
                  ? isAdmin
                    ? 'As administrator, you may approve immediately or leave pending.'
                    : 'Submitted matches enter pending status until an administrator approves them.'
                  : 'Sign in with Google to submit a match result.'}
              </p>
            </div>

            {feedback && (
              <div
                className={`rounded-xl px-4 py-3 text-sm border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Player 1 (Home)</label>
                <select
                  value={p1Id}
                  onChange={(e) => setP1Id(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.username} ({p.preferredClub})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Player 2 (Away)</label>
                <select
                  value={p2Id}
                  onChange={(e) => setP2Id(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.username} ({p.preferredClub})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">P1 Score</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={p1Score}
                  onChange={(e) => setP1Score(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-lg font-mono font-bold text-[#a3ff12] text-center focus:outline-none focus:border-[#a3ff12]/50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">P2 Score</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={p2Score}
                  onChange={(e) => setP2Score(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-lg font-mono font-bold text-[#a3ff12] text-center focus:outline-none focus:border-[#a3ff12]/50"
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <label className="text-xs font-medium text-slate-300">Match Date</label>
                <input
                  type="date"
                  value={matchDate}
                  onChange={(e) => setMatchDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Tournament</label>
                <select
                  value={tournamentId}
                  onChange={(e) => setTournamentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white focus:outline-none focus:border-[#a3ff12]/50"
                >
                  <option value="">Default Active League</option>
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id.toString()}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Match Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional matchday notes..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#a3ff12]/50"
                />
              </div>
            </div>

            {/* Goal scorers & assists */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">
                  Goal Scorers & Assists
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addGoalRow('player1')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> P1 Goal
                  </button>
                  <button
                    type="button"
                    onClick={() => addGoalRow('player2')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> P2 Goal
                  </button>
                </div>
              </div>

              {goals.length > 0 && (
                <div className="space-y-2">
                  {goals.map((g, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center rounded-xl bg-[#05080f]/60 border border-white/[0.06] p-2"
                    >
                      <select
                        value={g.side}
                        onChange={(e) => {
                          const next = [...goals];
                          next[idx] = { ...g, side: e.target.value as 'player1' | 'player2' };
                          setGoals(next);
                        }}
                        className="col-span-3 px-2 py-1.5 rounded-lg bg-[#0e1729] border border-white/10 text-xs text-white"
                      >
                        <option value="player1">P1</option>
                        <option value="player2">P2</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Scorer"
                        value={g.scorerName}
                        onChange={(e) => {
                          const next = [...goals];
                          next[idx] = { ...g, scorerName: e.target.value };
                          setGoals(next);
                        }}
                        className="col-span-4 px-2.5 py-1.5 rounded-lg bg-[#0e1729] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />
                      <input
                        type="text"
                        placeholder="Assist (opt)"
                        value={g.assistName}
                        onChange={(e) => {
                          const next = [...goals];
                          next[idx] = { ...g, assistName: e.target.value };
                          setGoals(next);
                        }}
                        className="col-span-3 px-2.5 py-1.5 rounded-lg bg-[#0e1729] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />
                      <button
                        type="button"
                        onClick={() => setGoals(goals.filter((_, i) => i !== idx))}
                        className="col-span-2 flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                        aria-label="Remove goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {isAdmin && (
              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoApprove}
                  onChange={(e) => setAutoApprove(e.target.checked)}
                  className="accent-[#a3ff12] w-4 h-4 rounded"
                />
                Approve immediately and recalculate standings
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 rounded-xl bg-[#a3ff12] hover:bg-[#b5ff42] text-[#05080f] text-sm font-bold transition-colors cursor-pointer glow-emerald disabled:opacity-50"
            >
              {!userProfile
                ? 'Sign In to Submit Match'
                : submitting
                  ? 'Submitting...'
                  : isAdmin && autoApprove
                    ? 'Confirm & Publish Official Result'
                    : 'Submit Match for Verification'}
            </button>
          </div>
        </form>
      )}

      {/* Screenshot Preview Modal */}
      <AnimatePresence>
        {previewOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewOpen(false)}
              className="absolute inset-0 bg-black/80"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-2xl rounded-2xl glass-panel border border-white/15 p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-lg font-bold text-white">{previewTitle}</h3>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="rounded-xl bg-[#05080f] border border-white/10 min-h-[240px] flex items-center justify-center overflow-hidden p-4">
                {previewLoading ? (
                  <span className="text-sm text-slate-400">Loading screenshot...</span>
                ) : previewImg ? (
                  <img
                    src={previewImg}
                    alt="Match verification screenshot"
                    className="max-h-[60vh] w-auto rounded-lg object-contain"
                  />
                ) : (
                  <span className="text-sm text-slate-400">
                    No verification screenshot was uploaded for this match.
                  </span>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
