import React from 'react';
import { UNCLASSROOM_LINKS } from '../data/unclassroomContent';
import type { AppRoute, StudioToolId } from '../types/studio';

interface FooterProps {
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
  onOpenJar: () => void;
}

export function Footer({ onNavigate, onOpenJar }: FooterProps) {
  return (
    <footer className="bg-[#00165f] text-[#fffff0] mt-20">
      <div className="max-w-[1200px] mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <p className="font-display text-xl text-[#ffcc33]">Unclassroom</p>
          <p className="text-sm text-[#fffff0]/85 mt-2 leading-relaxed max-w-sm">
            A youth magazine for the lessons that don&apos;t belong in a textbook — promoting reflection, open-mindedness, and creativity.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold text-[#ffcc33] uppercase tracking-wider mb-3">
            Explore
          </h3>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('read')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Read
            </button>
            <button
              type="button"
              onClick={() => onNavigate('magazines')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Magazines
            </button>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Submit
            </button>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              About
            </button>
          </div>

          <h3 className="text-sm font-bold text-[#ffcc33] uppercase tracking-wider mt-6 mb-3">
            Interactive Studio
          </h3>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('studio', 'stance')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Agreement Slider
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio', 'booth')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Voice &amp; Video Booth
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio', 'prompts')}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Prompt Bank
            </button>
            <button
              type="button"
              onClick={onOpenJar}
              className="text-[#fffff0]/90 hover:text-[#ffcc33] cursor-pointer"
            >
              Question Jar
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-[#ffcc33] uppercase tracking-wider mb-3">
            Connect
          </h3>
          <ul className="space-y-2 text-sm text-[#fffff0]/90">
            <li>
              <a
                href={UNCLASSROOM_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#ffcc33] underline decoration-[#fffff0]/30 underline-offset-4"
              >
                Instagram (@unclassroom)
              </a>
            </li>
            <li>
              <a
                href={UNCLASSROOM_LINKS.discord}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#ffcc33] underline decoration-[#fffff0]/30 underline-offset-4"
              >
                Join our Discord server
              </a>
            </li>
            <li>
              <a
                href={UNCLASSROOM_LINKS.email}
                className="hover:text-[#ffcc33] underline decoration-[#fffff0]/30 underline-offset-4"
              >
                {UNCLASSROOM_LINKS.emailDisplay}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="bg-[#141414] py-4 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#fffff0]/80">
          <span>© {new Date().getFullYear()} Unclassroom</span>
          <span>All reader contributions are reviewed before publishing.</span>
        </div>
      </div>
    </footer>
  );
}
