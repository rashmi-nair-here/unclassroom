import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SUBMIT_GUIDELINES, UNCLASSROOM_LINKS } from '../data/unclassroomContent';
import type { AppRoute, StudioToolId } from '../types/studio';

interface SubmitPageProps {
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
}

export function SubmitPage({ onNavigate }: SubmitPageProps) {
  const [openId, setOpenId] = useState<string | null>('originality');

  const toggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <main className="w-full pt-[28px] pb-10 px-[1.5rem] md:px-[2.5rem]">
      <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] text-center mb-8">
        Submit to Unclassroom
      </h1>

      {/* Top Two-Column Intro */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-12">
        <div className="space-y-4">
          <h2 className="font-display text-2xl text-[#cf302b] text-center uc-heading-hover">
            Why Us?
          </h2>
          <p className="text-base leading-relaxed text-[#141414]">
            We help youth get their creative works published and for their voice to be heard throughout the world, no matter where they’re from. In addition to this, we’re forming a community of young people who are passionate about creating a positive impact on the world!
          </p>
          <p className="text-center text-2xl text-[#172444] py-2" aria-hidden="true">
            ────୨ৎ────
          </p>
          <h2 className="font-display text-2xl text-[#cf302b] text-center uc-heading-hover">
            Submission Guidelines
          </h2>
          <p className="text-base leading-relaxed text-[#141414]">
            Use the dropdowns below to explore different aspects of our submission guidelines. Please ensure that your submission adheres to all the guidelines mentioned below! Our editorial team checks all submissions to ensure that they abide by these rules. Your support and contributions help keep Unclassroom running.
          </p>
        </div>

        <div className="space-y-5">
          <h2 className="font-display text-2xl text-[#cf302b] text-center uc-heading-hover">
            What We Look For
          </h2>
          <div>
            <h3 className="font-sans font-bold text-lg text-[#00165f] text-center mb-2">
              <a
                href={UNCLASSROOM_LINKS.submitForm}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#cf302b]"
              >
                General
              </a>
            </h3>
            <p className="text-base leading-relaxed text-[#141414]">
              Our general submissions are open all year-round. We expect submissions to be original and creative, and to tell a story from your life that helped you learn something. Your piece should convey reflection and learning, and encourage users to incorporate these lessons into their lives. If you&apos;re interested in submitting, read the guidelines below and click{' '}
              <a
                href={UNCLASSROOM_LINKS.submitForm}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#00165f] underline hover:text-[#cf302b]"
              >
                here
              </a>{' '}
              to submit!
            </p>
          </div>
          <div>
            <h3 className="font-sans font-bold text-lg text-[#00165f] text-center mb-2">
              Theme-Based
            </h3>
            <p className="text-base leading-relaxed text-[#141414]">
              Our theme-based submissions are open three times a year. In addition to being original, creative, and reflective in nature, we also expect theme-based submissions to effectively capture the theme and contribute to fostering a sense of community and open-mindedness.
            </p>
          </div>
        </div>
      </div>

      {/* Navy / Yellow Accordions matching Unclassroom submit.css */}
      <div className="rounded-[15px] overflow-hidden bg-[#00165f] text-[#fffff0] shadow-sm">
        {SUBMIT_GUIDELINES.map((section) => {
          const isOpen = openId === section.id;
          return (
            <div key={section.id}>
              <button
                type="button"
                onClick={() => toggle(section.id)}
                aria-expanded={isOpen}
                className="w-full px-6 sm:px-8 py-5 flex items-center justify-between gap-4 text-left hover:bg-[#cf302b] transition-colors duration-300 ease-in-out cursor-pointer"
              >
                <span className="font-display text-lg sm:text-xl text-[#ffcc33]">
                  {section.title}
                </span>
                <ChevronDown
                  className={`w-6 h-6 text-[#ffcc33] shrink-0 transition-transform duration-300 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div className="px-6 sm:px-8 pb-6 pt-1 text-sm sm:text-base leading-relaxed text-[#fffff0]/95 space-y-4">
                  {section.content.kind === 'paragraphs' &&
                    section.content.paragraphs.map((p, idx) => (
                      <p key={idx} className="m-0">
                        {p}
                      </p>
                    ))}

                  {section.content.kind === 'list' && (
                    <>
                      <p className="m-0">{section.content.intro}</p>
                      <ul className="list-disc pl-6 space-y-1.5">
                        {section.content.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                      {section.content.outro && <p className="m-0">{section.content.outro}</p>}
                    </>
                  )}

                  {section.content.kind === 'formatting' && (
                    <div className="space-y-5">
                      <div>
                        <h3 className="font-bold text-lg text-[#ffcc33] mb-2">
                          Written submissions
                        </h3>
                        <p className="font-semibold mb-1">Poetry</p>
                        <ul className="list-disc pl-6 space-y-1 mb-3">
                          <li>Limit: none</li>
                          <li>Recommended: 10 stanzas or less</li>
                          <li>Recommended: 5–7 lines per stanza</li>
                        </ul>
                        <p className="font-semibold mb-1">
                          Short prose (stories, flash fiction, blogs, personal essays, articles)
                        </p>
                        <ul className="list-disc pl-6 space-y-1 mb-3">
                          <li>Limit: 300 – 1,000 words</li>
                          <li>
                            Recommended: clear formatting (e.g. headers, sub-headers, paragraphs, line breaks)
                          </li>
                        </ul>
                        <p className="m-0">
                          Your work must be submitted in one of these file formats: DOC/DOCX (.doc, .docx), PDF (.pdf), RTF (.rtf), or ODT (.odt). All letters, words, and phrases must be clearly legible. You can include images within your written work and credit the original author(s) if they are not your own.
                        </p>
                      </div>

                      <div>
                        <h3 className="font-bold text-lg text-[#ffcc33] mb-2">
                          Visual submissions
                        </h3>
                        <p className="m-0">
                          Submit a high-quality image in either JPEG (.jpeg) or PNG (.png) format. Include a short title (1–7 words) and a 100–150 word description.
                        </p>
                      </div>

                      <div>
                        <h3 className="font-bold text-lg text-[#ffcc33] mb-2">
                          Audio submissions
                        </h3>
                        <p className="m-0">
                          Submit a high-quality audio file in MP3 (.mp3) or WAV (.wav) format with clear audio, a short title (1–7 words), and a 100–150 word description.
                        </p>
                      </div>

                      <div>
                        <h3 className="font-bold text-lg text-[#ffcc33] mb-2">
                          Audio-visual submissions
                        </h3>
                        <p className="m-0">
                          Submit a high-quality video file in MP4 (.mp4) or AVI (.avi) format with clearly audible speech and visible visuals.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Interactive Studio CTA */}
      <div className="mt-12 uc-card p-8 text-center">
        <h2 className="font-display text-2xl text-[#cf302b]">
          Want to contribute in under two minutes?
        </h2>
        <p className="text-sm sm:text-base text-[#172444] mt-2 max-w-2xl mx-auto">
          Drop a question in the Question Jar, record a 30–60 second voice note in the Booth, or weigh in on the Agreement Slider.
        </p>
        <div className="mt-6 max-w-xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={UNCLASSROOM_LINKS.submitForm}
            target="_blank"
            rel="noopener noreferrer"
            className="uc-btn w-full inline-flex items-center justify-center px-6 py-3 text-sm"
          >
            Open Submission Form
          </a>
          <button
            type="button"
            onClick={() => onNavigate('studio', 'stance')}
            className="uc-btn-red w-full inline-flex items-center justify-center px-6 py-3 text-sm cursor-pointer"
          >
            Go to Interactive Studio
          </button>
        </div>
      </div>
    </main>
  );
}
