import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Moon, Sparkles, Sun } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { useTheme } from '../lib/theme';
import type { AppRoute, StudioToolId } from '../types/studio';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
  onSignedOut?: () => void;
  calloutText?: string;
}

interface LightsEffectState {
  id: number;
  direction: 'to-dark' | 'to-light';
  x: number;
  y: number;
}

export function Header({ route, onNavigate, onSignedOut, calloutText }: HeaderProps) {
  const { user, isStaff, hasSubmissions, signIn, logOut } = useStudio();
  const { isDark, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lightsEffect, setLightsEffect] = useState<LightsEffectState | null>(null);
  const [iconBumpKey, setIconBumpKey] = useState(0);

  const flipTimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);

  const clearLightsTimers = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearLightsTimers();
  }, [clearLightsTimers]);

  const handleThemeToggle = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const nextMode = isDark ? 'light' : 'dark';
      setIconBumpKey((k) => k + 1);

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        clearLightsTimers();
        setLightsEffect(null);
        setTheme(nextMode);
        return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const originX = rect.left + rect.width / 2;
      const originY = rect.top + rect.height / 2;

      clearLightsTimers();
      setLightsEffect({
        id: Date.now(),
        direction: nextMode === 'dark' ? 'to-dark' : 'to-light',
        x: originX,
        y: originY,
      });

      const flipDelay = nextMode === 'dark' ? 820 : 780;
      const totalDuration = nextMode === 'dark' ? 1900 : 1800;

      flipTimerRef.current = window.setTimeout(() => {
        setTheme(nextMode);
        flipTimerRef.current = null;
      }, flipDelay);

      endTimerRef.current = window.setTimeout(() => {
        setLightsEffect(null);
        endTimerRef.current = null;
      }, totalDuration);
    },
    [isDark, setTheme, clearLightsTimers]
  );

  const navItems: { label: string; route: AppRoute; tool?: StudioToolId }[] = [
    { label: 'Home', route: 'home' },
    { label: 'Read', route: 'read' },
    { label: 'Magazines', route: 'magazines' },
    { label: 'Submit', route: 'submit' },
    { label: 'About', route: 'about' },
    { label: 'Studio', route: 'studio', tool: 'stance' },
    ...(hasSubmissions
      ? [{ label: 'My Submissions', route: 'my-submissions' as AppRoute }]
      : []),
    ...(isStaff ? [{ label: 'Moderate', route: 'admin' as AppRoute }] : []),
  ];

  const hasExtraNav = navItems.length >= 7;
  const desktopFlex = hasExtraNav ? 'hidden xl:flex' : 'hidden lg:flex';
  const mobileFlex = hasExtraNav ? 'flex xl:hidden' : 'flex lg:hidden';
  const mobileOnly = hasExtraNav ? 'xl:hidden' : 'lg:hidden';
  const containerPad = hasExtraNav ? 'px-4 xl:px-0' : 'px-4 lg:px-0';

  const handleNav = (target: AppRoute, tool?: StudioToolId) => {
    setMobileOpen(false);
    onNavigate(target, tool);
  };

  const handleSignOut = async () => {
    setMobileOpen(false);
    await logOut();
    onSignedOut?.();
  };

  const lightsPortal =
    lightsEffect && typeof document !== 'undefined'
      ? createPortal(
          <div
            key={lightsEffect.id}
            aria-hidden="true"
            className="fixed inset-0 z-[9999] pointer-events-none overflow-hidden"
            style={
              {
                '--lights-x': `${lightsEffect.x}px`,
                '--lights-y': `${lightsEffect.y}px`,
              } as React.CSSProperties
            }
          >
            {lightsEffect.direction === 'to-dark' ? (
              <>
                {/* Flickering room blackout veil */}
                <div className="absolute inset-0 bg-[#070a12] animate-lights-out-veil" />

                {/* Warm shrinking spotlight bulb iris */}
                <div
                  className="absolute rounded-full animate-lights-out-iris"
                  style={{
                    left: `${lightsEffect.x}px`,
                    top: `${lightsEffect.y}px`,
                    width: '90px',
                    height: '90px',
                    background:
                      'radial-gradient(circle, rgba(255, 224, 122, 0.92) 0%, rgba(255, 204, 51, 0.42) 38%, rgba(255, 204, 51, 0) 72%)',
                  }}
                />

                {/* Playful ceiling pull-cord tug right under the toggle */}
                <div
                  className="absolute flex flex-col items-center animate-lights-cord-pull"
                  style={{
                    left: `${lightsEffect.x}px`,
                    top: `${Math.max(0, lightsEffect.y + 8)}px`,
                  }}
                >
                  <div className="w-[2px] h-14 bg-[#ffcc33]/90 rounded-full shadow-[0_0_8px_rgba(255,204,51,0.75)]" />
                  <div className="w-3.5 h-3.5 rounded-full bg-[#ffcc33] border-2 border-[#fffff0] shadow-[0_0_12px_rgba(255,204,51,0.9)]" />
                </div>

                {/* Brief moon + sparkles glint in the dark */}
                <div
                  className="absolute left-1/2 top-1/2 flex flex-col items-center gap-2 animate-lights-moon-wink"
                  style={{ color: '#ffcc33' }}
                >
                  <div className="relative">
                    <Moon
                      className="w-16 h-16 fill-[#ffcc33] drop-shadow-[0_0_24px_rgba(255,204,51,0.65)]"
                      strokeWidth={1.5}
                    />
                    <Sparkles
                      className="w-6 h-6 text-[#fffff0] absolute -top-2 -right-4 drop-shadow-[0_0_10px_rgba(255,255,240,0.85)]"
                      strokeWidth={1.75}
                    />
                  </div>
                </div>
              </>
            ) : (
              /* Smooth warm morning veil lifting back into light mode */
              <>
                <div
                  className="absolute inset-0 animate-lights-on-veil"
                  style={{
                    background:
                      'radial-gradient(circle at var(--lights-x, 85%) var(--lights-y, 4%), #fff6d1 0%, #faf3dc 48%, #f2ebd2 100%)',
                  }}
                />
                <div
                  className="absolute rounded-full animate-lights-on-glow"
                  style={{
                    left: `${lightsEffect.x}px`,
                    top: `${lightsEffect.y}px`,
                    width: '120px',
                    height: '120px',
                    background:
                      'radial-gradient(circle, rgba(255, 214, 92, 0.55) 0%, rgba(255, 204, 51, 0.22) 45%, rgba(255, 204, 51, 0) 78%)',
                  }}
                />
                <div className="absolute left-1/2 top-1/2 flex flex-col items-center animate-lights-sun-rise">
                  <Sun
                    className="w-16 h-16 text-[#d99b00] fill-[#ffcc33]/80 drop-shadow-[0_0_24px_rgba(255,204,51,0.55)]"
                    strokeWidth={1.6}
                  />
                </div>
              </>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div className="sticky top-0 z-40">
      <nav aria-label="Primary navigation" className="bg-[#00165f] text-[#fffff0]">
        <div className={`w-full ${containerPad} flex items-center justify-between`}>
          {/* Collapsed Header (mobile, tablet, and narrow windows) */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={`${mobileOnly} font-display text-base text-[#ffcc33] py-3 cursor-pointer whitespace-nowrap transition-opacity duration-200 hover:opacity-85`}
          >
            Unclassroom
          </button>

          <div className={`${mobileFlex} items-center gap-1.5`}>
            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              className="p-2 rounded-[8px] text-[#ffcc33] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors duration-300 ease-in-out cursor-pointer"
            >
              <span
                key={`m-${iconBumpKey}-${isDark ? 'd' : 'l'}`}
                className={`inline-flex ${iconBumpKey > 0 ? 'animate-theme-icon-click' : ''}`}
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="uc-hamburger-btn group relative w-10 h-10 rounded-[8px] flex items-center justify-center text-[#fffff0] hover:bg-[#cf302b] transition-colors duration-300 ease-in-out active:scale-95 cursor-pointer"
            >
              <span className="relative w-5 h-4 block" aria-hidden="true">
                <span
                  className={`uc-hamburger-bar absolute left-0 top-0 block h-[2px] w-5 rounded-full transition-[transform,background-color] duration-300 ease-in-out origin-center ${
                    mobileOpen ? 'translate-y-[7px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`uc-hamburger-bar absolute left-0 top-[7px] block h-[2px] w-5 rounded-full transition-[transform,opacity,background-color] duration-300 ease-in-out ${
                    mobileOpen ? 'opacity-0 scale-x-0' : 'opacity-100 scale-x-100'
                  }`}
                />
                <span
                  className={`uc-hamburger-bar absolute left-0 bottom-0 block h-[2px] w-5 rounded-full transition-[transform,background-color] duration-300 ease-in-out origin-center ${
                    mobileOpen ? '-translate-y-[7px] -rotate-45' : ''
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Full Desktop Header (balanced 3-column row so links stay centered and never collide) */}
          <div className={`${desktopFlex} w-full items-center justify-between`}>
            <div className="flex-1" aria-hidden="true" />

            <ul className="flex items-center justify-center gap-0 list-none m-0 p-0 shrink-0">
              {navItems.map((item) => {
                const active =
                  route === item.route || (item.route === 'studio' && route === 'prompts');
                return (
                  <li key={item.label} className="m-0 p-0 flex">
                    <button
                      type="button"
                      onClick={() => handleNav(item.route, item.tool)}
                      className={`px-4 py-[14px] text-[15px] leading-tight font-sans transition-colors duration-300 ease-in-out cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#cf302b] text-[#ffcc33]'
                          : 'text-[#fffff0] hover:bg-[#cf302b] hover:text-[#ffcc33]'
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex-1 flex items-center justify-end gap-0 shrink-0">
              <button
                type="button"
                onClick={handleThemeToggle}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={isDark}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="px-3 py-[15px] text-[#ffcc33] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors duration-300 ease-in-out cursor-pointer"
              >
                <span
                  key={`d-${iconBumpKey}-${isDark ? 'd' : 'l'}`}
                  className={`inline-flex ${iconBumpKey > 0 ? 'animate-theme-icon-click' : ''}`}
                >
                  {isDark ? (
                    <Sun className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Moon className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="px-4 py-[14px] text-[14px] leading-tight font-medium text-[#fffff0] hover:bg-[#cf302b] hover:text-[#ffcc33] transition-colors duration-300 ease-in-out cursor-pointer whitespace-nowrap"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="px-4 py-[14px] text-[14px] leading-tight font-semibold bg-[#ffcc33] text-[#141414] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors duration-300 ease-in-out cursor-pointer whitespace-nowrap"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Smooth animated collapsed menu drawer (open & close) */}
        <div
          aria-hidden={!mobileOpen}
          className={`${mobileOnly} grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
            mobileOpen
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
          }`}
        >
          <div className="overflow-hidden">
            <div className="bg-[#00165f] border-t border-[#fffff0]/15 px-4 py-3 space-y-1">
              {navItems.map((item, idx) => {
                const active =
                  route === item.route || (item.route === 'studio' && route === 'prompts');
                return (
                  <button
                    key={item.label}
                    type="button"
                    tabIndex={mobileOpen ? 0 : -1}
                    onClick={() => handleNav(item.route, item.tool)}
                    style={{ transitionDelay: mobileOpen ? `${idx * 25}ms` : '0ms' }}
                    className={`block w-full text-left px-3 py-2.5 rounded-[8px] text-sm font-medium transition-all duration-300 ease-in-out cursor-pointer ${
                      mobileOpen ? 'translate-y-0 opacity-100' : '-translate-y-1.5 opacity-0'
                    } ${
                      active
                        ? 'bg-[#cf302b] text-[#ffcc33]'
                        : 'text-[#fffff0] hover:bg-[#cf302b] hover:text-[#ffcc33]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <div className="pt-2 border-t border-[#fffff0]/15">
                {user ? (
                  <button
                    type="button"
                    tabIndex={mobileOpen ? 0 : -1}
                    onClick={() => void handleSignOut()}
                    className="w-full py-2.5 text-sm font-semibold rounded-[8px] bg-[#fffff0]/15 text-[#fffff0] hover:bg-[#cf302b] hover:text-[#ffcc33] transition-colors duration-300 ease-in-out cursor-pointer"
                  >
                    Sign out ({user.displayName?.split(' ')[0] || 'Reader'})
                  </button>
                ) : (
                  <button
                    type="button"
                    tabIndex={mobileOpen ? 0 : -1}
                    onClick={() => {
                      setMobileOpen(false);
                      void signIn();
                    }}
                    className="w-full py-2.5 text-sm font-semibold rounded-[8px] bg-[#ffcc33] text-[#141414] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors duration-300 ease-in-out cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {calloutText && (
        <div className="bg-[#141414] py-[12px] px-4 text-center">
          {route === 'home' || route === 'magazines' ? (
            <button
              type="button"
              onClick={() => handleNav('submit')}
              className="text-[14px] sm:text-[15px] font-normal tracking-normal text-[#ffcc33] hover:underline cursor-pointer"
            >
              {calloutText}
            </button>
          ) : (
            <p className="text-[14px] sm:text-[15px] font-normal tracking-normal text-[#ffcc33] m-0">
              {calloutText}
            </p>
          )}
        </div>
      )}

      {lightsPortal}
    </div>
  );
}
