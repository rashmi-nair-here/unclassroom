import React, { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { useTheme } from '../lib/theme';
import type { AppRoute, StudioToolId } from '../types/studio';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
  calloutText?: string;
}

export function Header({ route, onNavigate, calloutText }: HeaderProps) {
  const { user, isStaff, signIn, logOut } = useStudio();
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; route: AppRoute; tool?: StudioToolId }[] = [
    { label: 'Home', route: 'home' },
    { label: 'Read', route: 'read' },
    { label: 'Magazines', route: 'magazines' },
    { label: 'Submit', route: 'submit' },
    { label: 'About', route: 'about' },
    { label: 'Studio', route: 'studio', tool: 'stance' },
    ...(isStaff ? [{ label: 'Moderate', route: 'admin' as AppRoute }] : []),
  ];

  const handleNav = (target: AppRoute, tool?: StudioToolId) => {
    setMobileOpen(false);
    onNavigate(target, tool);
  };

  return (
    <div className="sticky top-0 z-40">
      <nav aria-label="Primary navigation" className="bg-[#00165f] text-[#fffff0]">
        <div className="w-full px-4 md:px-0 flex items-center justify-between md:justify-center relative">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="md:hidden font-display text-base text-[#ffcc33] py-3 cursor-pointer whitespace-nowrap"
          >
            Unclassroom
          </button>

          <ul className="hidden md:flex items-center justify-center gap-0 list-none m-0 p-0">
            {navItems.map((item) => {
              const active =
                route === item.route || (item.route === 'studio' && route === 'prompts');
              return (
                <li key={item.label} className="m-0 p-0 flex">
                  <button
                    type="button"
                    onClick={() => handleNav(item.route, item.tool)}
                    className={`px-4 py-[14px] text-[15px] leading-tight font-sans transition-colors duration-300 cursor-pointer whitespace-nowrap ${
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

          <div className="hidden md:flex items-center gap-0 md:absolute md:right-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="px-3 py-[15px] text-[#ffcc33] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors cursor-pointer"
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
                onClick={() => void logOut()}
                className="px-4 py-[14px] text-[14px] leading-tight font-medium text-[#fffff0] hover:bg-[#cf302b] hover:text-[#ffcc33] transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signIn()}
                className="px-4 py-[14px] text-[14px] leading-tight font-semibold bg-[#ffcc33] text-[#141414] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign in
              </button>
            )}
          </div>

          <div className="flex md:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              className="p-2 rounded-[8px] text-[#ffcc33] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors cursor-pointer"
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
              className="p-2 text-[#fffff0] hover:text-[#ffcc33] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-[#172444] border-t border-[#fffff0]/15 px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const active =
                route === item.route || (item.route === 'studio' && route === 'prompts');
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNav(item.route, item.tool)}
                  className={`block w-full text-left px-3 py-2.5 rounded-[8px] text-sm font-medium cursor-pointer ${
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
                  onClick={() => {
                    setMobileOpen(false);
                    void logOut();
                  }}
                  className="w-full py-2.5 text-sm font-semibold rounded-[8px] bg-[#fffff0]/15 text-[#fffff0] cursor-pointer"
                >
                  Sign out ({user.displayName?.split(' ')[0] || 'Reader'})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signIn();
                  }}
                  className="w-full py-2.5 text-sm font-semibold rounded-[8px] bg-[#ffcc33] text-[#141414] cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        )}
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
