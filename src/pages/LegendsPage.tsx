import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, ImagePlus, Link2, RotateCcw, Star, X } from 'lucide-react';
import { FOOTBALL_LEGENDS, type LegendPlayer } from '../data/legends.ts';
import { TiltCard } from '../components/TiltCard.tsx';
import { LegendShield3D } from '../components/three/LegendShield3D.tsx';

const STORAGE_KEY = 'apexpitch_legend_photos_v1';

export function LegendsPage() {
  const [filter, setFilter] = useState<'All' | 'Forwards' | 'Midfielders' | 'Defenders'>('All');
  const [selected, setSelected] = useState<LegendPlayer>(FOOTBALL_LEGENDS[0]!);
  const [customPhotos, setCustomPhotos] = useState<Record<string, string>>({});
  const [urlEditorId, setUrlEditorId] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadId = useRef<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setCustomPhotos(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistPhotos = (next: Record<string, string>) => {
    setCustomPhotos(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const handleSaveUrl = (id: string) => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    setBrokenIds((prev) => ({ ...prev, [id]: false }));
    persistPhotos({ ...customPhotos, [id]: trimmed });
    setUrlEditorId(null);
    setUrlDraft('');
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id = pendingUploadId.current;
    if (!file || !id) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setBrokenIds((prev) => ({ ...prev, [id]: false }));
      persistPhotos({ ...customPhotos, [id]: dataUrl });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const clearPhoto = (id: string) => {
    const next = { ...customPhotos };
    delete next[id];
    persistPhotos(next);
    setBrokenIds((prev) => ({ ...prev, [id]: false }));
  };

  const filtered =
    filter === 'All'
      ? FOOTBALL_LEGENDS
      : FOOTBALL_LEGENDS.filter((l) => l.roleGroup === filter);

  const statLabels: Array<{ key: keyof LegendPlayer['stats']; label: string }> = [
    { key: 'pace', label: 'PAC' },
    { key: 'shooting', label: 'SHO' },
    { key: 'passing', label: 'PAS' },
    { key: 'dribbling', label: 'DRI' },
    { key: 'defense', label: 'DEF' },
    { key: 'physical', label: 'PHY' },
  ];

  return (
    <div className="space-y-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadPhoto}
        className="hidden"
      />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Legends Hall of Fame
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspect iconic football legends in 3D, explore career ratings, and attach custom portraits or Pinterest image links to any card
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0e1729] border border-white/10 self-start">
          {(['All', 'Forwards', 'Midfielders', 'Defenders'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab
                  ? 'bg-[#a3ff12] text-[#05080f]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Hero Spotlight with Interactive 3D Icon Shield */}
      <section className="glass-panel rounded-3xl overflow-hidden border-amber-400/25 p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 h-[300px] sm:h-[340px] flex items-center justify-center">
            <LegendShield3D rating={selected.rating} label={selected.name} />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-300">
              <Crown className="w-4 h-4 text-amber-300" />
              <span className="text-amber-300">{selected.position}</span>
              <span aria-hidden="true">·</span>
              <span>{selected.country}</span>
              <span aria-hidden="true">·</span>
              <span>{selected.era}</span>
            </div>

            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
                {selected.name}
              </h2>
              <p className="text-sm text-[#a3ff12] font-medium mt-0.5">
                “{selected.nickname}” · Signature: {selected.signatureMove}
              </p>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
              {selected.bio}
            </p>

            {/* Quick numeric honors */}
            <div className="grid grid-cols-3 gap-4 max-w-md pt-1">
              <div className="rounded-xl bg-[#05080f]/70 border border-white/10 p-3 text-center">
                <div className="font-display text-2xl font-bold text-amber-300 tabular-nums">
                  {selected.rating}
                </div>
                <div className="text-[11px] text-slate-400">Icon OVR</div>
              </div>
              <div className="rounded-xl bg-[#05080f]/70 border border-white/10 p-3 text-center">
                <div className="font-display text-2xl font-bold text-[#a3ff12] tabular-nums">
                  {selected.careerGoals}
                </div>
                <div className="text-[11px] text-slate-400">Career Goals</div>
              </div>
              <div className="rounded-xl bg-[#05080f]/70 border border-white/10 p-3 text-center">
                <div className="font-display text-2xl font-bold text-white tabular-nums">
                  {selected.trophies}
                </div>
                <div className="text-[11px] text-slate-400">Trophies</div>
              </div>
            </div>

            {/* 6 Core Attribute Bars */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-3 pt-2">
              {statLabels.map((s) => {
                const val = selected.stats[s.key];
                return (
                  <div key={s.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-400">{s.label}</span>
                      <span className="text-white font-semibold tabular-nums">{val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#05080f] overflow-hidden">
                      <motion.div
                        key={`${selected.id}-${s.key}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${val}%` }}
                        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                        className={`h-full rounded-full ${
                          val >= 94
                            ? 'bg-gradient-to-r from-amber-400 to-[#a3ff12]'
                            : val >= 80
                              ? 'bg-[#10b981]'
                              : 'bg-slate-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Legend Collector Cards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {filtered.map((legend) => {
          const isSelected = selected.id === legend.id;
          const photoUrl = customPhotos[legend.id];
          const showImg = Boolean(photoUrl) && !brokenIds[legend.id];

          return (
            <TiltCard key={legend.id}>
              <div
                onClick={() => setSelected(legend)}
                className={`rounded-2xl overflow-hidden cursor-pointer border transition-all h-full flex flex-col bg-[#0a1222] ${
                  isSelected
                    ? 'border-[#a3ff12]/60 shadow-[0_0_32px_-12px_rgba(163,255,18,0.45)]'
                    : 'border-white/10 hover:border-amber-400/45'
                }`}
              >
                {/* Collector Card Artwork Header */}
                <div
                  className={`relative h-56 overflow-hidden bg-gradient-to-br ${legend.accentGradient} flex flex-col justify-between p-4`}
                >
                  {showImg ? (
                    <img
                      src={photoUrl}
                      alt={`${legend.name} legend portrait`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenIds((prev) => ({ ...prev, [legend.id]: true }))
                      }
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      {/* Geometric Iconic Crest Artwork */}
                      <svg
                        viewBox="0 0 240 240"
                        className="absolute -right-6 -bottom-6 w-48 h-48 text-amber-300/[0.11] pointer-events-none"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <circle cx="120" cy="120" r="96" />
                        <circle cx="120" cy="120" r="68" strokeDasharray="6 6" />
                        <polygon points="120,28 196,74 196,166 120,212 44,166 44,74" />
                      </svg>
                      <div className="absolute right-4 bottom-2 font-display font-extrabold text-[88px] leading-none text-white/[0.08] select-none pointer-events-none">
                        {legend.shirtNumber}
                      </div>
                    </>
                  )}

                  {/* Measured contrast scrim when image is shown */}
                  {showImg && (
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(5,8,15,0.55) 0%, rgba(5,8,15,0.12) 48%, rgba(5,8,15,0.92) 100%)',
                      }}
                    />
                  )}

                  {/* Top Rating */}
                  <div className="relative z-10 flex items-start justify-between">
                    <div>
                      <div className="font-display text-3xl font-bold text-amber-300 leading-none tabular-nums">
                        {legend.rating}
                      </div>
                      <div className="text-[11px] font-semibold text-white/90 mt-1">
                        {legend.position}
                      </div>
                    </div>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        title="Paste photo URL (e.g. Pinterest)"
                        onClick={() => {
                          setUrlEditorId(urlEditorId === legend.id ? null : legend.id);
                          setUrlDraft(customPhotos[legend.id] ?? '');
                        }}
                        className="p-1.5 rounded-lg bg-black/45 hover:bg-black/75 border border-white/15 text-slate-200 hover:text-[#a3ff12] transition-colors cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Upload custom photo"
                        onClick={() => {
                          pendingUploadId.current = legend.id;
                          fileInputRef.current?.click();
                        }}
                        className="p-1.5 rounded-lg bg-black/45 hover:bg-black/75 border border-white/15 text-slate-200 hover:text-[#a3ff12] transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                      </button>
                      {photoUrl && (
                        <button
                          type="button"
                          title="Reset to Icon Crest"
                          onClick={() => clearPhoto(legend.id)}
                          className="p-1.5 rounded-lg bg-black/45 hover:bg-black/75 border border-white/15 text-slate-200 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bottom Name over Scrim */}
                  <div className="relative z-10">
                    <div className="flex items-center gap-1 text-amber-300 mb-1">
                      <Star className="w-3 h-3 fill-amber-300" />
                      <Star className="w-3 h-3 fill-amber-300" />
                      <Star className="w-3 h-3 fill-amber-300" />
                      <span className="text-[10px] text-slate-300 ml-1">#{legend.shirtNumber}</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-white leading-tight truncate">
                      {legend.name}
                    </h3>
                    <div className="text-xs text-slate-300">
                      {legend.country} · {legend.era}
                    </div>
                  </div>
                </div>

                {/* Inline URL input when editing */}
                {urlEditorId === legend.id && (
                  <div
                    className="p-3 bg-[#05080f] border-b border-white/10 flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="url"
                      value={urlDraft}
                      onChange={(e) => setUrlDraft(e.target.value)}
                      placeholder="Paste direct image URL..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0e1729] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#a3ff12]/50"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveUrl(legend.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#a3ff12] text-[#05080f] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setUrlEditorId(null)}
                      className="p-1 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Card Stats Footer */}
                <div className="p-4 grid grid-cols-3 gap-2 text-center mt-auto">
                  <div>
                    <div className="font-mono text-sm font-bold text-[#a3ff12] tabular-nums">
                      {legend.stats.pace}
                    </div>
                    <div className="text-[10px] text-slate-400">PAC</div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-bold text-white tabular-nums">
                      {legend.stats.shooting}
                    </div>
                    <div className="text-[10px] text-slate-400">SHO</div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                      {legend.stats.dribbling}
                    </div>
                    <div className="text-[10px] text-slate-400">DRI</div>
                  </div>
                </div>
              </div>
            </TiltCard>
          );
        })}
      </section>
    </div>
  );
}
