import { getProgress, isResumable } from '../domain/gameEngine';
import { Icon } from '../components/Icon';
import { useFocusOnMount } from '../components/ScreenHeader';
import { Logo } from '../components/Logo';
import { useApp } from '../state/AppContext';

export function HomeScreen({ focusHeading }: { focusHeading: boolean }) {
  const { state, dispatch, t } = useApp();
  const headingRef = useFocusOnMount<HTMLHeadingElement>(focusHeading);
  const resumable = isResumable(state.session) ? state.session : null;
  const progress = resumable ? getProgress(resumable) : null;

  return (
    <div className="screen home-screen">
      <header className="home-toolbar">
        <button
          type="button"
          className="icon-button icon-button-labelled"
          onClick={() => dispatch({ type: 'openPanel', screen: 'instructions' })}
        >
          <Icon name="help" />
          <span>{t('home.howToPlayShort')}</span>
        </button>
        <button
          type="button"
          className="icon-button icon-button-labelled"
          onClick={() => dispatch({ type: 'openPanel', screen: 'settings' })}
        >
          <Icon name="settings" />
          <span>{t('home.settings')}</span>
        </button>
      </header>

      <main className="home-hero">
        <Logo />
        <h1 ref={headingRef} tabIndex={-1} className="brand">
          {t('app.name')}
        </h1>
        <p className="tagline">{t('app.tagline')}</p>
      </main>

      <div className="action-bar">
        {resumable && progress ? (
          <>
            <button
              type="button"
              className="button button-primary button-block"
              onClick={() => dispatch({ type: 'navigate', screen: 'game' })}
            >
              <span>{t('home.resume')}</span>
              <span className="button-subtext">
                {resumable.endless
                  ? t('game.progressEndless', { current: progress.currentNumber })
                  : t('home.resumeHint', {
                      current: progress.currentNumber,
                      total: progress.total,
                    })}
              </span>
            </button>
            <button
              type="button"
              className="button button-secondary button-block"
              onClick={() => dispatch({ type: 'navigate', screen: 'categories' })}
            >
              {t('home.newGame')}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="button button-primary button-block"
            onClick={() => dispatch({ type: 'navigate', screen: 'categories' })}
          >
            {t('home.start')}
          </button>
        )}
      </div>
    </div>
  );
}
