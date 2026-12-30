import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { FOOTBALL_POSTERS, type FootballPosterItem } from '../data/posters';

export interface RingImageProps {
  items?: FootballPosterItem[];
  className?: string;
  /** Starts in fullscreen modal overlay mode when true. */
  fullscreen?: boolean;
  /** Callback when user closes fullscreen overlay. */
  onClose?: () => void;
  /** Optional trigger to open fullscreen from embedded/hero view. */
  onOpenFullscreen?: () => void;
  /** Callback fired when clicking a poster card. */
  onSelectPoster?: (poster: FootballPosterItem) => void;
  /** Run the intro 0 -> 100 reveal animation on mount. */
  showIntro?: boolean;
  /** Title wordmark in chrome. */
  wordmark?: string;
  /** Optional compact season/status kicker above headline. */
  kicker?: React.ReactNode;
  /** Two-line headline in chrome. */
  headline?: [string, string];
  /** Hint copy below the headline. */
  hint?: string;
  /** Optional CTA buttons rendered beside the hero headline. */
  actions?: React.ReactNode;
}

const SLOT_COUNT = 16;
const INTRO_RADIUS = 460;
const AUTO_ROTATE_DEG_PER_SEC = 14;
const SPRING_K = 70;
const SPRING_DAMP = 13.5;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/** Deterministic SVG motif fallback (rings, diagonal stripes, arch, radial rays) */
function makeFallbackCover(title: string, accent: string, index: number): string {
  const motif = index % 4;
  let pattern = '';
  if (motif === 0) {
    pattern = `<circle cx="135" cy="220" r="140" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="2"/><circle cx="135" cy="220" r="95" fill="none" stroke="${accent}" stroke-opacity="0.4" stroke-width="2"/><circle cx="135" cy="220" r="48" fill="${accent}" fill-opacity="0.16"/>`;
  } else if (motif === 1) {
    pattern = Array.from({ length: 10 }, (_, i) =>
      `<line x1="${-60 + i * 38}" y1="0" x2="${120 + i * 38}" y2="480" stroke="${accent}" stroke-opacity="0.22" stroke-width="10"/>`,
    ).join('');
  } else if (motif === 2) {
    pattern = `<path d="M35 480 L35 210 A100 100 0 0 1 235 210 L235 480" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="14"/><path d="M75 480 L75 210 A60 60 0 0 1 195 210 L195 480" fill="${accent}" fill-opacity="0.12"/>`;
  } else {
    pattern = Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return `<line x1="135" y1="240" x2="${135 + Math.cos(a) * 320}" y2="${240 + Math.sin(a) * 320}" stroke="${accent}" stroke-opacity="0.22" stroke-width="5"/>`;
    }).join('');
  }

  const safeTitle = title.replace(/[<>&'"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#181014"/><stop offset="100%" stop-color="#050507"/></linearGradient></defs><rect width="270" height="480" fill="url(#g)"/>${pattern}<text x="24" y="420" fill="#fff" font-family="system-ui,sans-serif" font-size="22" font-weight="700">${safeTitle}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const GLITCH_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/';

function GlitchCaption({ text }: { text: string }) {
  const [display, setDisplay] = React.useState(text);

  React.useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let frameTimer = 0;
    const interval = window.setInterval(() => {
      let tick = 0;
      frameTimer = window.setInterval(() => {
        tick += 1;
        if (tick > 8) {
          setDisplay(text);
          window.clearInterval(frameTimer);
          return;
        }
        setDisplay(
          text
            .split('')
            .map((ch, idx) =>
              ch === ' ' || idx < tick
                ? ch
                : GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)],
            )
            .join(''),
        );
      }, 40);
    }, 3200);

    return () => {
      window.clearInterval(interval);
      window.clearInterval(frameTimer);
    };
  }, [text]);

  return <span>{display}</span>;
}

