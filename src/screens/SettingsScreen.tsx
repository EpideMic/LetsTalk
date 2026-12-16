import { useId } from 'react';
import { ScreenHeader } from '../components/ScreenHeader';
import { SupportLink } from '../components/SupportLink';
import { LANGUAGES, TEXT_SIZES, THEMES } from '../domain/models';
import { useApp } from '../state/AppContext';

declare const __APP_VERSION__: string;

export function SettingsScreen() {
  const { state, dispatch, t } = useApp();
  const languageName = useId();
  const themeName = useId();
  const textSizeName = useId();
  const { language, theme, textSize } = state.preferences;

  return (
    <div className="screen">
      <ScreenHeader
        title={t('settings.title')}
        backLabel={t('common.back')}
        onBack={() => dispatch({ type: 'closePanel' })}
        closeOnEscape
      />
      <main className="screen-body settings">
        <fieldset className="field">
          <legend>{t('settings.language')}</legend>
          <div className="segmented">
            {LANGUAGES.map((lang) => (
              <label key={lang} className="segment">
                <input
                  type="radio"
                  name={languageName}
                  value={lang}
                  checked={language === lang}
                  onChange={() => dispatch({ type: 'setLanguage', language: lang })}
                />
                <span lang={lang}>{t(`language.${lang}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>{t('settings.theme')}</legend>
          <div className="segmented">
            {THEMES.map((value) => (
              <label key={value} className="segment">
                <input
                  type="radio"
                  name={themeName}
                  value={value}
                  checked={theme === value}
                  onChange={() => dispatch({ type: 'setTheme', theme: value })}
                />
                <span>{t(`settings.theme.${value}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>{t('settings.textSize')}</legend>
          <div className="segmented">
            {TEXT_SIZES.map((value) => (
              <label key={value} className="segment">
                <input
                  type="radio"
                  name={textSizeName}
                  value={value}
                  checked={textSize === value}
                  onChange={() => dispatch({ type: 'setTextSize', textSize: value })}
                />
                <span>{t(`settings.textSize.${value}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <section className="about" aria-labelledby="about-heading">
          <h2 id="about-heading">{t('settings.about')}</h2>
          <p>{t('settings.privacy')}</p>
          <p>{t('support.body')}</p>
          <SupportLink />
          <p className="version">{t('settings.version', { version: __APP_VERSION__ })}</p>
        </section>
      </main>
    </div>
  );
}
