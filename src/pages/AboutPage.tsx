import React, { useEffect, useState } from 'react';
import {
  ABOUT_VALUES,
  UNCLASSROOM_LINKS,
  UNCLASSROOM_QUOTES,
} from '../data/unclassroomContent';

export function AboutPage() {
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const current = UNCLASSROOM_QUOTES[quoteIdx];
    const delay = !isDeleting && charIdx === current.length ? 1400 : isDeleting ? 30 : 55;

    const timer = window.setTimeout(() => {
      if (!isDeleting) {
        if (charIdx < current.length) {
          setCharIdx((c) => c + 1);
        } else {
          setIsDeleting(true);
        }
      } else {
        if (charIdx > 0) {
          setCharIdx((c) => c - 1);
        } else {
          setIsDeleting(false);
          setQuoteIdx((idx) => (idx + 1) % UNCLASSROOM_QUOTES.length);
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [quoteIdx, charIdx, isDeleting]);

  const typedQuote = UNCLASSROOM_QUOTES[quoteIdx].slice(0, charIdx);

  return (
    <main className="w-full pt-[28px] pb-12 px-[2rem]">
      <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] text-center">
        About Unclassroom
      </h1>

      <h2
        aria-live="polite"
        className="font-sans font-bold italic text-lg sm:text-xl text-[#00165f] text-center mt-4 min-h-[2rem]"
      >
        {typedQuote}
        <span aria-hidden="true" className="text-[#cf302b] animate-pulse">
          |
        </span>
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mt-8">
        <section className="space-y-4">
          <h1 className="font-display text-2xl sm:text-3xl text-[#cf302b] uc-heading-hover inline-block">
            Who Are We?
          </h1>
          <p className="text-base leading-relaxed text-[#141414]">
            Unclassroom is a digital platform where young people can document learning experiences that occur outside the classroom. We don’t just learn about the world around us from school; learning is all around us. Unclassroom seeks to celebrate this by encouraging youth to submit creative works that reflect on life lessons shaped by their environments, relationships, identities, and challenges.
          </p>

          <h1 className="font-display text-2xl sm:text-3xl text-[#cf302b] pt-4 uc-heading-hover inline-block">
            Vision &amp; Mission
          </h1>
          <p className="text-base leading-relaxed text-[#141414]">
            <span className="font-extrabold text-[#cf302b]">Vision: </span>
            to empower youth to become agents of change through creative expression, and promote learning without walls.
          </p>
          <p className="text-base leading-relaxed text-[#141414]">
            <span className="font-extrabold text-[#cf302b]">Mission: </span>
            to build a global, youth-led platform that amplifies creative expression, learning through storytelling, and critical thought, empowering young people to embrace their life experiences through storytelling, art, dialogue, and collaboration.
          </p>
        </section>

        <section className="space-y-4">
          <h1 className="font-display text-2xl sm:text-3xl text-[#cf302b] uc-heading-hover inline-block">
            Goals &amp; Aims
          </h1>
          <p className="text-base leading-relaxed text-[#141414]">
            We aim to create learning environments in places outside of school by displaying diverse, authentic stories, proving that learning happens everywhere. Unclassroom aims to support SDG 4 (Quality Education) through holistic education, help youth to find their voice, build empathy &amp; creativity within teens, as well as develop a network of teens with a passion for change-making by using their voice.
          </p>

          <h1 className="font-display text-2xl sm:text-3xl text-[#cf302b] pt-4 uc-heading-hover inline-block">
            Values
          </h1>
          <ul className="grid grid-cols-2 gap-2.5 pt-1">
            {ABOUT_VALUES.map((value) => (
              <li
                key={value}
                className="uc-card px-4 py-2.5 text-sm font-semibold text-[#00165f]"
              >
                {value}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <hr className="uc-hr" />

      <section className="text-center space-y-3 py-4">
        <h1 className="font-display text-3xl sm:text-4xl text-[#cf302b] mb-4">
          Contact Us
        </h1>
        <h2 className="font-sans font-bold text-xl text-[#00165f]">
          Follow our{' '}
          <a
            href={UNCLASSROOM_LINKS.instagram}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#cf302b] underline hover:text-[#00165f]"
          >
            Instagram
          </a>
        </h2>
        <h2 className="font-sans font-bold text-xl text-[#00165f]">
          Join our{' '}
          <a
            href={UNCLASSROOM_LINKS.discord}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#cf302b] underline hover:text-[#00165f]"
          >
            Discord server
          </a>
        </h2>
        <h2 className="font-sans font-bold text-xl text-[#00165f]">
          Email us at{' '}
          <a
            href={UNCLASSROOM_LINKS.email}
            className="text-[#cf302b] underline hover:text-[#00165f]"
          >
            {UNCLASSROOM_LINKS.emailDisplay}
          </a>
        </h2>
      </section>
    </main>
  );
}
