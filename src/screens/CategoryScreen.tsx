import { useId, useState } from 'react';
import { SESSION_LENGTHS } from '../domain/models';
import { Dialog } from '../components/Dialog';
import { Icon, isIconName } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { countEligibleQuestions, isResumable } from '../domain/gameEngine';
import { useApp } from '../state/AppContext';

export function CategoryScreen() {
  const { state, dispatch, catalog, language, t, tp, startNewSession } = useApp();
  const [confirmReplace, setConfirmReplace] = useState(false);
  const countId = useId();
  const lengthName = useId();
  const { sessionLength } = state.preferences;
  const selected = state.preferences.selectedCategoryIds;
  const total = countEligibleQuestions(catalog, selected);
  const canStart = total > 0;
  const allIds = catalog.categories.map((c) => c.id);
  const allSelected = allIds.every((id) => selected.includes(id));

  function start() {
    if (!canStart) return;
    if (isResumable(state.session)) {
      setConfirmReplace(true);
      return;
    }
    startNewSession(selected);
  }

  return (
    <div className="screen">
      <ScreenHeader
        title={t('categories.title')}
        backLabel={t('common.back')}
        onBack={() => dispatch({ type: 'navigate', screen: 'home' })}
      />
      <main className="screen-body">
        <div className="lead-row">
          <p className="lead">{t('categories.subtitle')}</p>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() =>
              dispatch({ type: 'setCategories', categoryIds: allSelected ? [] : allIds })
            }
          >
            {allSelected ? t('categories.selectNone') : t('categories.selectAll')}
          </button>
        </div>
        <ul className="category-list">
          {catalog.categories.map((category) => {
            const isSelected = selected.includes(category.id);
            const count = countEligibleQuestions(catalog, [category.id]);
            return (
              <li key={category.id}>
                <button
                  type="button"
                  className="category-card"
                  data-accent={category.color}
                  aria-pressed={isSelected}
                  onClick={() => dispatch({ type: 'toggleCategory', categoryId: category.id })}
                >
                  <span className="category-icon">
                    {isIconName(category.icon) && <Icon name={category.icon} />}
                  </span>
                  <span className="category-text">
                    <span className="category-name">{category.name[language]}</span>
                    <span className="category-count">
                      {tp('categories.questionsInCategory', count)}
                    </span>
                  </span>
                  <span className="category-check" aria-hidden="true">
                    {isSelected && <Icon name="check" size={18} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </main>
      <div className="action-bar">
        <fieldset className="field field-compact">
          <legend>{t('categories.length')}</legend>
          <div className="segmented">
            {SESSION_LENGTHS.map((length) => (
              <label key={length} className="segment">
                <input
                  type="radio"
                  name={lengthName}
                  value={length}
                  checked={sessionLength === length}
                  onChange={() => dispatch({ type: 'setSessionLength', length })}
                />
                <span>
                  {length === 'all'
                    ? t('categories.lengthAll')
                    : length === 'endless'
                      ? t('categories.lengthEndless')
                      : length}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p id={countId} className="pool-count" aria-live="polite">
          {canStart ? tp('categories.count', total) : t('categories.none')}
        </p>
        <button
          type="button"
          className="button button-primary button-block"
          disabled={!canStart}
          aria-describedby={countId}
          onClick={start}
        >
          {t('categories.start')}
        </button>
      </div>
      {confirmReplace && (
        <Dialog
          title={t('replaceDialog.title')}
          body={t('replaceDialog.body')}
          confirmLabel={t('replaceDialog.confirm')}
          cancelLabel={t('replaceDialog.cancel')}
          onCancel={() => {
            // Keeping the current game means going back to it.
            setConfirmReplace(false);
            dispatch({ type: 'navigate', screen: 'game' });
          }}
          onConfirm={() => {
            setConfirmReplace(false);
            startNewSession(selected);
          }}
        />
      )}
    </div>
  );
}
