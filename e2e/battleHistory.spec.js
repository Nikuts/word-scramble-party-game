import { test, expect } from '@playwright/test';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { 
    createHostSession, 
    joinPlayerSession, 
    submitAllRoundQuestions, 
    submitAllPlayerBattles, 
    completeAllBattlesVoting,
    createMobilePlayerContext
} from './helpers/gameTestHelper.js';

const ARTIFACT_DIR = process.env.PLAYWRIGHT_SCREENSHOT_DIR || path.join(os.tmpdir(), 'word-scramble-screenshots');
if (!fs.existsSync(ARTIFACT_DIR)) {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
}

test.describe('Battle History & Multi-Competitor Recap View', () => {
    test('verifies battle history navigation, multi-competitor layout, and image export triggers', async ({ browser }) => {
        test.setTimeout(360000); // 6 minutes for complete 3-round flow

        // 1. Setup Host & 3 Players
        const contexts = [];
        try {
            const hostContext = await browser.newContext();
            contexts.push(hostContext);
            const hostPage = await hostContext.newPage();
            const gameId = await createHostSession(hostPage);

            const p1Context = await createMobilePlayerContext(browser);
            contexts.push(p1Context);
            const p1Page = await p1Context.newPage();
            await joinPlayerSession(p1Page, { gameId, playerName: 'Alice', avatar: '👽' });

            const p2Context = await createMobilePlayerContext(browser);
            contexts.push(p2Context);
            const p2Page = await p2Context.newPage();
            await joinPlayerSession(p2Page, { gameId, playerName: 'Bob', avatar: '🦊' });

            const p3Context = await createMobilePlayerContext(browser);
            contexts.push(p3Context);
            const p3Page = await p3Context.newPage();
            await joinPlayerSession(p3Page, { gameId, playerName: 'Charlie', avatar: '🤖' });

            const players = [
                { page: p1Page, name: 'Alice' },
                { page: p2Page, name: 'Bob' },
                { page: p3Page, name: 'Charlie' }
            ];

            // 2. Set Theme and Start Game from Host Player (Alice)
            const customThemeInput = p1Page.locator('input[placeholder*="Custom Theme"], input[placeholder*="Власна тема"]');
            if (await customThemeInput.isVisible()) {
                await customThemeInput.fill('Cyberpunk Quest');
                await p1Page.waitForTimeout(300);
            }

            const startBtn = p1Page.locator('button.btn-arcade:has-text("Start Game")');
            await expect(startBtn).toBeEnabled({ timeout: 10000 });
            await startBtn.click();

            // 3. Round 1 Questions
            await expect(p1Page.locator('textarea')).toBeVisible({ timeout: 20000 });
            for (const p of players) {
                await submitAllRoundQuestions(p.page, p.name);
            }

            // 4. Round 1 Battles
            await expect(
                p1Page.locator('button:has-text("Submit Battle Answer"), button:has-text("Надіслати відповідь")').first()
            ).toBeVisible({ timeout: 20000 });
            for (const p of players) {
                await submitAllPlayerBattles(p.page, false);
            }

            // 5. Round 1 Voting
            await completeAllBattlesVoting(players, hostPage, 3);

            // Fast-forward or complete through round 2 & 3 or trigger results
            // For remaining rounds (Round 2 and Round 3):
            for (let round = 2; round <= 3; round++) {
                const isFinalRound = round === 3;
                // Questions
                await expect(p1Page.locator('textarea')).toBeVisible({ timeout: 25000 });
                for (const p of players) {
                    await submitAllRoundQuestions(p.page, p.name);
                }

                // Battles
                await expect(
                    p1Page.locator('[aria-label*="Movie Title"], button:has-text("Submit Battle Answer"), button:has-text("Submit Final Answer"), button:has-text("Надіслати")').first()
                ).toBeVisible({ timeout: 25000 });

                for (const p of players) {
                    await submitAllPlayerBattles(p.page, isFinalRound);
                }

                // Voting
                await completeAllBattlesVoting(players, hostPage, 3);
            }

            // 6. At Game Over, check Results & Battle History button on Player screen
            const historyBtn = p1Page.locator('button:has-text("View Battle History"), button:has-text("Історія Битв")');
            await expect(historyBtn).toBeVisible({ timeout: 25000 });
            await historyBtn.click();

            // 7. Verify Battle History View opens
            await expect(p1Page.locator('h1:has-text("Battle History"), h1:has-text("Історія Битв")')).toBeVisible();

            // Verify "Back to Scores" button and All/My Battles filter tabs are visible
            const backBtn = p1Page.locator('button:has-text("Back to Scores"), button:has-text("До результатів"), button:has-text("Назад до результатів")');
            await expect(backBtn).toBeVisible();

            const myBattlesBtn = p1Page.locator('button:has-text("My Battles"), button:has-text("Мої битви")');
            const allBattlesBtn = p1Page.locator('button:has-text("All Battles"), button:has-text("Усі Битви")');
            await expect(allBattlesBtn).toBeVisible();
            await expect(myBattlesBtn).toBeVisible();

            // Verify battle recap cards exist
            const battleCards = p1Page.locator('.battle-card-history');
            const totalCards = await battleCards.count();
            expect(totalCards).toBeGreaterThan(0);
            await expect(battleCards.first()).toBeVisible();

            await myBattlesBtn.click();
            const myCards = await battleCards.count();
            expect(myCards).toBeGreaterThan(0);
            expect(myCards).toBeLessThanOrEqual(totalCards);
            await allBattlesBtn.click();
            expect(await battleCards.count()).toBe(totalCards);

            // Verify Save Vertical & Save Landscape pure-Canvas PNG downloads
            const saveVerticalBtn = p1Page.locator('button:has-text("Save Vertical"), button:has-text("Зберегти вертикально")').first();
            const saveLandscapeBtn = p1Page.locator('button:has-text("Save Landscape"), button:has-text("Зберегти горизонтально")').first();
            await expect(saveVerticalBtn).toBeVisible();
            await expect(saveLandscapeBtn).toBeVisible();

            const [dlVert] = await Promise.all([
                p1Page.waitForEvent('download', { timeout: 15000 }),
                saveVerticalBtn.click()
            ]);
            expect(dlVert.suggestedFilename()).toMatch(/^battle-recap-.*-vertical\.png$/);
            const vertPath = await dlVert.path();
            expect(fs.statSync(vertPath).size).toBeGreaterThan(10000);
            fs.copyFileSync(vertPath, path.join(ARTIFACT_DIR, 'verified_canvas_vertical.png'));

            const [dlLand] = await Promise.all([
                p1Page.waitForEvent('download', { timeout: 15000 }),
                saveLandscapeBtn.click()
            ]);
            expect(dlLand.suggestedFilename()).toMatch(/^battle-recap-.*-landscape\.png$/);
            const landPath = await dlLand.path();
            expect(fs.statSync(landPath).size).toBeGreaterThan(10000);
            fs.copyFileSync(landPath, path.join(ARTIFACT_DIR, 'verified_canvas_landscape.png'));

            // Click Back to Scores and ensure navigation back to final scores
            await backBtn.click();
            await expect(historyBtn).toBeVisible();
        } finally {
            for (const ctx of contexts) {
                await ctx.close().catch(() => {});
            }
        }
    });
});
