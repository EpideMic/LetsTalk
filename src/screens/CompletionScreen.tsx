import { useFocusOnMount } from '../components/ScreenHeader';
import { Logo } from '../components/Logo';
import { getProgress } from '../domain/gameEngine';
import { useApp } from '../state/AppContext';

export function CompletionScreen() {
  const { state, dispatch, t, startNewSession } = useApp();
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const session = state.session;
  const progress = session ? getProgress(session) : null;

  return (
    <div className="screen completion-screen">
      <main className="home-hero">
        <Logo size={72} />
        <h1 ref={headingRef} tabIndex={-1} className="screen-title-large">
          {t('complete.title')}
        </h1>
        <p className="lead">{t('complete.body')}</p>
        {progress && (
          <dl className="stats">
            <div className="stat">
              <dt>{t('complete.advanced')}</dt>
              <dd data-testid="advanced-count">{progress.advanced}</dd>
            </div>
            <div className="stat">
              <dt>{t('complete.skipped')}</dt>
              <dd data-testid="skipped-count">{progress.skipped}</dd>
            </div>
          </dl>
        )}
      </main>
      <div className="action-bar">
        <button
          type="button"
          className="button button-primary button-block"
          disabled={!session}
          onClick={() => session && startNewSession(session.selectedCategoryIds)}
        >
          {t('complete.playAgain')}
        </button>
        <button
          type="button"
          className="button button-secondary button-block"
          onClick={() => dispatch({ type: 'navigate', screen: 'categories' })}
        >
          {t('complete.changeCategories')}
        </button>
        <button
          type="button"
          className="button button-ghost button-block"
          onClick={() => dispatch({ type: 'navigate', screen: 'home' })}
        >
          {t('complete.home')}
        </button>
      </div>
    </div>
  );
}
