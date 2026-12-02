import { create } from 'zustand';

/**
 * ONE QUESTION AT A TIME
 *
 * Two things in this application stop the user and demand an answer: the
 * overdue follow-up reminder, and the meeting attendance question. Both are
 * mounted for the whole session, and both can become due on the same
 * morning — which is how they ended up stacked on top of each other, two
 * modal dialogues deep, neither obviously the one to answer first.
 *
 * They take turns instead. The follow-up reminder goes first because it is
 * about what happens next; the attendance question is about what already
 * happened and will wait perfectly well until the queue in front of it has
 * cleared.
 */

interface BlockingPromptState {
  /** True while the overdue follow-up reminder has something on screen. */
  followUpShowing: boolean;
  setFollowUpShowing: (showing: boolean) => void;
}

export const useBlockingPrompt = create<BlockingPromptState>((set) => ({
  followUpShowing: false,
  setFollowUpShowing: (showing) => set({ followUpShowing: showing }),
}));
