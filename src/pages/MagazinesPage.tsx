import React from 'react';
import { UNCLASSROOM_LINKS } from '../data/unclassroomContent';
import type { AppRoute, StudioToolId } from '../types/studio';

interface MagazinesPageProps {
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
}

export function MagazinesPage({ onNavigate }: MagazinesPageProps) {
  return (
    <main className="w-full pt-[24px] pb-10">
      <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] text-center mt-2 mb-8">
        Magazines
      </h1>

      <h2 className="font-sans font-bold text-[1.5rem] text-[#00165f] text-center mb-4">
        Issue 1: &ldquo;Things I Can&apos;t Google&rdquo;
      </h2>
      <div className="w-[92%] md:w-[80%] mx-auto">
        <iframe
          title="Unclassroom Issue 1: Things I Can't Google"
          allowFullScreen
          allow="clipboard-write"
          scrolling="no"
          src={UNCLASSROOM_LINKS.issueOneFlipbook}
          className="w-full h-[451px] border border-gray-300 dark:border-[#fffff0]/20 block bg-white"
        />
      </div>

      <div className="mt-10 text-center px-6">
        <p className="text-sm text-[#172444] mb-4">
          Want to help shape Issue 2? Share a question, voice note, or creative work with us.
        </p>
        <div className="max-w-xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('submit')}
            className="uc-btn w-full px-6 py-3 text-sm cursor-pointer"
          >
            Read Submission Guidelines
          </button>
          <button
            type="button"
            onClick={() => onNavigate('studio', 'stance')}
            className="uc-btn-red w-full px-6 py-3 text-sm cursor-pointer"
          >
            Visit Interactive Studio
          </button>
        </div>
      </div>
    </main>
  );
}
