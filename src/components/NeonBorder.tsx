import * as React from 'react';
import { cn } from '../lib/utils';

export type NeonBorderMovement = 'continuous' | 'step';

export interface NeonBorderProps {
  children?: React.ReactNode;
  className?: string;
  contentClassName?: string;
  /** Primary beam color (CSS hex or rgb). Default: Morden Football electric lime */
  color?: string;
  /** Secondary trailing accent color. Default: emerald cyan */
  secondaryColor?: string;
  /** Perimeter radius in px (should match the card border radius). */
  borderRadius?: number;
  /** Border thickness in px. */
  borderWidth?: number;
  /** Seconds per full perimeter lap. */
  duration?: number;
  /** Angular arc length in degrees of the bright beam tail. */
  arcLength?: number;
  /** Continuous sweep or discrete corner-to-corner step motion. */
  movement?: NeonBorderMovement;
  /** Show soft outer glow layers using plus-lighter blending. */
  glow?: boolean;
  /** Pause animation when not hovered (false keeps subtle motion always alive). */
  pauseOnIdle?: boolean;
  /** Optional click handler passed to the wrapper container. */
  onClick?: React.MouseEventHandler<HTMLDivElement>;
}

const BAND_MASK: React.CSSProperties = {
  WebkitMaskImage:
    'linear-gradient(#000 0 0), linear-gradient(#000 0 0)',
  WebkitMaskClip: 'content-box, border-box',
  WebkitMaskComposite: 'xor',
  maskImage: 'linear-gradient(#000 0 0), linear-gradient(#000 0 0)',
  maskClip: 'content-box, border-box',
  maskComposite: 'exclude',
};

const GLOW_LAYERS = [
  { blur: 2, opacity: 0.9, widthBoost: 1 },
  { blur: 8, opacity: 0.55, widthBoost: 2.5 },
  { blur: 18, opacity: 0.3, widthBoost: 4 },
];

function hexToRgb(color: string): [number, number, number] {
  const clean = color.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  const match = color.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (match) {
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  return [255, 42, 58];
}

function withAlpha(color: string, alpha: number): string {
  const [r, g, b] = hexToRgb(color);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/**
 * Converts a normalized perimeter progress [0, 1) around a rounded rectangle
 * into a conic-gradient angle in degrees so the beam moves at uniform visual speed.
 */
function perimeterAngle(
  t: number,
  width: number,
  height: number,
  radius: number,
): number {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));

  const top = Math.max(0, w - 2 * r);
  const side = Math.max(0, h - 2 * r);
  const cornerArc = (Math.PI / 2) * r;
  const total = 2 * top + 2 * side + 4 * cornerArc || 1;

  let d = (((t % 1) + 1) % 1) * total;
  let x = 0;
  let y = 0;

  // Start at top-left straight edge moving clockwise
  if (d <= top) {
    x = -w / 2 + r + d;
    y = -h / 2;
  } else if ((d -= top) <= cornerArc) {
    const a = -Math.PI / 2 + (d / (cornerArc || 1)) * (Math.PI / 2);
    x = w / 2 - r + Math.cos(a) * r;
    y = -h / 2 + r + Math.sin(a) * r;
  } else if ((d -= cornerArc) <= side) {
    x = w / 2;
    y = -h / 2 + r + d;
  } else if ((d -= side) <= cornerArc) {
    const a = (d / (cornerArc || 1)) * (Math.PI / 2);
    x = w / 2 - r + Math.cos(a) * r;
    y = h / 2 - r + Math.sin(a) * r;
  } else if ((d -= cornerArc) <= top) {
    x = w / 2 - r - d;
    y = h / 2;
  } else if ((d -= top) <= cornerArc) {
    const a = Math.PI / 2 + (d / (cornerArc || 1)) * (Math.PI / 2);
    x = -w / 2 + r + Math.cos(a) * r;
    y = h / 2 - r + Math.sin(a) * r;
  } else if ((d -= cornerArc) <= side) {
    x = -w / 2;
    y = h / 2 - r - d;
  } else {
    d -= side;
    const a = Math.PI + (Math.min(d, cornerArc) / (cornerArc || 1)) * (Math.PI / 2);
    x = -w / 2 + r + Math.cos(a) * r;
    y = -h / 2 + r + Math.sin(a) * r;
  }

  // CSS conic-gradient 0deg is straight up (12 o'clock), clockwise
  return (Math.atan2(x, -y) * 180) / Math.PI;
}

function buildArc(
  primary: string,
  secondary: string,
  angleDeg: number,
  arcLength: number,
  intensity: number,
): string {
  const tail = Math.max(18, Math.min(260, arcLength));
  const core = Math.min(1, 0.96 * intensity);
  const mid = Math.min(1, 0.68 * intensity);
  const soft = Math.min(1, 0.25 * intensity);

  return `conic-gradient(from ${angleDeg.toFixed(2)}deg at 50% 50%, ${withAlpha(primary, 0)} 0deg, ${withAlpha(secondary, soft)} ${(tail * 0.35).toFixed(1)}deg, ${withAlpha(secondary, mid)} ${(tail * 0.68).toFixed(1)}deg, ${withAlpha(primary, core)} ${(tail * 0.92).toFixed(1)}deg, rgba(255,255,255,${Math.min(1, 0.9 * intensity).toFixed(3)}) ${tail.toFixed(1)}deg, ${withAlpha(primary, 0)} ${(tail + 6).toFixed(1)}deg, ${withAlpha(primary, 0)} 360deg)`;
}