export function RingImage({
  items = FOOTBALL_POSTERS,
  className,
  fullscreen = false,
  onClose,
  onOpenFullscreen,
  onSelectPoster,
  showIntro = false,
  wordmark = 'Morden Football',
  kicker,
  headline = ['Morden Football', '3D Poster Ring.'],
  hint = 'Drag to spin with spring inertia, hover to spotlight, or open in fullscreen',
  actions,
}: RingImageProps) {
  const reducedMotion = React.useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // Build 16 cards cycling cleanly through the attached posters
  const cards = React.useMemo(() => {
    const source = items.length > 0 ? items : FOOTBALL_POSTERS;
    return Array.from({ length: SLOT_COUNT }, (_, slot) => {
      const poster = source[slot % source.length]!;
      return {
        slot,
        poster,
        fallback: makeFallbackCover(poster.title, poster.accent, slot),
      };
    });
  }, [items]);

  const [phase, setPhase] = React.useState<'loading' | 'revealed'>(() =>
    !showIntro || reducedMotion ? 'revealed' : 'loading',
  );
  const [progress, setProgress] = React.useState(showIntro && !reducedMotion ? 0 : 100);
  const [isDragging, setIsDragging] = React.useState(false);
  const [autoPlay, setAutoPlay] = React.useState(!reducedMotion);
  const [hoveredSlot, setHoveredSlot] = React.useState<number | null>(null);
  const [activePoster, setActivePoster] = React.useState<FootballPosterItem | null>(null);
  const [failedSlots, setFailedSlots] = React.useState<Record<number, boolean>>({});
  const [liveSlots, setLiveSlots] = React.useState<Set<number>>(() => new Set([0, 1, 15]));
  const [stageSize, setStageSize] = React.useState({ w: 1200, h: 600 });

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const rigRef = React.useRef<HTMLDivElement | null>(null);
  const cardRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const phaseRef = React.useRef(phase);
  phaseRef.current = phase;
  const autoPlayRef = React.useRef(autoPlay);
  autoPlayRef.current = autoPlay;

  // Spring physics refs (starts partially opened when showIntro is false for instant crisp mount)
  const phys = React.useRef({
    angle: 0,
    target: 0,
    vel: 0,
    introT: !showIntro || reducedMotion ? 1 : 0,
    pointerDown: false,
    lastX: 0,
    lastMoveTs: 0,
    dragDistance: 0,
    hoveringStage: false,
  });

  // Track stage size for responsive 1:1 native-sharp card dimensions (avoids CSS scale blur!)
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageSize({ w: r.width, h: r.height });
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Optional intro loader 0 -> 100
  React.useEffect(() => {
    if (phase === 'revealed') return;

    let cancelled = false;
    let loaded = 0;
    const uniqueSrcs = Array.from(new Set(cards.map((c) => c.poster.src)));
    const total = Math.max(1, uniqueSrcs.length);
    const startTime = performance.now();

    const finish = () => {
      if (cancelled) return;
      setProgress(100);
      window.setTimeout(() => {
        if (!cancelled) setPhase('revealed');
      }, 240);
    };

    const tickProgress = () => {
      if (cancelled) return;
      const ratio = loaded / total;
      const elapsed = Math.min(1, (performance.now() - startTime) / 950);
      const shown = Math.round(Math.min(100, Math.max(ratio, elapsed * 0.85) * 100));
      setProgress((prev) => Math.max(prev, shown));
      if (loaded >= total && elapsed >= 0.7) {
        finish();
      }
    };

    uniqueSrcs.forEach((src) => {
      const img = new Image();
      img.onload = () => {
        loaded += 1;
        tickProgress();
      };
      img.onerror = () => {
        loaded += 1;
        tickProgress();
      };
      img.src = src;
    });

    const minTimer = window.setInterval(tickProgress, 80);
    const timeout = window.setTimeout(finish, 1800);

    return () => {
      cancelled = true;
      window.clearInterval(minTimer);
      window.clearTimeout(timeout);
    };
  }, [cards, phase]);

  // Escape closes spotlight / skips intro / closes fullscreen
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (phase === 'loading') {
          setProgress(100);
          setPhase('revealed');
        } else if (activePoster) {
          setActivePoster(null);
        } else if (fullscreen && onClose) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePoster, fullscreen, onClose, phase]);

  // Compute crisp native pixel card sizes without CSS transform upscaling
  const cardWidth = fullscreen
    ? Math.round(clamp(stageSize.w * 0.19, 170, 260))
    : Math.round(clamp(stageSize.w * 0.18, 148, 224));
  const cardHeight = Math.round(cardWidth * 1.48);

  // 60fps requestAnimationFrame 3D ring spring loop
  React.useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let liveSyncAcc = 0;

    const loop = (ts: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const p = phys.current;
      const revealed = phaseRef.current === 'revealed';

      const targetIntro = revealed ? 1 : 0;
      p.introT += (targetIntro - p.introT) * Math.min(1, dt * (reducedMotion ? 100 : 2.8));

      if (revealed && autoPlayRef.current && !p.pointerDown && !p.hoveringStage && !reducedMotion) {
        p.target += AUTO_ROTATE_DEG_PER_SEC * dt;
      }

      // Spring-damped angle/velocity model
      const force = (p.target - p.angle) * SPRING_K;
      p.vel += (force - p.vel * SPRING_DAMP) * dt;
      p.angle += p.vel * dt;

      const ease = p.introT * p.introT * (3 - 2 * p.introT);
      const isCompact = stageSize.w < 640;

      // Radius sized precisely so 16 crisp cards form a wide, non-crowded cylinder
      const circumference = cardWidth * 1.18 * SLOT_COUNT;
      const idealRadius = circumference / (2 * Math.PI);
      const targetRadius = fullscreen
        ? clamp(idealRadius * 1.05, 520, 860)
        : clamp(idealRadius * 0.94, 420, 740);

      const radius = INTRO_RADIUS * (isCompact ? 0.65 : 0.85) + (targetRadius - INTRO_RADIUS * (isCompact ? 0.65 : 0.85)) * ease;
      const tilt = -18 * (1 - ease);
      const roll = -14 * (1 - ease);
      // Higher perspective keeps cards crisp and undistorted with natural 3D depth
      const persp = fullscreen ? (isCompact ? 1100 : 1450) : (isCompact ? 980 : 1320);

      if (rigRef.current) {
        // Keep scale at 1.0 so the browser never upscales rasterized card textures into blur!
        rigRef.current.style.transform = `translate3d(0, 0, ${(-radius * (fullscreen ? 0.42 : 0.56)).toFixed(1)}px) rotateZ(${roll.toFixed(2)}deg) rotateX(${tilt.toFixed(2)}deg)`;
        const parent = rigRef.current.parentElement;
        if (parent) {
          parent.style.perspective = `${Math.round(persp)}px`;
        }
      }

      const nextLive: number[] = [];
      const stepDeg = 360 / SLOT_COUNT;

      for (let i = 0; i < SLOT_COUNT; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const thetaDeg = i * stepDeg + p.angle;
        const rad = (thetaDeg * Math.PI) / 180;
        const depth = Math.cos(rad); // 1 = front camera, -1 = back

        el.style.visibility = 'visible';
        el.style.transform = `rotateY(${thetaDeg.toFixed(2)}deg) translateZ(${radius.toFixed(1)}px)`;
        el.style.zIndex = String(Math.round((depth + 1) * 100));

        // Crystal-clear opacity: front and side cards stay crisp at 1.0, far rear softly tapers to 0.78
        const alpha = revealed ? clamp(0.78 + (depth + 1) * 0.16, 0.78, 1) : 0.92;
        el.style.setProperty('--a', alpha.toFixed(3));

        if (depth > 0.72) {
          nextLive.push(i);
        }
      }

      liveSyncAcc += dt;
      if (liveSyncAcc > 0.25) {
        liveSyncAcc = 0;
        setLiveSlots((prev) => {
          if (
            prev.size === nextLive.length &&
            nextLive.every((id) => prev.has(id))
          ) {
            return prev;
          }
          return new Set(nextLive);
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [cardWidth, fullscreen, reducedMotion, stageSize.w]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'revealed') return;
    if ((e.target as HTMLElement).closest('[data-ring-control="true"]')) return;
    phys.current.pointerDown = true;
    phys.current.lastX = e.clientX;
    phys.current.lastMoveTs = performance.now();
    phys.current.dragDistance = 0;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!phys.current.pointerDown) return;
    const dx = e.clientX - phys.current.lastX;
    const now = performance.now();
    const dt = Math.max(8, now - phys.current.lastMoveTs) / 1000;
    phys.current.lastX = e.clientX;
    phys.current.lastMoveTs = now;
    phys.current.dragDistance += Math.abs(dx);
    const deltaDeg = dx * 0.26;
    phys.current.target += deltaDeg;
    phys.current.vel = clamp(deltaDeg / dt, -260, 260);
  };

  const handlePointerUp = () => {
    if (!phys.current.pointerDown) return;
    phys.current.pointerDown = false;
    setIsDragging(false);
    phys.current.target += phys.current.vel * 0.22;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (phase !== 'revealed') return;
    if (!fullscreen && Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.shiftKey) {
      return;
    }
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    phys.current.target -= delta * 0.14;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      phys.current.target += 45;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      phys.current.target -= 45;
    }
  };

  const handleCardClick = (poster: FootballPosterItem) => {
    if (phys.current.dragDistance > 8) return;
    setActivePoster(poster);
    onSelectPoster?.(poster);
  };

  return (
    <div
      className={cn(
        'ring-wall-root relative overflow-hidden select-none text-white',
        fullscreen
          ? 'fixed inset-0 z-50 bg-[#050507]'
          : 'h-[540px] sm:h-[600px] lg:h-[640px] w-full rounded-3xl bg-[#050507]',
        className,
      )}
      style={{
        background:
          'radial-gradient(ellipse 75% 58% at 50% 42%, rgba(220, 38, 38,0.14) 0%, rgba(16, 12, 14,0.92) 56%, #050507 100%)',
      }}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => {
        phys.current.hoveringStage = true;
      }}
      onMouseLeave={() => {
        phys.current.hoveringStage = false;
        setHoveredSlot(null);
      }}
    >
      {/* Subtle architectural inner frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 sm:inset-4 rounded-2xl border border-white/[0.08] z-20"
      />

      {/* Interactive 3D Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={cn(
          'absolute inset-0 z-10',
          phase === 'revealed' ? 'cursor-grab' : 'pointer-events-none',
          isDragging && 'cursor-grabbing',
        )}
        style={{ touchAction: 'none' }}
      >
        <div
          className="absolute inset-0"
          data-hovering={hoveredSlot !== null ? 'true' : undefined}
        >
          <div
            ref={rigRef}
            className="ring-wall-rig absolute left-1/2 h-0 w-0"
            style={{
              top: fullscreen ? '48%' : '42%',
              transformStyle: 'preserve-3d',
            }}
          >
            {cards.map(({ slot, poster, fallback }) => {
              const isHover = hoveredSlot === slot;
              const isLive = liveSlots.has(slot);
              const imgSrc = failedSlots[slot] ? fallback : poster.src;

              return (
                <button
                  key={slot}
                  type="button"
                  ref={(el) => {
                    cardRefs.current[slot] = el;
                  }}
                  aria-label={`Inspect ${poster.title}`}
                  onMouseEnter={() => setHoveredSlot(slot)}
                  onMouseLeave={() =>
                    setHoveredSlot((prev) => (prev === slot ? null : prev))
                  }
                  onFocus={() => setHoveredSlot(slot)}
                  onBlur={() =>
                    setHoveredSlot((prev) => (prev === slot ? null : prev))
                  }
                  onClick={() => handleCardClick(poster)}
                  className={cn(
                    'ring-wall-card group absolute block cursor-pointer text-left focus-visible:outline-none',
                    isLive && 'is-live',
                    isHover && 'is-hover',
                  )}
                  style={{
                    width: cardWidth,
                    height: cardHeight,
                    left: -cardWidth / 2,
                    top: -cardHeight / 2,
                    transformStyle: 'preserve-3d',
                    visibility: 'hidden',
                    willChange: 'transform',
                  }}
                >
                  {/* Crystal-clear Front Face */}
                  <div className="ring-wall-face ring-wall-front absolute inset-0 overflow-hidden rounded-2xl border border-white/20 bg-[#101016] shadow-[0_26px_55px_-22px_rgba(0,0,0,0.9)]">
                    <img
                      src={imgSrc}
                      alt={poster.alt}
                      draggable={false}
                      loading="eager"
                      decoding="async"
                      fetchPriority={slot < 5 ? 'high' : 'auto'}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedSlots((prev) => ({ ...prev, [slot]: true }))
                      }
                      className="h-full w-full object-cover object-top pointer-events-none select-none"
                    />
                    {/* Tight bottom gradient only behind caption so the poster artwork stays vibrant and crystal clear */}
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
                      style={{
                        background:
                          'linear-gradient(180deg, transparent 0%, rgba(5,8,15,0.68) 62%, rgba(5,8,15,0.94) 100%)',
                      }}
                    />
                    <div className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-[#ff2a3a] px-2.5 py-1 text-[10px] font-bold text-white opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 shadow-lg">
                      View
                    </div>
                    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col gap-0.5">
                      <span className="font-mono text-[10px] tracking-[0.12em] text-[#ff2a3a]">
                        {poster.tag}
                      </span>
                      <span className="font-display text-xs sm:text-sm font-bold leading-tight text-white drop-shadow">
                        {poster.title}
                      </span>
                    </div>
                  </div>

                  {/* Crisp Back Face (no blur filter) */}
                  <div
                    className="ring-wall-face ring-wall-back absolute inset-0 overflow-hidden rounded-2xl border border-white/15 bg-[#101016]"
                    style={{ transform: 'rotateY(180deg)' }}
                  >
                    <img
                      src={imgSrc}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top opacity-45 pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-[#050507]/55 flex flex-col items-center justify-center p-4 text-center">
                      <span className="font-mono text-xs tracking-[0.18em] text-[#ff2a3a]/90">
                        #{poster.tag}
                      </span>
                      <span className="mt-1 font-display text-sm font-bold text-white/90">
                        {wordmark}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom readability scrim strictly behind hero text */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-48 z-20"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, rgba(5,8,15,0.62) 48%, rgba(5,8,15,0.95) 100%)',
        }}
      />

      {/* Top Chrome Controls */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-6 py-5 sm:px-8 sm:py-6">
        <div className="flex flex-col min-w-0">
          {kicker ? (
            <div className="text-xs font-medium text-slate-300 truncate">{kicker}</div>
          ) : (
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              {wordmark}
            </span>
          )}
          <span className="text-[11px] font-mono text-slate-400">
            3D Poster Ring · {items.length} HD Posters
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-ring-control="true"
            aria-label={autoPlay ? 'Pause rotation' : 'Resume rotation'}
            onClick={() => setAutoPlay((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#14141b]/85 text-white hover:border-[#ff2a3a]/60 hover:text-[#ff2a3a] backdrop-blur-md transition-colors cursor-pointer"
          >
            {autoPlay ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            data-ring-control="true"
            aria-label="Rotate left"
            onClick={() => {
              phys.current.target += 45;
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#14141b]/85 text-white hover:border-[#ff2a3a]/60 hover:text-[#ff2a3a] backdrop-blur-md transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-ring-control="true"
            aria-label="Rotate right"
            onClick={() => {
              phys.current.target -= 45;
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#14141b]/85 text-white hover:border-[#ff2a3a]/60 hover:text-[#ff2a3a] backdrop-blur-md transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {!fullscreen && onOpenFullscreen && (
            <button
              type="button"
              data-ring-control="true"
              aria-label="Open fullscreen ring gallery"
              onClick={onOpenFullscreen}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#ff2a3a]/45 bg-[#ff2a3a]/15 px-3.5 text-xs font-semibold text-[#ff2a3a] hover:bg-[#ff2a3a] hover:text-white backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Fullscreen
            </button>
          )}

          {fullscreen && onClose && (
            <button
              type="button"
              data-ring-control="true"
              aria-label="Close fullscreen gallery"
              onClick={onClose}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-[#14141b]/90 px-3.5 text-xs font-semibold text-white hover:border-rose-400/60 hover:text-rose-300 backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              Close
            </button>
          )}
        </div>
      </header>

      {/* Bottom Headline & Hero Actions Chrome */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col sm:flex-row sm:items-end justify-between gap-4 px-6 pb-6 sm:px-8 sm:pb-7"
        initial={reducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: phase === 'revealed' ? 1 : 0, y: phase === 'revealed' ? 0 : 12 }}
        transition={{ duration: 0.55, ease: [0.2, 0.7, 0.1, 1] }}
      >
        <div className="max-w-lg">
          <h1 className="font-display text-2xl sm:text-4xl font-bold leading-[1.06] tracking-tight text-white [text-wrap:balance]">
            <span>{headline[0]} </span>
            <span className="text-[#ff2a3a]">{headline[1]}</span>
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-snug">
            {hint}
          </p>
        </div>

        {actions && (
          <div
            data-ring-control="true"
            className="pointer-events-auto flex flex-wrap items-center gap-2.5 shrink-0"
          >
            {actions}
          </div>
        )}
      </motion.div>

      {/* Optional Intro Loader Overlay */}
      <AnimatePresence>
        {phase === 'loading' && (
          <motion.div
            key="loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
            className="absolute inset-0 z-40 flex flex-col justify-end bg-[#050507]/95 p-6 sm:p-8"
          >
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.18em] text-slate-300">
                  <span className="ring-wall-dot h-2 w-2 rounded-full bg-[#ff2a3a]" />
                  <GlitchCaption text="Loading Posters" />
                </div>
                <button
                  type="button"
                  data-ring-control="true"
                  onClick={() => {
                    setProgress(100);
                    setPhase('revealed');
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#14141b] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#ff2a3a] hover:text-white transition-colors cursor-pointer"
                >
                  Skip intro
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">
                    Esc
                  </kbd>
                </button>
              </div>
              <div className="font-mono text-6xl sm:text-8xl font-semibold leading-none tracking-tight text-white tabular-nums">
                {String(progress).padStart(3, '0')}
                <span className="ml-1 text-base text-[#ff2a3a]">%</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Crystal-Clear Full Poster Lightbox on Click */}
      <AnimatePresence>
        {activePoster && (
          <motion.div
            key="spotlight"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-6 backdrop-blur-md"
            onClick={() => setActivePoster(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 8 }}
              transition={{ type: 'spring', bounce: 0.16, duration: 0.42 }}
              onClick={(e) => e.stopPropagation()}
              data-ring-control="true"
              className="relative flex max-h-[94%] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#ff2a3a]/40 bg-[#0a0a0e] shadow-2xl"
            >
              <button
                type="button"
                data-ring-control="true"
                aria-label="Close poster preview"
                onClick={() => setActivePoster(null)}
                className="absolute top-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white hover:bg-[#ff2a3a] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={activePoster.src}
                alt={activePoster.alt}
                referrerPolicy="no-referrer"
                className="max-h-[440px] sm:max-h-[540px] w-full object-contain bg-[#050507]"
              />
              <div className="px-5 py-4 border-t border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] text-[#ff2a3a]">
                    Poster #{activePoster.tag}
                  </div>
                  <div className="font-display text-lg font-bold text-white">
                    {activePoster.title}
                  </div>
                  <div className="text-xs text-slate-400">{activePoster.subtitle}</div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default RingImage;
