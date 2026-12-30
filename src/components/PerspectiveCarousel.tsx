import * as React from 'react';
import { AnimatePresence, motion, type Transition } from 'framer-motion';
import { ChevronLeft, ChevronRight, Shield } from 'lucide-react';
import { cn } from '../lib/utils';
import { FOOTBALL_POSTERS } from '../data/posters';

export interface PerspectiveCarouselItem {
  src: string;
  title: string;
  subtitle?: string;
  alt?: string;
}

export interface PerspectiveCarouselProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  items?: PerspectiveCarouselItem[];
  activeIndex?: number;
  defaultActiveIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  loop?: boolean;
  slideWidth?: number;
  rotationStep?: number;
  inactiveScale?: number;
  transition?: Transition;
  showControls?: boolean;
  showDots?: boolean;
  viewportClassName?: string;
  slideClassName?: string;
  imageClassName?: string;
  labelClassName?: string;
  controlsClassName?: string;
}

const DEFAULT_ITEMS: PerspectiveCarouselItem[] = FOOTBALL_POSTERS.map((p) => ({
  src: p.src,
  title: p.title,
  subtitle: p.subtitle,
  alt: p.alt,
}));

const DEFAULT_TRANSITION: Transition = {
  type: 'spring',
  bounce: 0.14,
  duration: 0.9,
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export function PerspectiveCarousel({
  items = DEFAULT_ITEMS,
  activeIndex,
  defaultActiveIndex = 2,
  onActiveIndexChange,
  loop = true,
  slideWidth = 220,
  rotationStep = 55,
  inactiveScale = 0.85,
  transition = DEFAULT_TRANSITION,
  showControls = true,
  showDots = true,
  viewportClassName,
  slideClassName,
  imageClassName,
  labelClassName,
  controlsClassName,
  className,
  onKeyDown,
  tabIndex,
  ...props
}: PerspectiveCarouselProps) {
  const maxIndex = Math.max(0, items.length - 1);
  const [uncontrolledIndex, setUncontrolledIndex] = React.useState(() =>
    clamp(defaultActiveIndex, 0, maxIndex),
  );
  const [failedSrcs, setFailedSrcs] = React.useState<Record<string, boolean>>({});
  const currentIndex = clamp(activeIndex ?? uncontrolledIndex, 0, maxIndex);
  const safeSlideWidth = Math.max(96, slideWidth);
  const safeInactiveScale = clamp(inactiveScale, 0.5, 1);

  const selectSlide = React.useCallback(
    (nextIndex: number) => {
      if (!items.length) return;

      const resolvedIndex = loop
        ? (nextIndex + items.length) % items.length
        : clamp(nextIndex, 0, maxIndex);

      if (activeIndex === undefined) {
        setUncontrolledIndex(resolvedIndex);
      }

      onActiveIndexChange?.(resolvedIndex);
    },
    [activeIndex, items.length, loop, maxIndex, onActiveIndexChange],
  );

  if (!items.length) {
    return null;
  }

  const isPreviousDisabled = !loop && currentIndex === 0;
  const isNextDisabled = !loop && currentIndex === maxIndex;
  const activeItem = items[currentIndex];

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);

    if (event.defaultPrevented) return;

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectSlide(currentIndex - 1);
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectSlide(currentIndex + 1);
    }
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Perspective image carousel"
      tabIndex={tabIndex ?? 0}
      onKeyDown={handleKeyDown}
      className={cn(
        'relative isolate h-[430px] sm:h-[480px] w-full overflow-hidden rounded-3xl bg-[#050507] text-white select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2a3a]/60',
        className,
      )}
      {...props}
    >
      {/* Subtle radial spotlight behind active card */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 55% 50% at 50% 45%, rgba(255, 42, 58,0.11) 0%, rgba(220, 38, 38,0.05) 38%, transparent 72%)',
        }}
      />

      <div
        className={cn('absolute inset-0 overflow-hidden', viewportClassName)}
        style={{ perspective: '1200px' }}
      >
        <motion.div
          className="absolute left-1/2 top-[44%] flex w-fit -translate-y-1/2 items-center"
          animate={{ x: -(currentIndex * safeSlideWidth + safeSlideWidth / 2) }}
          transition={transition}
        >
          {items.map((item, index) => {
            const isActive = currentIndex === index;
            const distance = Math.abs(currentIndex - index);
            const failed = failedSrcs[item.src];

            return (
              <div
                key={`${item.src}-${index}`}
                className="shrink-0"
                style={{ width: safeSlideWidth, perspective: '1200px' }}
              >
                <motion.div
                  className={cn(
                    'flex w-full flex-col items-center gap-3 will-change-transform',
                    slideClassName,
                  )}
                  animate={{
                    rotateY: (currentIndex - index) * rotationStep,
                    scale: isActive ? 1 : safeInactiveScale,
                    opacity: distance > 2 ? 0.2 : isActive ? 1 : 0.65,
                  }}
                  transition={transition}
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  <button
                    type="button"
                    aria-label={`Show ${item.title}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={cn(
                      'aspect-[3/4] w-full cursor-pointer group rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2a3a]',
                      isActive
                        ? 'shadow-[0_24px_60px_-18px_rgba(255,42,58,0.34)]'
                        : 'shadow-2xl',
                    )}
                    onClick={() => selectSlide(index)}
                  >
                    {failed ? (
                      <div className="h-full w-full rounded-2xl border border-white/20 bg-gradient-to-br from-[#14141b] to-[#050507] flex flex-col items-center justify-center p-4 text-center gap-2">
                        <Shield className="w-8 h-8 text-[#ff2a3a]/70" />
                        <span className="font-display text-sm font-bold text-white">
                          {item.title}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={item.src}
                        alt={item.alt ?? item.title}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedSrcs((prev) => ({ ...prev, [item.src]: true }))
                        }
                        className={cn(
                          'h-full w-full select-none rounded-2xl object-cover shadow-2xl border transition-transform duration-300 group-hover:scale-105',
                          isActive ? 'border-[#ff2a3a]/45' : 'border-white/20',
                          imageClassName,
                        )}
                      />
                    )}
                  </button>

                  <motion.p
                    className={cn(
                      'whitespace-nowrap text-xs font-mono tracking-wider font-semibold text-[#ff2a3a]',
                      labelClassName,
                    )}
                    animate={{
                      filter: isActive ? 'blur(0px)' : 'blur(2px)',
                      opacity: isActive ? 1 : 0,
                    }}
                    transition={transition}
                  >
                    {item.title}
                  </motion.p>
                </motion.div>
              </div>
            );
          })}
        </motion.div>
      </div>

      {/* Subtle subtitle caption above controls */}
      <AnimatePresence mode="wait">
        {activeItem?.subtitle && (
          <motion.div
            key={`${currentIndex}-sub`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.28 }}
            className="pointer-events-none absolute inset-x-4 bottom-[74px] z-10 text-center text-xs text-slate-400"
          >
            {activeItem.subtitle}
          </motion.div>
        )}
      </AnimatePresence>

      {showControls && (
        <div
          className={cn(
            'absolute inset-x-4 bottom-5 z-20 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center justify-center gap-2.5 rounded-full border border-white/15 bg-[#14141b]/80 px-2.5 py-1.5 text-white shadow-2xl backdrop-blur-md',
            controlsClassName,
          )}
        >
          <button
            type="button"
            aria-label="Show previous slide"
            disabled={isPreviousDisabled}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2a3a]"
            onClick={() => selectSlide(currentIndex - 1)}
          >
            <ChevronLeft className="size-5" />
          </button>

          {showDots && (
            <div className="flex items-center justify-center gap-1.5 overflow-x-auto px-1">
              {items.map((item, index) => {
                const active = index === currentIndex;
                return (
                  <button
                    key={`${item.title}-${index}`}
                    type="button"
                    aria-label={`Show slide ${index + 1}: ${item.title}`}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => selectSlide(index)}
                    className={cn(
                      'h-2 rounded-full transition-all duration-300 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2a3a]',
                      active
                        ? 'w-6 bg-[#ff2a3a] shadow-[0_0_12px_rgba(255,42,58,0.68)]'
                        : 'w-2 bg-white/30 hover:bg-white/55',
                    )}
                  />
                );
              })}
            </div>
          )}

          <button
            type="button"
            aria-label="Show next slide"
            disabled={isNextDisabled}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2a3a]"
            onClick={() => selectSlide(currentIndex + 1)}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default PerspectiveCarousel;
