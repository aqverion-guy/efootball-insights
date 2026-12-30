import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Settings,
  Shield,
  Swords,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AuthProfile, PageKey } from '../types/league.ts';

interface NavItem {
  key: PageKey;
  label: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'players', label: 'Players', icon: Users },
  { key: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { key: 'matches', label: 'Matches', icon: Swords },
  { key: 'scorers', label: 'Goal Scorers', icon: Target },
  { key: 'h2h', label: 'Head-to-Head', icon: GitCompareArrows },
  { key: 'statistics', label: 'Statistics', icon: BarChart3 },
  { key: 'tournaments', label: 'Tournaments', icon: Shield },
  { key: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  activePage: PageKey;
  onSelect: (page: PageKey) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenMobile: () => void;
  pendingCount: number;
  userProfile: AuthProfile | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  activePage,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenMobile,
  pendingCount,
  userProfile,
  authLoading,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const handlePick = (page: PageKey) => {
    onSelect(page);
    onCloseMobile();
  };

  const renderBrand = (isCompact: boolean) => (
    <div className="flex items-center gap-3 px-4 h-16 border-b border-white/[0.08] shrink-0">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff2a3a] to-[#dc2626] flex items-center justify-center shrink-0 shadow-[0_0_20px_-6px_rgba(255,42,58,0.65)]">
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7l4 3-1.5 4.5h-5L8 10l4-3z" fill="currentColor" stroke="none" />
        </svg>
      </div>
      {!isCompact && (
        <span className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap">
          Morden Football
        </span>
      )}
    </div>
  );

  const renderNavContent = (isCompact: boolean) => (
    <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activePage === item.key;
        const showPending =
          item.key === 'settings' && userProfile?.role === 'admin' && pendingCount > 0;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => handlePick(item.key)}
            title={isCompact ? item.label : undefined}
            className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[#ff2a3a]/12 text-[#ff2a3a] border border-[#ff2a3a]/25'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
            } ${isCompact ? 'justify-center' : ''}`}
          >
            <Icon className="w-4.5 h-4.5 shrink-0" />
            {!isCompact && (
              <span className="truncate flex-1 text-left">{item.label}</span>
            )}
            {!isCompact && showPending && (
              <span className="text-xs font-mono tabular-nums text-amber-300 font-semibold">
                {pendingCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const renderFooter = (isCompact: boolean) => (
    <div className="p-3 border-t border-white/[0.08] space-y-2 shrink-0">
      {userProfile ? (
        <div
          className={`rounded-xl bg-white/[0.03] border border-white/[0.06] p-2.5 flex items-center gap-2.5 ${
            isCompact ? 'justify-center' : ''
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-[#dc2626]/20 border border-[#dc2626]/30 flex items-center justify-center text-xs font-display font-bold text-[#ff2a3a] shrink-0">
            {(userProfile.displayName || userProfile.email).slice(0, 2).toUpperCase()}
          </div>
          {!isCompact && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {userProfile.displayName || userProfile.email.split('@')[0]}
              </div>
              <div className="text-[11px] text-slate-400 capitalize truncate">
                {userProfile.role === 'admin' ? 'Administrator' : 'League Member'}
              </div>
            </div>
          )}
          {!isCompact && (
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          disabled={authLoading}
          className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#ff2a3a] hover:bg-[#ff4757] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60`}
        >
          <LogIn className="w-4 h-4 shrink-0" />
          {!isCompact && <span>{authLoading ? 'Signing in...' : 'Sign In'}</span>}
        </button>
      )}

      {!isCompact && userProfile && (
        <button
          type="button"
          onClick={onSignOut}
          className="sr-only"
        >
          Sign Out
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed top-0 left-0 bottom-0 z-30 bg-[#08080b]/95 border-r border-white/[0.08] transition-[width] duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[248px]'
        }`}
      >
        {renderBrand(collapsed)}
        {renderNavContent(collapsed)}
        {renderFooter(collapsed)}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-[#14141b] border border-white/15 text-slate-300 hover:text-[#ff2a3a] hover:border-[#ff2a3a]/40 flex items-center justify-center transition-colors cursor-pointer"
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-[#050507]/95 border-b border-white/[0.08]">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open menu"
          className="p-2 -ml-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
          Morden Football
        </span>
        {userProfile ? (
          <button
            type="button"
            onClick={() => handlePick('settings')}
            className="w-8 h-8 rounded-lg bg-[#dc2626]/20 border border-[#dc2626]/30 flex items-center justify-center text-xs font-display font-bold text-[#ff2a3a] cursor-pointer"
          >
            {(userProfile.displayName || userProfile.email).slice(0, 2).toUpperCase()}
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={authLoading}
            className="px-3 py-1.5 rounded-lg bg-[#ff2a3a] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Sign In
          </button>
        )}
      </header>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="absolute inset-0 bg-black/75"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[264px] max-w-[82vw] bg-[#08080b] border-r border-white/10 flex flex-col h-full"
            >
              <div className="flex items-center justify-between pr-3 border-b border-white/[0.08]">
                <div className="flex-1">{renderBrand(false)}</div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close menu"
                  className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavContent(false)}
              {renderFooter(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile bottom quick navigation (compact <= 64px height) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-15 px-2 bg-[#08080b]/95 border-t border-white/[0.08] flex items-center justify-around"
        aria-label="Quick navigation"
      >
        {[
          { key: 'dashboard' as PageKey, label: 'Home', icon: LayoutDashboard },
          { key: 'leaderboard' as PageKey, label: 'Table', icon: Trophy },
          { key: 'matches' as PageKey, label: 'Matches', icon: Swords },
          { key: 'players' as PageKey, label: 'Players', icon: Users },
          {
            key: 'settings' as PageKey,
            label: userProfile?.role === 'admin' ? 'Admin' : 'Account',
            icon: Settings,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = activePage === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handlePick(item.key)}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer min-w-[56px] ${
                active ? 'text-[#ff2a3a]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
