import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { useTheme } from '../lib/theme';
import type { AppRoute, StudioToolId } from '../types/studio';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
  onSignedOut?: () => void;
  calloutText?: string;
}

export function Header({ route, onNavigate, onSignedOut, calloutText }: HeaderProps) {
  const { user, isStaff, hasSubmissions, signIn, logOut } = useStudio();
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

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
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              className="p-2 rounded-[8px] text-[#ffcc33] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors duration-300 ease-in-out cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="group relative w-10 h-10 rounded-[8px] flex items-center justify-center text-[#fffff0] hover:bg-[#cf302b] transition-colors duration-300 ease-in-out active:scale-95 cursor-pointer"
            >
              <span className="relative w-5 h-4 block" aria-hidden="true">
                <span
                  className={`absolute left-0 top-0 block h-[2px] w-5 rounded-full bg-current transition-all duration-300 ease-in-out origin-center ${
                    mobileOpen ? 'translate-y-[7px] rotate-45 bg-[#ffcc33]' : ''
                  }`}
                />
                <span
                  className={`absolute left-0 top-[7px] block h-[2px] w-5 rounded-full bg-current transition-all duration-300 ease-in-out ${
                    mobileOpen ? 'opacity-0 scale-x-0' : 'opacity-100 scale-x-100'
                  }`}
                />
                <span
                  className={`absolute left-0 bottom-0 block h-[2px] w-5 rounded-full bg-current transition-all duration-300 ease-in-out origin-center ${
                    mobileOpen ? '-translate-y-[7px] -rotate-45 bg-[#ffcc33]' : ''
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
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={isDark}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="px-3 py-[15px] text-[#ffcc33] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors duration-300 ease-in-out cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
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
            <div className="bg-[#172444] border-t border-[#fffff0]/15 px-4 py-3 space-y-1">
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
    </div>
  );
}
