import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

const UPPER_POOL = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER_POOL = 'abcdefghjkmnpqrstuvwxyz';
const DIGIT_POOL = '0123456789';

function pickMatchedGlyph(targetChar: string): string {
  if (/[A-Z]/.test(targetChar)) {
    return UPPER_POOL[Math.floor(Math.random() * UPPER_POOL.length)];
  }
  if (/[a-z]/.test(targetChar)) {
    return LOWER_POOL[Math.floor(Math.random() * LOWER_POOL.length)];
  }
  if (/[0-9]/.test(targetChar)) {
    return DIGIT_POOL[Math.floor(Math.random() * DIGIT_POOL.length)];
  }
  return targetChar;
}

function isPreserveChar(ch: string): boolean {
  return /\s|[·&.,:;!?/()\-—–]/.test(ch);
}

interface TextScrambleProps {
  text: string;
  durationMs?: number;
  delayMs?: number;
  stepIntervalMs?: number;
  delayFirstRunOnly?: boolean;
  className?: string;
}

export const TextScramble: React.FC<TextScrambleProps> = ({
  text,
  durationMs = 680,
  delayMs = 0,
  stepIntervalMs = 36,
  delayFirstRunOnly = true,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [displayText, setDisplayText] = useState<string>(text);
  const firstRunRef = useRef<boolean>(true);
  const rafRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const cancelTimers = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    cancelTimers();

    if (prefersReducedMotion || !text) {
      setDisplayText(text);
      firstRunRef.current = false;
      return;
    }

    const effectiveDelay = firstRunRef.current || !delayFirstRunOnly ? Math.max(0, delayMs) : 0;
    firstRunRef.current = false;

    const chars = Array.from(text);
    const totalLength = chars.length;
    const safeDuration = Math.max(200, durationMs);
    const safeStep = Math.max(16, stepIntervalMs);

    const startAnimation = () => {
      const startTime = performance.now();
      let lastStepTime = 0;

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const linear = Math.min(1, elapsed / safeDuration);
        // Smooth ease-out progression so characters lock crisply left-to-right
        const eased = 1 - Math.pow(1 - linear, 2);
        const lockedCount = Math.floor(eased * totalLength);

        if (linear >= 1) {
          setDisplayText(text);
          rafRef.current = null;
          return;
        }

        if (now - lastStepTime >= safeStep) {
          lastStepTime = now;
          const next = chars
            .map((ch, idx) => {
              if (idx < lockedCount || isPreserveChar(ch)) {
                return ch;
              }
              return pickMatchedGlyph(ch);
            })
            .join('');
          setDisplayText(next);
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      // Seed initial scrambled state cleanly on start
      setDisplayText(
        chars.map((ch) => (isPreserveChar(ch) ? ch : pickMatchedGlyph(ch))).join('')
      );
      rafRef.current = window.requestAnimationFrame(tick);
    };

    if (effectiveDelay > 0) {
      timeoutRef.current = window.setTimeout(startAnimation, effectiveDelay);
    } else {
      startAnimation();
    }

    return cancelTimers;
  }, [text, durationMs, delayMs, stepIntervalMs, delayFirstRunOnly, prefersReducedMotion, cancelTimers]);

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{prefersReducedMotion ? text : displayText}</span>
    </span>
  );
};
