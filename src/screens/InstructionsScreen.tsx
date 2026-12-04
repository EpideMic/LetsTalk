import { ScreenHeader } from '../components/ScreenHeader';
import type { MessageKey } from '../i18n';
import { useApp } from '../state/AppContext';

const steps: MessageKey[] = [
  'instructions.step1',
  'instructions.step2',
  'instructions.step3',
  'instructions.step4',
  'instructions.step5',
  'instructions.step6',
];

export function InstructionsScreen() {
  const { dispatch, t } = useApp();
  return (
    <div className="screen">
      <ScreenHeader
        title={t('instructions.title')}
        backLabel={t('common.back')}
        onBack={() => dispatch({ type: 'closePanel' })}
        closeOnEscape
      />
      <main className="screen-body">
        <ol className="steps">
          {steps.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ol>
      </main>
    </div>
  );
}
