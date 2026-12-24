import React, { useMemo, useState } from 'react';
import { ArrowLeft, Clock, Search } from 'lucide-react';
import { PostCard } from '../components/PostCard';
import { ShareBar } from '../components/ShareBar';
import { ArticleRating } from '../components/ArticleRating';
import {
  getReadingTime,
  UNCLASSROOM_POSTS,
  type UnclassroomPost,
} from '../data/unclassroomContent';

interface ReadPageProps {
  activeSlug: string | null;
  onSelectPost: (slug: string | null) => void;
}

const POSTS_STEP = 3;

function ArticleReader({
  post,
  onBack,
}: {
  post: UnclassroomPost;
  onBack: () => void;
}) {
  const readingTime = getReadingTime(post);

  return (
    <article className="max-w-[1100px] mx-auto px-6 py-10">
      <button
        type="button"
        onClick={onBack}
        className="uc-btn w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to All Posts
      </button>

      <header className="text-center mb-10">
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[#cf302b] leading-tight">
          {post.title}
        </h1>
        <h2 className="font-sans font-bold text-lg sm:text-xl text-[#00165f] mt-3">
          Written by {post.author} | {post.formattedDate}
        </h2>
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#172444]">
          <Clock className="w-4 h-4 text-[#00165f]" aria-hidden="true" />
          <span>{readingTime.label}</span>
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="bg-[#00165f] text-[#fffff0] px-2.5 py-1 rounded-[5px] text-xs font-semibold"
            >
              {tag}
            </span>
          ))}
        </div>
      </header>

      {/* Poetry layout */}
      {post.type === 'poetry' && post.stanzas && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          {post.heroImage && (
            <figure className="text-center lg:sticky lg:top-28">
              <img
                src={post.heroImage.src}
                alt={post.heroImage.alt}
                className="w-full max-w-[460px] mx-auto rounded-[25px] shadow-sm"
              />
              <figcaption className="mt-3 text-xs text-[#141414]">
                Image by{' '}
                <a
                  href={post.heroImage.creditUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#cf302b]"
                >
                  {post.heroImage.creditAuthor}
                </a>{' '}
                from{' '}
                <a
                  href={post.heroImage.creditPlatformUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#cf302b]"
                >
                  {post.heroImage.creditPlatform}
                </a>
              </figcaption>
            </figure>
          )}
          <div className="space-y-6 text-center text-base sm:text-lg leading-relaxed text-[#141414]">
            {post.stanzas.map((stanza, idx) => (
              <p key={idx} className="m-0">
                {stanza.map((line, lineIdx) => (
                  <React.Fragment key={lineIdx}>
                    {line}
                    {lineIdx < stanza.length - 1 && <br />}
                  </React.Fragment>
                ))}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Standard Blog layout */}
      {post.type === 'blog' && post.paragraphs && (
        <div className="max-w-3xl mx-auto">
          {post.heroImage && (
            <figure className="text-center mb-8">
              <img
                src={post.heroImage.src}
                alt={post.heroImage.alt}
                className="w-full rounded-[20px] shadow-sm"
              />
              <figcaption className="mt-2.5 text-xs text-[#141414]">
                Image by{' '}
                <a
                  href={post.heroImage.creditUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#cf302b]"
                >
                  {post.heroImage.creditAuthor}
                </a>{' '}
                from{' '}
                <a
                  href={post.heroImage.creditPlatformUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#cf302b]"
                >
                  {post.heroImage.creditPlatform}
                </a>
              </figcaption>
            </figure>
          )}
          <div className="space-y-5 text-base sm:text-[17px] leading-[1.8] text-[#141414]">
            {post.paragraphs.map((para, idx) => (
              <p key={idx} className="m-0">
                {para}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Visual Blog layout (Be Yourself In 3 Easy Steps) */}
      {post.type === 'visual-blog' && post.visualBlog && (
        <div className="space-y-8 text-base leading-relaxed text-[#141414]">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-9 space-y-4">
              <h3 className="font-sans font-bold text-xl sm:text-2xl text-[#00165f]">
                {post.visualBlog.openingQuote}
              </h3>
              {post.visualBlog.introParagraphs.map((p, i) => (
                <p key={i} className="m-0">
                  {p}
                </p>
              ))}
            </div>
            <div className="md:col-span-3 flex justify-center">
              <img
                src={post.visualBlog.imageOne.src}
                alt={post.visualBlog.imageOne.alt}
                className="w-40 rounded-[15px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <p className="m-0">{post.visualBlog.rowTwo.left}</p>
            <img
              src={post.visualBlog.rowTwo.centerImage.src}
              alt={post.visualBlog.rowTwo.centerImage.alt}
              className="w-full max-w-[260px] mx-auto rounded-[15px]"
            />
            <p className="m-0">{post.visualBlog.rowTwo.right}</p>
          </div>

          <hr className="uc-hr" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-4 text-center">
              <img
                src={post.visualBlog.rowThree.leftImage.src}
                alt={post.visualBlog.rowThree.leftImage.alt}
                className="w-56 mx-auto rounded-[15px]"
              />
              <p className="m-0">{post.visualBlog.rowThree.leftText}</p>
            </div>
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <p className="sm:col-span-7 m-0">{post.visualBlog.rowThree.rightText}</p>
                <img
                  src={post.visualBlog.rowThree.rightSmallImage.src}
                  alt={post.visualBlog.rowThree.rightSmallImage.alt}
                  className="sm:col-span-5 w-44 mx-auto rounded-[15px]"
                />
              </div>
              <img
                src={post.visualBlog.rowThree.rightWideImage.src}
                alt={post.visualBlog.rowThree.rightWideImage.alt}
                className="w-full max-w-md mx-auto rounded-[15px]"
              />
            </div>
          </div>

          <hr className="uc-hr" />

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 flex justify-center">
              <img
                src={post.visualBlog.rowFour.image.src}
                alt={post.visualBlog.rowFour.image.alt}
                className="w-64 rounded-[15px]"
              />
            </div>
            <p className="md:col-span-7 m-0">{post.visualBlog.rowFour.text}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <p className="m-0">{post.visualBlog.rowFive.leftText}</p>
            <img
              src={post.visualBlog.rowFive.centerImage.src}
              alt={post.visualBlog.rowFive.centerImage.alt}
              className="w-full max-w-[300px] mx-auto rounded-[15px]"
            />
            <p className="m-0">{post.visualBlog.rowFive.rightText}</p>
          </div>

          <hr className="uc-hr" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center text-center">
            <div className="space-y-4">
              <img
                src={post.visualBlog.rowSix.leftImage.src}
                alt={post.visualBlog.rowSix.leftImage.alt}
                className="w-full max-w-sm mx-auto rounded-[15px]"
              />
              <p className="m-0">{post.visualBlog.rowSix.leftText}</p>
              <h3 className="font-sans font-bold text-lg text-[#00165f]">
                {post.visualBlog.rowSix.leftQuote}
              </h3>
            </div>
            <div className="space-y-4">
              <img
                src={post.visualBlog.rowSix.rightImage.src}
                alt={post.visualBlog.rowSix.rightImage.alt}
                className="w-52 mx-auto rounded-[15px]"
              />
              <p className="m-0">{post.visualBlog.rowSix.rightText}</p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-12 space-y-8 text-center">
        <ArticleRating slug={post.slug} title={post.title} />
        <div className="pt-2">
          <ShareBar
            title={post.title}
            author={post.author}
            slug={post.slug}
            tags={post.tags}
            summary={post.summary}
            label="Enjoyed this piece? Share it"
          />
        </div>
      </div>
    </article>
  );
}

export function ReadPage({ activeSlug, onSelectPost }: ReadPageProps) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(POSTS_STEP);

  const selectedPost = activeSlug
    ? UNCLASSROOM_POSTS.find((p) => p.slug === activeSlug) ?? null
    : null;

  const sortedPosts = useMemo(
    () => [...UNCLASSROOM_POSTS].sort((a, b) => b.date.localeCompare(a.date)),
    []
  );

  const filteredPosts = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return sortedPosts;
    return sortedPosts.filter((post) =>
      [post.title, post.summary, post.author, post.tags.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }, [sortedPosts, query]);

  if (selectedPost) {
    return <ArticleReader post={selectedPost} onBack={() => onSelectPost(null)} />;
  }

  const visiblePosts = filteredPosts.slice(0, limit);

  return (
    <main className="w-full pt-[24px] pb-8">
      <h1 className="font-display text-[2rem] sm:text-[2.25rem] text-[#cf302b] text-center mt-2 mb-5">
        Recent Posts
      </h1>

      <div className="w-[96%] mx-auto mb-4 relative">
        <Search
          className="w-4 h-4 text-[#172444] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(POSTS_STEP);
          }}
          placeholder="Enter an article's title or an author's name..."
          aria-label="Search posts"
          className="w-full bg-transparent pl-10 pr-4 py-[10px] rounded-[10px] border-2 border-[#141414] font-sans text-sm sm:text-base text-[#141414] placeholder:text-[#141414]/60"
        />
      </div>

      {filteredPosts.length === 0 ? (
        <div className="text-center py-12 uc-card max-w-xl mx-auto p-8 mt-6">
          <h2 className="font-sans font-bold text-xl text-[#00165f]">
            No results found for &ldquo;{query}&rdquo;
          </h2>
          <p className="text-sm text-[#141414] mt-2">
            Please make sure your words are spelled correctly, or use more/fewer keywords.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[24px] p-[24px]">
            {visiblePosts.map((post) => (
              <PostCard key={post.slug} post={post} onOpen={(slug) => onSelectPost(slug)} />
            ))}
          </div>

          {limit < filteredPosts.length && (
            <div className="text-center mt-4 mb-8 px-[24px]">
              <button
                type="button"
                onClick={() => setLimit((prev) => prev + POSTS_STEP)}
                className="uc-btn w-full max-w-md mx-auto py-[14px] px-[16px] text-base cursor-pointer"
              >
                Load More Posts
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