function cornerLap(t: number): number {
  // Smooth ease that lingers subtly along straight segments and glides quickly past corners
  const wrapped = ((t % 1) + 1) % 1;
  const quad = Math.floor(wrapped * 4);
  const local = wrapped * 4 - quad;
  const eased = local * local * (3 - 2 * local);
  return (quad + eased) / 4;
}

export function NeonBorder({
  children,
  className,
  contentClassName,
  color = '#ff2a3a',
  secondaryColor = '#dc2626',
  borderRadius = 24,
  borderWidth = 2,
  duration = 5.5,
  arcLength = 105,
  movement = 'continuous',
  glow = true,
  pauseOnIdle = false,
  onClick,
}: NeonBorderProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const coreRef = React.useRef<HTMLDivElement | null>(null);
  const glowRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const hoveredRef = React.useRef(false);
  const pulseRef = React.useRef(0);
  const sizeRef = React.useRef({ w: 320, h: 200 });
  const progressRef = React.useRef(0);
  const intensityRef = React.useRef(pauseOnIdle ? 0.25 : 0.82);

  React.useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        sizeRef.current = { w: rect.width, h: rect.height };
      }
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    const renderFrame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const isHovered = hoveredRef.current;
      pulseRef.current = Math.max(0, pulseRef.current - dt * 1.9);

      const speedMultiplier = reduced
        ? 0
        : isHovered
          ? 1.75 + pulseRef.current * 2.2
          : pauseOnIdle
            ? 0
            : 1 + pulseRef.current * 2.2;

      if (speedMultiplier > 0 && duration > 0) {
        progressRef.current = (progressRef.current + (dt / duration) * speedMultiplier) % 1;
      }

      const targetIntensity = isHovered
        ? 1
        : pauseOnIdle
          ? 0.22
          : 0.78;
      intensityRef.current +=
        (targetIntensity + pulseRef.current * 0.35 - intensityRef.current) * Math.min(1, dt * 8);

      const t =
        movement === 'step' ? cornerLap(progressRef.current) : progressRef.current;
      const { w, h } = sizeRef.current;
      const angle = perimeterAngle(t, w, h, borderRadius);
      const effectiveArc = isHovered ? arcLength * 1.25 : arcLength;
      const bg = buildArc(
        color,
        secondaryColor,
        angle,
        effectiveArc,
        intensityRef.current,
      );

      if (coreRef.current) {
        coreRef.current.style.background = bg;
      }
      if (glow) {
        glowRefs.current.forEach((node, idx) => {
          if (!node) return;
          node.style.background = bg;
          const layer = GLOW_LAYERS[idx];
          if (layer) {
            node.style.opacity = String(
              Math.min(1, layer.opacity * (isHovered ? 1.25 : 0.85) + pulseRef.current * 0.3),
            );
          }
        });
      }

      if (!reduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [arcLength, borderRadius, color, duration, glow, movement, pauseOnIdle, secondaryColor]);

  const handlePointerEnter = () => {
    hoveredRef.current = true;
  };
  const handlePointerLeave = () => {
    hoveredRef.current = false;
  };
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    pulseRef.current = 1;
    onClick?.(e);
  };

  const borderOverlay = (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ borderRadius }}
    >
      {/* Crisp razor perimeter beam */}
      <div
        ref={coreRef}
        className="absolute inset-0"
        style={{
          borderRadius,
          padding: borderWidth,
          ...BAND_MASK,
        }}
      />

      {/* Soft layered blur glow beams */}
      {glow &&
        GLOW_LAYERS.map((layer, idx) => (
          <div
            key={layer.blur}
            ref={(el) => {
              glowRefs.current[idx] = el;
            }}
            className="absolute inset-0"
            style={{
              borderRadius,
              padding: borderWidth + layer.widthBoost,
              filter: `blur(${layer.blur}px)`,
              opacity: layer.opacity * 0.85,
              mixBlendMode: 'plus-lighter',
              ...BAND_MASK,
            }}
          />
        ))}
    </div>
  );

  // Pure overlay mode when no children are passed
  if (children === undefined) {
    return (
      <div
        ref={hostRef}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        className={cn('pointer-events-none absolute inset-0', className)}
        style={{ borderRadius }}
      >
        {borderOverlay}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      className={cn('relative', className)}
      style={{ borderRadius }}
    >
      <div className={cn('relative z-10 h-full w-full', contentClassName)}>
        {children}
      </div>
      {borderOverlay}
    </div>
  );
}

export default NeonBorder;
