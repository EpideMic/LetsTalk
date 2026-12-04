import { useRegisterSW } from 'virtual:pwa-register/react';
import { useApp } from '../state/AppContext';

/**
 * Offers a new app version without interrupting a conversation: the prompt
 * is never shown while a game is active, and the waiting version is only activated
 * when the user explicitly accepts (or naturally on the next app start).
 */
export function UpdatePrompt() {
  const { state, t } = useApp();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Hide while a game is running (also on Settings/How to play opened mid-game).
  if (!needRefresh || state.session?.status === 'active') return null;

  return (
    <div className="update-prompt" role="status">
      <p>{t('update.available')}</p>
      <div className="update-actions">
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => setNeedRefresh(false)}
        >
          {t('update.later')}
        </button>
        <button
          type="button"
          className="button button-primary button-small"
          onClick={() => void updateServiceWorker(true)}
        >
          {t('update.reload')}
        </button>
      </div>
    </div>
  );
}
