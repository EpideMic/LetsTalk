import { useEffect } from 'react';
import type { Language, ThemePreference } from '../domain/models';

const THEME_COLORS = { light: '#F7F5F0', dark: '#151A18' } as const;

function prefersDark(): boolean {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;
}

/** Applies language and theme to the document (lang attribute, data-theme, theme-color meta). */
export function useDocumentSettings(language: Language, theme: ThemePreference, title: string) {
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = title;
  }, [language, title]);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const resolved = theme === 'system' ? (prefersDark() ? 'dark' : 'light') : theme;
      if (theme === 'system') delete root.dataset.theme;
      else root.dataset.theme = theme;
      root.style.colorScheme = resolved;
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((meta) => meta.setAttribute('content', THEME_COLORS[resolved]));
    };
    apply();
    if (theme !== 'system' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);
}
