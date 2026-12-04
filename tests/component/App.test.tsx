import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { catalog } from '../../src/data/catalog';
import {
  AppStorage,
  MemoryStore,
  PREFERENCES_KEY,
  SESSION_KEY,
} from '../../src/infrastructure/storage';
import { AppProvider } from '../../src/state/AppContext';
import { seededRandom } from '../unit/fixtures';

function setup(options: { store?: MemoryStore | null; languages?: string[] } = {}) {
  const store = options.store === undefined ? new MemoryStore() : options.store;
  const storage = new AppStorage(store);
  const user = userEvent.setup();
  const utils = render(
    <AppProvider
      catalog={catalog}
      storage={storage}
      browserLanguages={options.languages ?? ['en-US']}
      random={seededRandom(1)}
    >
      <App />
    </AppProvider>,
  );
  return { ...utils, user, store, storage };
}

const questionText = () => document.querySelector('.question-text')?.textContent ?? '';

async function startGame(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Start game' }));
  await user.click(screen.getByRole('button', { name: /Let’s talk/ }));
}

describe('home', () => {
  it('shows brand, tagline and start without registration', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: 'lets talk' })).toBeInTheDocument();
    expect(screen.getByText('Good conversations start with a question.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Resume game/ })).not.toBeInTheDocument();
  });

  it('uses the browser language on first launch', () => {
    setup({ languages: ['de-DE'] });
    expect(screen.getByRole('button', { name: 'Spiel starten' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de');
  });
});

describe('category selection', () => {
  it('selects all categories by default and shows the live count', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    const cards = screen.getAllByRole('button', { pressed: true });
    expect(cards).toHaveLength(5);
    expect(screen.getByText('150 questions available')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Humor/ }));
    expect(screen.getByRole('button', { name: /Humor/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('120 questions available')).toBeInTheDocument();
  });

  it('toggles all categories off and on with the All / None button', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    await user.click(screen.getByRole('button', { name: 'None' }));
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
    expect(screen.getByRole('button', { name: /Let’s talk/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(5);
    expect(screen.getByText('150 questions available')).toBeInTheDocument();
  });

  it('disables start and explains when no category is selected', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    for (const card of screen.getAllByRole('button', { pressed: true })) await user.click(card);
    expect(screen.getByRole('button', { name: /Let’s talk/ })).toBeDisabled();
    expect(screen.getByText('Select at least one category to start.')).toBeInTheDocument();
  });

  it('goes back home', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument();
  });

  it('restores the previous category selection', async () => {
    const store = new MemoryStore();
    store.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        schemaVersion: 1,
        language: 'en',
        theme: 'system',
        selectedCategoryIds: ['humor'],
      }),
    );
    const { user } = setup({ store });
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
    expect(screen.getByText('30 questions available')).toBeInTheDocument();
  });
});

