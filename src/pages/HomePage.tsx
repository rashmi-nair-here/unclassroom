import React from 'react';
import { Mic, SlidersHorizontal, Sparkles, ArrowRight } from 'lucide-react';
import { PostCard } from '../components/PostCard';
import { QuestionJar } from '../components/studio/QuestionJar';
import { UNCLASSROOM_LINKS, UNCLASSROOM_POSTS } from '../data/unclassroomContent';
import type { AppRoute, StudioToolId } from '../types/studio';

interface HomePageProps {
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
  onOpenPost: (slug: string) => void;
}

const FEATURED_ORDER = [
  'be-yourself-in-3-easy-steps',
  'when-the-questions-stay',
  'things-you-and-i-cant-google',
];

const MARQUEE_PHRASE = 'Explore Works · Create Freely · Get Published · ';

export function HomePage({ onNavigate, onOpenPost }: HomePageProps) {

  const featuredPosts = FEATURED_ORDER.map((slug) =>
    UNCLASSROOM_POSTS.find((p) => p.slug === slug)
  ).filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <main className="w-full pb-6">
      {/* Unclassroom Hero — matches original spacing and proportions */}
      <section className="pt-[24px] text-center w-full">
        <h1 className="font-display text-[2.1rem] sm:text-[2.35rem] leading-[1.3] text-[#141414] m-0">
          Welcome to
          <br />
          <span className="text-[#cf302b]">Unclassroom</span>
        </h1>

        {/* Scrolling Subheader — clean ivory background, full viewport width */}
        <div
          aria-label="Explore Works, Create Freely, Get Published"
          className="w-full overflow-hidden mt-[38px] mb-[26px]"
        >
          <div className="uc-marquee-track font-sans font-bold text-[1.4rem] sm:text-[1.5rem] text-[#00165f]">
            <span className="pr-2">{MARQUEE_PHRASE.repeat(9)}</span>
            <span aria-hidden="true" className="pr-2">
              {MARQUEE_PHRASE.repeat(9)}
            </span>
          </div>
        </div>

        <h2 className="font-sans font-bold text-[1.35rem] sm:text-[1.5rem] text-[#00165f] px-4 m-0">
          A magazine for the lessons that don&apos;t belong in a textbook.
        </h2>
        <p className="text-center italic text-[15px] text-[#141414] mt-[16px] mb-0 px-4">
          Unclassroom is a youth magazine that aims to promote reflection, open-mindedness, and creativity.
        </p>
      </section>

      <hr className="uc-hr !my-[28px]" />

      {/* Featured Work — full-width edge-to-edge matching original padding: 1.5rem */}
      <section className="w-full">
        <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] text-center m-0 mb-[16px]">
          Featured Work
        </h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[24px] px-[24px] pt-[12px] pb-[24px]">
          {featuredPosts.map((post) => (
            <PostCard key={post.slug} post={post} onOpen={onOpenPost} compact />
          ))}
        </div>
      </section>

      <hr className="uc-hr" />

      {/* Question Jar — full interactive experience directly on Home */}
      <section id="question-jar" className="w-full max-w-[1200px] mx-auto px-[24px] py-[8px] scroll-mt-24">
        <div className="text-center mb-[28px]">
          <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] m-0">
            Question Jar
          </h1>
          <p className="text-base text-[#172444] mt-3 max-w-2xl mx-auto">
            Browse color-coded sticky notes, draw a question at random, or drop your own for our next issue.
          </p>
        </div>

        <QuestionJar />
      </section>

      <hr className="uc-hr" />

      {/* Interactive Studio Cards — Agreement Slider first */}
      <section className="w-full max-w-[1200px] mx-auto px-[24px] py-[8px]">
        <div className="text-center mb-[24px]">
          <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] m-0">
            Interactive Studio
          </h1>
          <p className="text-base text-[#172444] mt-3 max-w-2xl mx-auto">
            Three more reader-powered spaces for thoughtful debate, voice notes, and creative prompts — reviewed before appearing live.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[24px]">
          <article className="uc-card p-[24px] flex flex-col justify-between gap-4">
            <div>
              <div className="w-11 h-11 rounded-[10px] bg-[#141414] text-[#ffcc33] flex items-center justify-center mb-4">
                <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-sans font-bold text-xl text-[#00165f]">
                01. Agreement Slider
              </h2>
              <p className="text-sm text-[#172444] mt-2 leading-relaxed">
                Skip yes-or-no polls. Place your stance from 0 to 100, then unlock the community bar graph and reader perspectives.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('studio', 'stance')}
              className="uc-btn w-full py-[12px] px-[16px] text-[15px] cursor-pointer inline-flex items-center justify-center gap-2"
            >
              Weigh In
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </article>

          <article className="uc-card p-[24px] flex flex-col justify-between gap-4">
            <div>
              <div className="w-11 h-11 rounded-[10px] bg-[#00165f] text-[#ffcc33] flex items-center justify-center mb-4">
                <Mic className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-sans font-bold text-xl text-[#00165f]">
                02. Voice &amp; Video Booth
              </h2>
              <p className="text-sm text-[#172444] mt-2 leading-relaxed">
                Record a 30 to 60 second audio or video response to our monthly prompt right in your browser.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('studio', 'booth')}
              className="uc-btn w-full py-[12px] px-[16px] text-[15px] cursor-pointer"
            >
              Enter the Booth
            </button>
          </article>

          <article className="uc-card p-[24px] flex flex-col justify-between gap-4">
            <div>
              <div className="w-11 h-11 rounded-[10px] bg-[#cf302b] text-[#ffcc33] flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-sans font-bold text-xl text-[#00165f]">
                03. Prompt Bank
              </h2>
              <p className="text-sm text-[#172444] mt-2 leading-relaxed">
                Flip curated cards by mood, save favorites locally, and send any prompt straight into the Jar or Studio.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('studio', 'prompts')}
              className="uc-btn w-full py-[12px] px-[16px] text-[15px] cursor-pointer"
            >
              Flip a Prompt
            </button>
          </article>
        </div>
      </section>

      <hr className="uc-hr" />

      {/* Read Our First Issue — matches original width: 80% centered */}
      <section className="w-full py-2">
        <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] text-center mt-4 mb-6">
          Read Our First Issue!
        </h1>
        <div className="w-[92%] md:w-[80%] mx-auto mb-8">
          <iframe
            title="Unclassroom Issue 1: Things I Can't Google"
            allowFullScreen
            allow="clipboard-write"
            scrolling="no"
            src={UNCLASSROOM_LINKS.issueOneFlipbook}
            className="w-full h-[451px] border border-gray-300 dark:border-[#fffff0]/20 block bg-white"
          />
        </div>
      </section>
    </main>
  );
}
