import type { Locator, Page } from '@playwright/test';
import { BasePage } from './base-page';

/** Page object for `/discover` (src/app/discover/page.tsx) — the public catalogue of published quizzes. */
export class DiscoverPage extends BasePage {
  readonly pageHeading: Locator;

  constructor(page: Page) {
    super(page);
    this.pageHeading = page.getByRole('heading', { name: 'Discover quizzes' });
  }

  async navigate(): Promise<void> {
    await this.goto('/discover');
  }

  /** Catalogue card for a quiz, located by its unique title (never by position). */
  quizLink(title: string): Locator {
    return this.page.getByRole('link', { name: new RegExp(title) });
  }
}
