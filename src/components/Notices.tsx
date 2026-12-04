import type { MessageKey } from '../i18n';
import { useApp } from '../state/AppContext';
import type { NoticeKey } from '../state/appState';

const messages: Record<NoticeKey, MessageKey> = {
  storageUnavailable: 'notice.storageUnavailable',
  invalidSession: 'notice.invalidSession',
  invalidPreferences: 'notice.invalidPreferences',
  catalogUpdated: 'notice.catalogUpdated',
  sessionDiscarded: 'notice.sessionDiscarded',
};

export function Notices() {
  const { state, dispatch, t } = useApp();
  return (
    <div className="notices" role="status" aria-live="polite">
      {state.notices.map((notice) => (
        <div key={notice} className="notice" data-notice={notice}>
          <p>{t(messages[notice])}</p>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => dispatch({ type: 'dismissNotice', notice })}
          >
            {t('notice.dismiss')}
          </button>
        </div>
      ))}
    </div>
  );
}
