import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

/** Moves focus to the screen heading when a screen mounts, so screen readers announce it. */
// eslint-disable-next-line react-refresh/only-export-components
export function useFocusOnMount<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (enabled) ref.current?.focus({ preventScroll: true });
  }, [enabled]);
  return ref;
}

export interface ScreenHeaderProps {
  title: string;
  backLabel?: string;
  onBack?: () => void;
  leading?: ReactNode;
  actions?: ReactNode;
  visuallyHiddenTitle?: boolean;
  /** Panels (settings, instructions) close with Escape, like a dialog. */
  closeOnEscape?: boolean;
}

export function ScreenHeader({
  title,
  backLabel,
  onBack,
  leading,
  actions,
  visuallyHiddenTitle = false,
  closeOnEscape = false,
}: ScreenHeaderProps) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  useEffect(() => {
    if (!closeOnEscape || !onBack) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onBack();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [closeOnEscape, onBack]);
  return (
    <header className="screen-header">
      <div className="screen-header-start">
        {onBack && backLabel && (
          <button type="button" className="icon-button" onClick={onBack} aria-label={backLabel}>
            <Icon name="back" />
          </button>
        )}
        {leading}
      </div>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className={visuallyHiddenTitle ? 'visually-hidden' : 'screen-title'}
      >
        {title}
      </h1>
      <div className="screen-header-end">{actions}</div>
    </header>
  );
}