describe('gameplay', () => {
  it('shows the first question with category and progress (AC1)', async () => {
    const { user, store } = setup();
    await startGame(user);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Question 1 of 150' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(questionText()).toMatch(/\?$/);
    expect(document.querySelector('.category-chip')?.textContent).toBeTruthy();
    const saved = JSON.parse(store!.getItem(SESSION_KEY)!);
    expect(saved.status).toBe('active');
    expect(saved.questionOrder).toHaveLength(150);
  });

  it('advances with next, moves a skipped question to the end, and persists each step', async () => {
    const { user, store } = setup();
    await startGame(user);
    const seen = [questionText()];
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    seen.push(questionText());
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    seen.push(questionText());
    expect(new Set(seen).size).toBe(3);
    // The skipped question is not consumed, so the position stays.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Question 2 of 150' }),
    ).toBeInTheDocument();
    const saved = JSON.parse(store!.getItem(SESSION_KEY)!);
    expect(saved.currentIndex).toBe(1);
    expect(saved.skippedQuestionIds).toHaveLength(1);
    expect(saved.questionOrder.at(-1)).toBe(saved.skippedQuestionIds[0]);
  });

  it('cancelling the end dialog keeps the game unchanged', async () => {
    const { user } = setup();
    await startGame(user);
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    const current = questionText();
    await user.click(screen.getByRole('button', { name: 'End game' }));
    const dialog = screen.getByRole('alertdialog', { name: 'End this game?' });
    expect(within(dialog).getByRole('button', { name: 'Continue playing' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Continue playing' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(questionText()).toBe(current);
  });

  it('closes the end dialog with Escape', async () => {
    const { user } = setup();
    await startGame(user);
    await user.click(screen.getByRole('button', { name: 'End game' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('confirming end returns home and prevents resumption (AC10)', async () => {
    const { user, store } = setup();
    await startGame(user);
    await user.click(screen.getByRole('button', { name: 'End game' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Resume game/ })).not.toBeInTheDocument();
    expect(JSON.parse(store!.getItem(SESSION_KEY)!).status).toBe('ended');
  });

  it('changes language during play without changing progress (AC9)', async () => {
    const { user } = setup();
    await startGame(user);
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    const english = questionText();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('radio', { name: 'Deutsch' }));
    await user.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Frage 2 von 150' })).toBeInTheDocument();
    const german = questionText();
    expect(german).not.toBe(english);
    const match = catalog.questions.find((x) => x.text.en === english);
    expect(german).toBe(match?.text.de);
    expect(document.documentElement.lang).toBe('de');
  });

  it('applies the theme choice and keeps it in preferences', async () => {
    const { user, store } = setup();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(JSON.parse(store!.getItem(PREFERENCES_KEY)!).theme).toBe('dark');
    await user.click(screen.getByRole('radio', { name: 'System' }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('closes settings with Escape', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument();
  });
});

describe('completion', () => {
  it('shows counts and offers play again, change categories and home (AC6, AC7)', async () => {
    const store = new MemoryStore();
    store.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        schemaVersion: 1,
        language: 'en',
        theme: 'system',
        selectedCategoryIds: ['humor'],
      }),
    );
    const { user } = setup({ store });
    await startGame(user);
    // Skip every third new question; skipped questions come back once and are skipped again.
    const firstRound = new Set<string>();
    let steps = 0;
    while (!screen.queryByRole('heading', { name: 'That’s the whole deck' })) {
      const text = questionText();
      const isReturn = firstRound.has(text);
      const skip = isReturn || firstRound.size % 3 === 0;
      firstRound.add(text);
      await user.click(screen.getByRole('button', { name: skip ? 'Skip' : 'Next question' }));
      steps++;
    }
    expect(firstRound.size).toBe(30);
    expect(steps).toBe(40);
    expect(screen.getByRole('heading', { name: 'That’s the whole deck' })).toBeInTheDocument();
    expect(screen.getByTestId('advanced-count')).toHaveTextContent('20');
    expect(screen.getByTestId('skipped-count')).toHaveTextContent('10');
    const firstId = JSON.parse(store.getItem(SESSION_KEY)!).id;

    await user.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 30' })).toBeInTheDocument();
    const second = JSON.parse(store.getItem(SESSION_KEY)!);
    expect(second.id).not.toBe(firstId);
    expect(second.status).toBe('active');
  });
});

describe('returning user', () => {
  it('offers resume and restores the exact question (AC5)', async () => {
    const first = setup();
    await startGame(first.user);
    await first.user.click(screen.getByRole('button', { name: 'Next question' }));
    await first.user.click(screen.getByRole('button', { name: 'Next question' }));
    const current = questionText();
    first.unmount();

    const second = setup({ store: first.store });
    const resume = screen.getByRole('button', { name: /Resume game/ });
    expect(resume).toHaveTextContent('Question 3 of 150');
    await second.user.click(resume);
    expect(questionText()).toBe(current);
  });

  it('confirms before replacing an active session', async () => {
    const first = setup();
    await startGame(first.user);
    first.unmount();
    const second = setup({ store: first.store });
    const { user, store } = second;
    const originalId = JSON.parse(store!.getItem(SESSION_KEY)!).id;

    await user.click(screen.getByRole('button', { name: 'New game' }));
    await user.click(screen.getByRole('button', { name: /Let’s talk/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Start a new game?' });
    await user.click(within(dialog).getByRole('button', { name: 'Keep current game' }));
    expect(JSON.parse(store!.getItem(SESSION_KEY)!).id).toBe(originalId);
    // Keeping the current game returns to it.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Question 1 of 150' }),
    ).toBeInTheDocument();

    // Reopen the app (Home), then replace the game for real.
    second.unmount();
    setup({ store });
    await user.click(screen.getByRole('button', { name: 'New game' }));
    await user.click(screen.getByRole('button', { name: /Let’s talk/ }));
    await user.click(screen.getByRole('button', { name: 'Start new game' }));
    expect(JSON.parse(store!.getItem(SESSION_KEY)!).id).not.toBe(originalId);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Question 1 of 150' }),
    ).toBeInTheDocument();
  });

  it('shows a notice for invalid stored data and can dismiss it', async () => {
    const store = new MemoryStore();
    store.setItem(SESSION_KEY, '{"oops"');
    const { user } = setup({ store });
    expect(screen.getByText(/saved game could not be restored/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(/saved game could not be restored/)).not.toBeInTheDocument();
  });

  it('warns and keeps working in memory when storage is unavailable', async () => {
    const { user } = setup({ store: null });
    expect(screen.getByText(/Progress can’t be saved/)).toBeInTheDocument();
    await startGame(user);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Question 1 of 150' }),
    ).toBeInTheDocument();
  });
});

describe('instructions', () => {
  it('opens and closes the how-to-play screen', async () => {
    const { user } = setup();
    await user.click(screen.getAllByRole('button', { name: 'How to play' })[0]!);
    expect(screen.getByRole('heading', { level: 1, name: 'How to play' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument();
  });
});
