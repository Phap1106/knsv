'use client';

import React, { useMemo } from 'react';

interface StreamingTextRevealProps {
  text: string;
  as?: 'h3' | 'p' | 'span';
  className?: string;
  /** Base delay before the first token starts appearing (ms) */
  baseDelayMs?: number;
  /** Stagger interval between consecutive word tokens (ms) */
  stepDelayMs?: number;
  /** Max tokens so long paragraphs still finish streaming crisply */
  maxTokens?: number;
  /** Show a subtle Apple-Intelligence-style streaming pulse cursor at the end */
  showCaret?: boolean;
}

interface StreamToken {
  word: string;
  trailingSpace: string;
}

/**
 * Splits text into layout-preserving word tokens with native text-node whitespace
 * between words so line wrapping & height match plain text 1:1 (zero layout jump)
 * while each word materializes sequentially like silky AI streaming text.
 */
function tokenizeForStreaming(text: string, maxTokens: number): StreamToken[] {
  const clean = text.trim();
  if (!clean) return [];

  const hasSpaces = /\s/.test(clean);
  let rawUnits: string[];

  if (hasSpaces) {
    rawUnits = clean.match(/\S+\s*/g) || [clean];
  } else {
    // CJK languages (Japanese / Chinese) without spaces: chunk by 2 codepoints
    const chars = Array.from(clean);
    rawUnits = [];
    for (let i = 0; i < chars.length; i += 2) {
      rawUnits.push(chars.slice(i, i + 2).join(''));
    }
  }

  let units = rawUnits;
  if (rawUnits.length > maxTokens) {
    const groupSize = Math.ceil(rawUnits.length / maxTokens);
    units = [];
    for (let i = 0; i < rawUnits.length; i += groupSize) {
      units.push(rawUnits.slice(i, i + groupSize).join(''));
    }
  }

  return units.map((u) => {
    const word = u.trimEnd();
    return {
      word,
      trailingSpace: u.slice(word.length),
    };
  });
}

export default function StreamingTextReveal({
  text,
  as: Tag = 'span',
  className = '',
  baseDelayMs = 0,
  stepDelayMs = 28,
  maxTokens = 36,
  showCaret = false,
}: StreamingTextRevealProps) {
  const tokens = useMemo(
    () => tokenizeForStreaming(text, maxTokens),
    [text, maxTokens],
  );

  const totalStreamMs = baseDelayMs + tokens.length * stepDelayMs;

  return (
    <Tag className={className} aria-label={text}>
      {tokens.map((tok, idx) => (
        <React.Fragment key={`${idx}-${tok.word}`}>
          <span
            aria-hidden="true"
            className="lp-stream-token inline-block"
            style={{
              animationDelay: `${baseDelayMs + idx * stepDelayMs}ms`,
            }}
          >
            {tok.word}
          </span>
          {tok.trailingSpace}
        </React.Fragment>
      ))}
      {showCaret && (
        <span
          aria-hidden="true"
          className="lp-stream-caret ml-1 inline-block h-[0.86em] w-[2.5px] translate-y-[0.1em] rounded-full bg-lp-accent align-baseline"
          style={{
            animationDelay: `${baseDelayMs}ms`,
            animationDuration: `${Math.max(700, totalStreamMs + 360)}ms`,
          }}
        />
      )}
    </Tag>
  );
}
