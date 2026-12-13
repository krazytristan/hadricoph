'use client';

import { useEffect } from 'react';

const IDLE_HIDE_DELAY_MS = 900;

export function AutoHideScrollbar() {
  useEffect(() => {
    const root = document.documentElement;
    let hideTimer: number | undefined;

    const showScrollbarTemporarily = () => {
      if (!root.classList.contains('is-scrolling')) {
        root.classList.add('is-scrolling');
      }
      if (hideTimer !== undefined) {
        window.clearTimeout(hideTimer);
      }
      hideTimer = window.setTimeout(() => {
        root.classList.remove('is-scrolling');
      }, IDLE_HIDE_DELAY_MS);
    };

    document.addEventListener('scroll', showScrollbarTemporarily, {
      passive: true,
      capture: true,
    });

    return () => {
      document.removeEventListener('scroll', showScrollbarTemporarily, {
        capture: true,
      });
      if (hideTimer !== undefined) {
        window.clearTimeout(hideTimer);
      }
      root.classList.remove('is-scrolling');
    };
  }, []);

  return null;
}
