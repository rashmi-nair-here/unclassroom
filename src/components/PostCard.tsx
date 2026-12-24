import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import { getRatingTier, getSavedArticleRating, TierIcon } from './ArticleRating';
import { getReadingTime, type UnclassroomPost } from '../data/unclassroomContent';

interface PostCardProps {
  post: UnclassroomPost;
  onOpen: (slug: string) => void;
  compact?: boolean;
}

export function PostCard({ post, onOpen, compact = false }: PostCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const readingTime = getReadingTime(post);
  const savedTier = getRatingTier(getSavedArticleRating(post.slug));

  return (
    <article className="uc-card p-[24px] flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap justify-center gap-4">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="bg-[#00165f] text-[#fffff0] px-[9px] py-[7px] rounded-[5px] text-[14px] font-semibold leading-none"
            >
              {tag}
            </span>
          ))}
        </div>

        {!compact && (
          <p className="flex items-center justify-center flex-wrap gap-x-2 gap-y-1 text-center italic text-sm text-[#172444] mt-4 mb-0">
            <span>{post.formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 not-italic font-medium text-[#00165f]">
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {readingTime.label}
            </span>
          </p>
        )}

        <h2
          className={`text-center font-sans font-bold text-[#00165f] leading-snug ${
            compact ? 'text-[1.45rem] mt-5 mb-4' : 'text-[1.35rem] mt-3 mb-4 text-[#cf302b]'
          }`}
        >
          {post.title}
        </h2>

        <div className="flex items-center justify-start gap-[10px]">
          {!imgFailed ? (
            <img
              src={post.authorAvatar}
              alt={post.author}
              onError={() => setImgFailed(true)}
              className="w-[50px] h-[50px] rounded-full object-cover shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-[50px] h-[50px] rounded-full bg-[#00165f] text-[#ffcc33] flex items-center justify-center font-bold text-sm shrink-0"
            >
              {post.initials}
            </div>
          )}
          <p className="text-[15px] font-normal text-[#141414] m-0">{post.author}</p>
        </div>

        {!compact && (
          <p className="text-sm text-[#172444] italic leading-relaxed mt-4 mb-0">
            {post.summary}
          </p>
        )}

        {!compact && savedTier && (
          <div className="mt-3.5 flex justify-start">
            <span
              style={{
                backgroundColor: savedTier.activeBg,
                borderColor: savedTier.activeBorder,
                color: savedTier.activeText,
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border text-xs font-semibold ${
                savedTier.value !== 5 ? 'uc-fixed-light' : ''
              }`}
            >
              <TierIcon icon={savedTier.icon} className="w-3.5 h-3.5" />
              <span>Your verdict: {savedTier.label}</span>
            </span>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onOpen(post.slug)}
        className="uc-btn w-full py-[14px] px-[16px] text-[16px] cursor-pointer mt-4"
      >
        Read More
      </button>
    </article>
  );
}
