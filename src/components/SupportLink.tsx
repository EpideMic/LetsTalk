import { useApp } from '../state/AppContext';

/** The project's Ko-fi page. */
export const KOFI_URL = 'https://ko-fi.com/T0Q82BXFGL';

/**
 * A plain outbound link to Ko-fi. No widget or third-party script is loaded,
 * so nothing is sent anywhere unless someone taps it.
 */
export function SupportLink({ className }: { className?: string }) {
  const { t } = useApp();
  return (
    <a
      className={`support-link${className ? ` ${className}` : ''}`}
      href={KOFI_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span aria-hidden="true">☕</span> {t('support.link')}
      <span className="visually-hidden"> {t('support.newTab')}</span>
    </a>
  );
}
