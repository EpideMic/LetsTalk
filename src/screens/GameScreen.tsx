import { useState, type MouseEvent } from 'react';
import { Dialog } from '../components/Dialog';
import { Icon, isIconName } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { getCurrentQuestion, getProgress, isResumable } from '../domain/gameEngine';
import { useApp } from '../state/AppContext';

export function GameScreen() {
  const { state, dispatch, catalog, categoriesById, language, t } = useApp();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const session = state.session;
  // Ignore the 2nd+ click of a multi-click (event.detail counts clicks at the same spot). This
  // stops a double tap on "Let's talk", "Resume" or "Next" from skipping an unseen question.
  const act = (event: MouseEvent, type: 'next' | 'skip', expectedIndex: number) => {
    if (event.detail > 1) return;
    dispatch({ type, expectedIndex });
  };
  if (!isResumable(session)) return null;

  const question = getCurrentQuestion(session, catalog);
  const progress = getProgress(session);
  const category = question ? categoriesById.get(question.categoryId) : undefined;
  const expectedIndex = session.currentIndex;

  return (
    <div className="screen game-screen">
      <ScreenHeader
        title={t('game.progress', { current: progress.currentNumber, total: progress.total })}
        leading={
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => setConfirmEnd(true)}
          >
            {t('game.end')}
          </button>
        }
        actions={
          <button
            type="button"
            className="icon-button"
            aria-label={t('home.settings')}
            onClick={() => dispatch({ type: 'openPanel', screen: 'settings' })}
          >
            <Icon name="settings" />
          </button>
        }
      />
      <div
        className="progress"
        role="progressbar"
        aria-label={t('game.progressLabel')}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.currentNumber}
        aria-valuetext={t('game.progress', {
          current: progress.currentNumber,
          total: progress.total,
        })}
      >
        <div
          className="progress-fill"
          style={{ width: `${(progress.currentNumber / progress.total) * 100}%` }}
        />
      </div>

      <main className="game-body">
        <div className="question-region" aria-live="polite" aria-atomic="true">
          <article
            key={session.currentIndex}
            className="question-card"
            data-accent={category?.color}
          >
            {/* Announce progress together with the new question (the heading is outside the live region). */}
            <p className="visually-hidden">
              {t('game.progress', { current: progress.currentNumber, total: progress.total })}
            </p>
            {category && (
              <p className="question-category">
                <span className="visually-hidden">{t('game.categoryLabel')}: </span>
                <span className="category-chip">
                  {isIconName(category.icon) && <Icon name={category.icon} size={18} />}
                  <span>{category.name[language]}</span>
                </span>
              </p>
            )}
            <p className="question-text" lang={language}>
              {question ? question.text[language] : t('game.missing')}
            </p>
          </article>
        </div>
        <p className="game-hint">{t('game.hint')}</p>
      </main>

      <div className="action-bar action-bar-row">
        <button
          type="button"
          className="button button-secondary"
          onClick={(event) => act(event, 'skip', expectedIndex)}
        >
          {t('game.skip')}
        </button>
        <button
          type="button"
          className="button button-primary button-grow"
          disabled={!question}
          onClick={(event) => act(event, 'next', expectedIndex)}
        >
          {t('game.next')}
        </button>
      </div>

      {confirmEnd && (
        <Dialog
          title={t('endDialog.title')}
          body={t('endDialog.body')}
          confirmLabel={t('endDialog.confirm')}
          cancelLabel={t('endDialog.continue')}
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            setConfirmEnd(false);
            dispatch({ type: 'end' });
          }}
        />
      )}
    </div>
  );
}
