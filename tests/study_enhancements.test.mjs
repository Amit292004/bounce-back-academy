import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseMcqOptions,
  resolveCorrectOptionIndex,
  resolveCorrectAnswerDisplay,
  evaluateQuizAnswer,
  calculateQuizScore,
} from '../src/lib/quizScoring.ts';
import { computeStreakFromDates } from '../src/lib/studyProgress.ts';

describe('Shared Quiz Scoring Engine', () => {
  const mcqIndexQuestion = {
    id: 'q-mcq-1',
    type: 'MCQ',
    options: 'Ammeter | Voltmeter | Galvanometer | Ohmmeter',
    answer: '0',
  };

  const mcqTextQuestion = {
    id: 'q-mcq-2',
    type: 'MCQ',
    options: 'Newton | Joule | Watt | Pascal',
    answer: 'Joule',
  };

  const textQuestion = {
    id: 'q-text-1',
    type: 'TEXT',
    answer: '4 / 5',
  };

  test('parses pipe-separated MCQ options cleanly', () => {
    assert.deepEqual(parseMcqOptions(mcqIndexQuestion.options), [
      'Ammeter',
      'Voltmeter',
      'Galvanometer',
      'Ohmmeter',
    ]);
    assert.deepEqual(parseMcqOptions(null), []);
  });

  test('resolves correct option index and display text for both index and literal answers', () => {
    assert.equal(resolveCorrectOptionIndex(mcqIndexQuestion), 0);
    assert.equal(resolveCorrectAnswerDisplay(mcqIndexQuestion), 'Ammeter');

    assert.equal(resolveCorrectOptionIndex(mcqTextQuestion), 1);
    assert.equal(resolveCorrectAnswerDisplay(mcqTextQuestion), 'Joule');
    assert.equal(resolveCorrectAnswerDisplay(textQuestion), '4 / 5');
  });

  test('evaluates MCQ submissions by both index and option text', () => {
    assert.equal(evaluateQuizAnswer('0', mcqIndexQuestion), true);
    assert.equal(evaluateQuizAnswer('ammeter', mcqIndexQuestion), true);
    assert.equal(evaluateQuizAnswer('Voltmeter', mcqIndexQuestion), false);

    assert.equal(evaluateQuizAnswer('1', mcqTextQuestion), true);
    assert.equal(evaluateQuizAnswer('joule', mcqTextQuestion), true);
    assert.equal(evaluateQuizAnswer('0', mcqTextQuestion), false);
  });

  test('evaluates TEXT answers ignoring case and whitespace', () => {
    assert.equal(evaluateQuizAnswer('4/5', textQuestion), true);
    assert.equal(evaluateQuizAnswer('  4 / 5  ', textQuestion), true);
    assert.equal(evaluateQuizAnswer('3/5', textQuestion), false);
  });

  test('calculates quiz score totals accurately', () => {
    const result = calculateQuizScore(
      [mcqIndexQuestion, mcqTextQuestion, textQuestion],
      {
        'q-mcq-1': 'Ammeter',
        'q-mcq-2': '0',
        'q-text-1': '4/5',
      }
    );
    assert.equal(result.correctCount, 2);
    assert.equal(result.incorrectCount, 1);
    assert.equal(result.unattemptedCount, 0);
    assert.equal(result.percentage, 67);
  });
});

describe('Study Streak & Activity Computation', () => {
  test('computes current and longest streaks accurately with yesterday grace', () => {
    const today = '2026-12-05';
    const activeToday = computeStreakFromDates(
      ['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-05'],
      today
    );
    assert.equal(activeToday.currentStreak, 3);
    assert.equal(activeToday.longestStreak, 3);
    assert.equal(activeToday.weekDays.length, 7);
    assert.equal(activeToday.weekDays[6].isToday, true);
    assert.equal(activeToday.weekDays[6].active, true);

    const activeYesterdayOnly = computeStreakFromDates(
      ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
      today
    );
    assert.equal(activeYesterdayOnly.currentStreak, 4);
    assert.equal(activeYesterdayOnly.longestStreak, 4);

    const brokenStreak = computeStreakFromDates(['2026-12-01', '2026-12-02'], today);
    assert.equal(brokenStreak.currentStreak, 0);
    assert.equal(brokenStreak.longestStreak, 2);
  });
});

describe('EdTech Platform Fixes & Integration Contracts', () => {
  test('PWVideoPlayer uses Bounce Back Academy branding, bookmarks, and /ai-tutor?doubt= deep-link', () => {
    const content = fs.readFileSync(path.resolve('src/components/video/PWVideoPlayer.tsx'), 'utf8');
    assert.ok(!content.includes('Physics Wallah'), 'Must not contain leftover Physics Wallah branding');
    assert.ok(content.includes('Bounce Back Academy'), 'Must display Bounce Back Academy branding');
    assert.ok(content.includes('/ai-tutor?doubt='), 'Ask Doubt must route to /ai-tutor?doubt=');
    assert.ok(content.includes('Lecture Bookmarks'), 'Must provide timestamped lecture bookmarks drawer');
  });

  test('AskClient reads doubt param and integrates study activity tracking', () => {
    const content = fs.readFileSync(path.resolve('src/app/ask/AskClient.tsx'), 'utf8');
    assert.ok(content.includes("searchParams.get('doubt')"), 'AskClient must support ?doubt= query parameter');
    assert.ok(content.includes('recordStudyAction'), 'AskClient must record study activity');
  });

  test('RootLayout sets data-scroll-behavior="smooth" to prevent Next.js scroll warning', () => {
    const content = fs.readFileSync(path.resolve('src/app/layout.tsx'), 'utf8');
    assert.ok(content.includes('data-scroll-behavior="smooth"'), 'RootLayout html must declare data-scroll-behavior="smooth"');
  });

  test('DashboardClient surfaces Study Streak, Resume Learning, and Mistake Notebook', () => {
    const content = fs.readFileSync(path.resolve('src/app/dashboard/DashboardClient.tsx'), 'utf8');
    assert.ok(content.includes('Daily Study Goal'), 'Dashboard must include Daily Study Goal');
    assert.ok(content.includes('Streak'), 'Dashboard must show study streak');
    assert.ok(content.includes('Mistake Notebook'), 'Dashboard must show Mistake Notebook');
    assert.ok(content.includes('getLastActivity'), 'Dashboard must surface Resume Learning');
  });

  test('ClassDashboard uses shared quiz evaluation instead of broken raw string equality', () => {
    const content = fs.readFileSync(path.resolve('src/app/class/[classId]/ClassDashboard.tsx'), 'utf8');
    assert.ok(content.includes('evaluateQuizAnswer'), 'ClassDashboard must use evaluateQuizAnswer');
    assert.ok(content.includes('resolveCorrectAnswerDisplay'), 'ClassDashboard must display resolved answer text');
    assert.ok(content.includes('Syllabus Progress'), 'ClassDashboard must surface syllabus progress bar');
  });
});
