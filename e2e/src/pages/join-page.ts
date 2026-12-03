import type { Locator, Page } from '@playwright/test';
import { BasePage } from './base-page';

/** Page object for `/join` (src/app/join/page.tsx) — enter a join code to reach the play page. */
export class JoinPage extends BasePage {
  readonly codeTextbox: Locator;
  readonly joinButton: Locator;

  constructor(page: Page) {
    super(page);
    this.codeTextbox = page.getByLabel('Join code');
    this.joinButton = page.getByRole('button', { name: 'Join quiz' });
  }

  async navigate(): Promise<void> {
    await this.goto('/join');
  }

  async joinWithCode(code: string): Promise<void> {
    await this.codeTextbox.fill(code);
    await this.joinButton.click();
  }
}
