import type { ReactNode } from 'react';
import { Notices } from '../components/Notices';
import { CategoryScreen } from '../screens/CategoryScreen';
import { CompletionScreen } from '../screens/CompletionScreen';
import { GameScreen } from '../screens/GameScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { InstructionsScreen } from '../screens/InstructionsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useApp } from '../state/AppContext';
import { useDocumentSettings } from './useDocumentSettings';

export function App({ updatePrompt }: { updatePrompt?: ReactNode }) {
  const { state, t } = useApp();
  useDocumentSettings(
    state.preferences.language,
    state.preferences.theme,
    t('app.name'),
    state.preferences.textSize,
  );

  // Don't steal focus on first load; move it to the heading after navigation.
  const focusHome = state.hasNavigated;

  let screen: ReactNode;
  switch (state.screen) {
    case 'home':
      screen = <HomeScreen focusHeading={focusHome} />;
      break;
    case 'categories':
      screen = <CategoryScreen />;
      break;
    case 'game':
      screen = <GameScreen />;
      break;
    case 'completion':
      screen = <CompletionScreen />;
      break;
    case 'settings':
      screen = <SettingsScreen />;
      break;
    case 'instructions':
      screen = <InstructionsScreen />;
      break;
  }

  return (
    <div className="app-shell">
      <Notices />
      {updatePrompt}
      <div key={state.screen} className="screen-container">
        {screen}
      </div>
    </div>
  );
}
