import React from 'react';
import { ArrowRight, LogIn, LogOut } from 'lucide-react';

interface SignedOutPageProps {
  onSignIn: () => Promise<boolean>;
  onGoHome: () => void;
}

export function SignedOutPage({ onSignIn, onGoHome }: SignedOutPageProps) {
  return (
    <main className="max-w-[1200px] mx-auto px-6 py-16 sm:py-24 flex items-center justify-center">
      <section className="uc-card w-full max-w-lg p-8 sm:p-12 text-center space-y-6 animate-popup-in">
        <div className="w-16 h-16 mx-auto rounded-[14px] bg-[#00165f] text-[#ffcc33] flex items-center justify-center">
          <LogOut className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-3">
          <h1 className="font-display text-3xl sm:text-4xl text-[#cf302b] m-0">
            You&apos;re signed out
          </h1>
          <p className="text-sm sm:text-base text-[#172444] leading-relaxed m-0">
            Thanks for spending time on Unclassroom. You can keep reading anytime, or sign back in whenever you&apos;re ready to submit or manage your work.
          </p>
        </div>

        <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="uc-btn w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            Sign back in
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="uc-btn-red w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm cursor-pointer"
          >
            Keep browsing
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </main>
  );
}
