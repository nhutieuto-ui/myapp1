import { expect, test } from '../../src/fixtures/test-fixtures';
import { buildLearnerSignUpUser, buildTutorSignUpUser } from '../../src/test-data/user-data';
import {
  MCQ_CORRECT_OPTION,
  MCQ_INCORRECT_OPTION,
  MCQ_PROMPT,
  uniqueQuizTitle,
} from '../../src/test-data/quiz-data';
import { getAttemptsForQuiz } from '../../src/utils/db-client';
import { PlayQuizPage } from '../../src/pages/play-quiz-page';

/**
 * End-to-end flow: tutor signs up -> signs in -> creates a quiz with one MCQ -> publishes it
 * as public -> an anonymous player (no account, no cookies) opens the shared link, plays and
 * submits.
 * Traceability: docs/development-plans/2026-12-03-mcq-quiz-anonymous-play-e2e.md
 * (US-001, US-003, US-004, US-009, US-010, US-012, US-013).
 */

test.describe('MCQ quiz — anonymous play via link', () => {
  test('a tutor publishes a public MCQ quiz and an anonymous player plays and submits it', async ({
    browser,
    page,
    signUpPage,
    loginPage,
    homePage,
    quizzesPage,
    quizDetailPage,
    discoverPage,
    cleanupEmails,
  }) => {
    test.setTimeout(90_000);
    const tutor = buildTutorSignUpUser();
    cleanupEmails.push(tutor.email);
    const title = uniqueQuizTitle('Anonymous Play Quiz');

    await signUpPage.navigate();
    await signUpPage.signUp(tutor);
    await expect(page).toHaveURL(/\/$/);

    await homePage.header.logout();
    await expect(page).toHaveURL(/\/login$/);
    await loginPage.signIn(tutor.email, tutor.password);
    await expect(page).toHaveURL(/\/$/);

    await quizzesPage.navigate();
    await quizzesPage.createQuiz(title);
    await expect(quizzesPage.quizRow(title)).toBeVisible();
    await page.goto(await quizzesPage.getQuizEditUrl(title));

    await quizDetailPage.addMcqQuestion(MCQ_PROMPT, [MCQ_CORRECT_OPTION, MCQ_INCORRECT_OPTION], [0]);
    await expect(quizDetailPage.questionsUsedText).toContainText('1 of');

    await quizDetailPage.publish('public');
    await expect(quizDetailPage.statusBadge).toHaveText('public');
    await expect(quizDetailPage.playLinkInput).toHaveValue(/^http.*\/play\//);
    const playUrl = await quizDetailPage.getPlayUrl();
    const quizId = new URL(playUrl).pathname.split('/').pop()!;

    // Public quizzes are listed in the catalogue
    await discoverPage.navigate();
    await expect(discoverPage.quizLink(title)).toBeVisible();

    const playerContext = await browser.newContext();
    try {
      const playerPage = await playerContext.newPage();
      const playQuizPage = new PlayQuizPage(playerPage);

      await playerPage.goto(playUrl);
      await expect(playerPage).toHaveURL(playUrl);
      await playQuizPage.playSingleMcqQuestion('Anonymous Player', MCQ_CORRECT_OPTION);

      await expect(playQuizPage.resultHeading).toBeVisible();
      await expect(playerPage.getByText('1 / 1')).toBeVisible();
    } finally {
      await playerContext.close();
    }

    await expect
      .poll(() => getAttemptsForQuiz(quizId))
      .toEqual([{ participantName: 'Anonymous Player', score: 1, scoredQuestionCount: 1 }]);
  });

  test('a public quiz listed on /discover can be opened and played by a signed-in visitor', async ({
    signUpPage,
    discoverPage,
    playQuizPage,
    page,
    cleanupEmails,
    seededOtherAuthorQuiz,
  }) => {
    // /discover is not an anonymous path (only /join and /play are), so the visitor signs in first
    const learner = buildLearnerSignUpUser();
    cleanupEmails.push(learner.email);
    await signUpPage.navigate();
    await signUpPage.signUp(learner);
    await expect(page).toHaveURL(/\/$/);

    await discoverPage.navigate();
    await expect(page).toHaveURL(/\/discover$/);
    await discoverPage.quizLink(seededOtherAuthorQuiz.title).click();

    await expect(page).toHaveURL(new RegExp(`/play/${seededOtherAuthorQuiz.quizId}$`));
    await playQuizPage.playSingleMcqQuestion('Discover Player', seededOtherAuthorQuiz.mcqOptionCorrectText);
    await expect(playQuizPage.resultHeading).toBeVisible();
  });

  test('an anonymous visitor can reach the play page by entering a join code', async ({
    joinPage,
    playQuizPage,
    page,
    seededOtherAuthorQuiz,
  }) => {
    await joinPage.navigate();
    await joinPage.joinWithCode(seededOtherAuthorQuiz.joinCode);

    await expect(page).toHaveURL(new RegExp(`/play/${seededOtherAuthorQuiz.quizId}$`));
    await expect(playQuizPage.displayNameTextbox).toBeVisible();
  });

  test('an incorrect answer scores 0 / 1', async ({ playQuizPage, page, seededOtherAuthorQuiz }) => {
    await playQuizPage.navigate(seededOtherAuthorQuiz.quizId);
    await playQuizPage.playSingleMcqQuestion('Wrong Answer Player', seededOtherAuthorQuiz.mcqOptionIncorrectText);

    await expect(playQuizPage.resultHeading).toBeVisible();
    await expect(page.getByText('0 / 1')).toBeVisible();
  });

  test('starting a quiz without a display name is blocked', async ({ playQuizPage, page, seededOtherAuthorQuiz }) => {
    await playQuizPage.navigate(seededOtherAuthorQuiz.quizId);
    await playQuizPage.startQuizButton.click();

    await expect(page.getByText('A display name is required.')).toBeVisible();
    await expect(playQuizPage.startQuizButton).toBeVisible();
  });

  test('a draft quiz shows "Quiz not available" to an anonymous visitor (no redirect to /login)', async ({
    browser,
    page,
    signUpPage,
    quizzesPage,
    cleanupEmails,
  }) => {
    const tutor = buildTutorSignUpUser();
    cleanupEmails.push(tutor.email);
    const title = uniqueQuizTitle('Draft Quiz');

    await signUpPage.navigate();
    await signUpPage.signUp(tutor);
    await expect(page).toHaveURL(/\/$/);
    await quizzesPage.navigate();
    await quizzesPage.createQuiz(title);
    const quizId = (await quizzesPage.getQuizEditUrl(title)).split('/').pop()!;

    const anonymousContext = await browser.newContext();
    try {
      const anonymousPage = await anonymousContext.newPage();
      const playQuizPage = new PlayQuizPage(anonymousPage);
      await playQuizPage.navigate(quizId);

      await expect(playQuizPage.notAvailableHeading).toBeVisible();
      await expect(anonymousPage).toHaveURL(new RegExp(`/play/${quizId}$`));
    } finally {
      await anonymousContext.close();
    }
  });
});
