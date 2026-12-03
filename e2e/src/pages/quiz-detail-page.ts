import type { Locator, Page } from '@playwright/test';
import { BasePage } from './base-page';

export type QuizVisibility = 'public' | 'unlisted';

/**
 * Page object for `/quizzes/{id}` (src/app/quizzes/[id]/page.tsx) — the tutor's quiz
 * editor: add-question dialog, publish dialog, and the share section (link + join code)
 * shown once the quiz is no longer a draft.
 */
export class QuizDetailPage extends BasePage {
  readonly addQuestionButton: Locator;
  readonly publishButton: Locator;
  readonly questionsUsedText: Locator;
  readonly statusBadge: Locator;
  readonly playLinkInput: Locator;
  readonly joinCodeText: Locator;

  private readonly addQuestionDialog: Locator;
  private readonly publishDialog: Locator;

  constructor(page: Page) {
    super(page);
    this.addQuestionButton = page.getByRole('button', { name: '+ Add question' });
    this.publishButton = page.getByRole('button', { name: 'Publish', exact: true });
    this.questionsUsedText = page.getByText(/\d+ of \d+ used/);
    this.statusBadge = page.getByRole('heading', { level: 1 }).locator('xpath=following-sibling::span');
    this.playLinkInput = page.locator('input[readonly]').first();
    // Join codes use a 6-char alphabet without ambiguous characters (src/lib/join-code.ts)
    this.joinCodeText = page.getByText(/^[A-HJ-NP-Z2-9]{6}$/);

    this.addQuestionDialog = page.getByRole('dialog', { name: 'Add question' });
    this.publishDialog = page.getByRole('dialog', { name: 'Publish quiz' });
  }

  async navigate(quizId: string): Promise<void> {
    await this.goto(`/quizzes/${quizId}`);
  }

  /**
   * Adds a multiple-choice question. `options` are filled in order (the first two are
   * required by the form); `correctIndexes` are the zero-based options to mark correct.
   */
  async addMcqQuestion(prompt: string, options: string[], correctIndexes: number[]): Promise<void> {
    await this.addQuestionButton.click();
    await this.addQuestionDialog.getByLabel('Prompt *').fill(prompt);
    for (const [index, text] of options.entries()) {
      await this.addQuestionDialog.getByPlaceholder(`Option ${index + 1}`).fill(text);
    }
    for (const index of correctIndexes) {
      await this.addQuestionDialog.getByLabel(`Option ${index + 1} is correct`).check();
    }
    await this.addQuestionDialog.getByRole('button', { name: 'Add question', exact: true }).click();
  }

  /** Opens the publish dialog, picks the visibility, accepts the rights statement and confirms. */
  async publish(visibility: QuizVisibility): Promise<void> {
    await this.publishButton.click();
    await this.publishDialog
      .getByRole('radio', { name: visibility === 'public' ? /^Public/ : /^Unlisted/ })
      .check();
    await this.publishDialog.getByRole('checkbox', { name: /I confirm I have the rights/ }).check();
    await this.publishDialog.getByRole('button', { name: 'Confirm & publish' }).click();
  }

  async getPlayUrl(): Promise<string> {
    return this.playLinkInput.inputValue();
  }

  async getJoinCode(): Promise<string> {
    return (await this.joinCodeText.innerText()).trim();
  }
}
