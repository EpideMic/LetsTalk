import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { catalog } from '../../src/data/catalog';
import { createSession } from '../../src/domain/gameEngine';
import {
  AppStorage,
  MemoryStore,
  HISTORY_KEY,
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
    expect(screen.getByRole('heading', { level: 1, name: 'Let’s Talk' })).toBeInTheDocument();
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
    expect(screen.getByText('300 questions available')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Humor/ }));
    expect(screen.getByRole('button', { name: /Humor/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('240 questions available')).toBeInTheDocument();
  });

  it('toggles all categories off and on with the All / None button', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    await user.click(screen.getByRole('button', { name: 'None' }));
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
    expect(screen.getByRole('button', { name: /Let’s talk/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(5);
    expect(screen.getByText('300 questions available')).toBeInTheDocument();
  });

  it('lets players choose the game length, 15 by default', async () => {
    const { user, store } = setup();
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    expect(screen.getByRole('radio', { name: '15' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: '30' }));
    await user.click(screen.getByRole('button', { name: /Let’s talk/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 30' })).toBeInTheDocument();
    expect(JSON.parse(store!.getItem(PREFERENCES_KEY)!).sessionLength).toBe(30);
  });

  it('starts the next game with questions not talked about yet', async () => {
    const { user, store } = setup();
    await startGame(user);
    const first = JSON.parse(store!.getItem(SESSION_KEY)!).questionOrder.slice(0, 3);
    for (let i = 0; i < 3; i++) {
      await user.click(screen.getByRole('button', { name: 'Next question' }));
    }
    expect(JSON.parse(store!.getItem(HISTORY_KEY)!).seenQuestionIds).toEqual(first);
    await user.click(screen.getByRole('button', { name: 'End game' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'End game' }),
    );
    await startGame(user);
    const next = JSON.parse(store!.getItem(SESSION_KEY)!).questionOrder;
    expect(next.some((id: string) => first.includes(id))).toBe(false);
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
    expect(screen.getByText('60 questions available')).toBeInTheDocument();
  });
});

describe('gameplay', () => {
  it('shows the first question with category and progress (AC1)', async () => {
    const { user, store } = setup();
    await startGame(user);
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 15' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(questionText()).toMatch(/\?$/);
    expect(document.querySelector('.category-chip')?.textContent).toBeTruthy();
    const saved = JSON.parse(store!.getItem(SESSION_KEY)!);
    expect(saved.status).toBe('active');
    expect(saved.questionOrder).toHaveLength(15);
  });

  it('advances with next, goes back with back, and persists each step', async () => {
    const { user, store } = setup();
    await startGame(user);
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    const first = questionText();
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    const second = questionText();
    expect(second).not.toBe(first);
    expect(screen.getByRole('heading', { level: 1, name: 'Question 2 of 15' })).toBeInTheDocument();
    expect(JSON.parse(store!.getItem(SESSION_KEY)!).currentIndex).toBe(1);

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(questionText()).toBe(first);
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 15' })).toBeInTheDocument();
    expect(JSON.parse(store!.getItem(SESSION_KEY)!).currentIndex).toBe(0);
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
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
    expect(screen.getByRole('heading', { level: 1, name: 'Frage 2 von 15' })).toBeInTheDocument();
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

  it('scales the text with the text size setting and remembers it', async () => {
    const { user, store } = setup();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('radio', { name: 'Normal' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Extra large' }));
    expect(document.documentElement.style.fontSize).toBe('130%');
    expect(JSON.parse(store!.getItem(PREFERENCES_KEY)!).textSize).toBe('xlarge');
    await user.click(screen.getByRole('radio', { name: 'Normal' }));
    expect(document.documentElement.style.fontSize).toBe('100%');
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
        sessionLength: 'all',
      }),
    );
    const { user } = setup({ store });
    await startGame(user);
    const firstRound = new Set<string>();
    for (let i = 0; i < 60; i++) {
      firstRound.add(questionText());
      await user.click(screen.getByRole('button', { name: 'Next question' }));
    }
    expect(firstRound.size).toBe(60);
    expect(screen.getByRole('heading', { name: 'That’s the whole deck' })).toBeInTheDocument();
    expect(screen.getByTestId('advanced-count')).toHaveTextContent('60');
    expect(screen.queryByTestId('skipped-count')).not.toBeInTheDocument();
    const firstId = JSON.parse(store.getItem(SESSION_KEY)!).id;

    await user.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 60' })).toBeInTheDocument();
    const second = JSON.parse(store.getItem(SESSION_KEY)!);
    expect(second.id).not.toBe(firstId);
    expect(second.status).toBe('active');
  });
});

describe('endless game', () => {
  it('shows no total and no progress bar', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    await user.click(screen.getByRole('radio', { name: 'Endless' }));
    await user.click(screen.getByRole('button', { name: /Let’s talk/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('starts a fresh deck after the last question instead of ending', async () => {
    const store = new MemoryStore();
    const session = createSession(
      { selectedCategoryIds: ['humor'], length: 'endless' },
      catalog,
      seededRandom(2),
    );
    const last = { ...session, currentIndex: session.questionOrder.length - 1 };
    store.setItem(SESSION_KEY, JSON.stringify(last));
    const { user } = setup({ store });
    await user.click(screen.getByRole('button', { name: /Resume game/ }));
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1' })).toBeInTheDocument();
    const next = JSON.parse(store.getItem(SESSION_KEY)!);
    expect(next.id).not.toBe(session.id);
    expect(next.endless).toBe(true);
    expect(next.status).toBe('active');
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
    expect(resume).toHaveTextContent('Question 3 of 15');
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
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 15' })).toBeInTheDocument();

    // Reopen the app (Home), then replace the game for real.
    second.unmount();
    setup({ store });
    await user.click(screen.getByRole('button', { name: 'New game' }));
    await user.click(screen.getByRole('button', { name: /Let’s talk/ }));
    await user.click(screen.getByRole('button', { name: 'Start new game' }));
    expect(JSON.parse(store!.getItem(SESSION_KEY)!).id).not.toBe(originalId);
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 15' })).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { level: 1, name: 'Question 1 of 15' })).toBeInTheDocument();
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
