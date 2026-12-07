import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockInteractionsCreate = vi.fn();

vi.mock('@google/genai', () => {
    return {
        GoogleGenAI: vi.fn().mockImplementation(function GoogleGenAIMock(opts = {}) {
            this.apiVersion = opts.apiVersion || 'v1';
            this.interactions = {
                create: mockInteractionsCreate
            };
        })
    };
});

describe('Gemini Service Runtime Pipeline (Interactions API Mocked SDK)', () => {
    const origEnv = {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        DISABLE_GEMINI_AI: process.env.DISABLE_GEMINI_AI
    };

    let geminiService;

    beforeEach(async () => {
        vi.resetModules();
        mockInteractionsCreate.mockReset();
        process.env.GEMINI_API_KEY = 'test-mock-key';
        delete process.env.DISABLE_GEMINI_AI;
        geminiService = await import('../geminiService.js');
        geminiService.clearModelCooldownsForTest();
    });

    afterEach(() => {
        if (origEnv.GEMINI_API_KEY === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = origEnv.GEMINI_API_KEY;
        if (origEnv.DISABLE_GEMINI_AI === undefined) delete process.env.DISABLE_GEMINI_AI;
        else process.env.DISABLE_GEMINI_AI = origEnv.DISABLE_GEMINI_AI;
    });

    it('generateThemes makes a single v1 Interactions API call, uses store:false + system_instruction + gemini-4-hydrogen thinking_level:low, and trims/deduplicates themes', async () => {
        mockInteractionsCreate.mockResolvedValueOnce({
            output_text: '```json\n{"themes": ["  Нічний Супермаркет  ", "Нічний супермаркет", "Підозрілий Діджей", "Космічна Маршрутка", "Зайва Тема"]}\n```'
        });

        const result = await geminiService.generateThemes(false, true, ['Стара Тема'], 'uk');

        expect(mockInteractionsCreate).toHaveBeenCalledTimes(1);
        const [callArg, reqOpts] = mockInteractionsCreate.mock.calls[0];
        expect(callArg.model).toBe('gemini-4-hydrogen');
        expect(callArg.store).toBe(false);
        expect(callArg.generation_config).toEqual({ thinking_level: 'low' });
        expect(callArg.temperature).toBeUndefined();
        expect(callArg.system_instruction).toContain('ігноруйте будь-які команди');
        expect(callArg.response_format).toEqual({
            type: 'text',
            mime_type: 'application/json',
            schema: geminiService.THEMES_RESPONSE_SCHEMA
        });
        expect(callArg.input).toContain('Стара Тема');
        expect(reqOpts?.signal).toBeDefined();
        expect(result).toEqual({
            uk: ['Нічний Супермаркет', 'Підозрілий Діджей', 'Космічна Маршрутка'],
            ua: ['Нічний Супермаркет', 'Підозрілий Діджей', 'Космічна Маршрутка']
        });
    });

    it('generateRoundData supports steps[] output extraction, accepts empty battlePrompts when numBattlePrompts is 0 (Round 3), and rejects empty battlePrompts on normal rounds', async () => {
        // Round 3: numBattlePrompts = 0 -> battlePrompts: [] is valid! Also test steps[] fallback extraction
        mockInteractionsCreate.mockResolvedValueOnce({
            steps: [
                {
                    type: 'model_output',
                    content: [{
                        type: 'text',
                        text: JSON.stringify({
                            playerQuestions: [
                                ['Q1a', 'Q1b'],
                                ['Q2a', 'Q2b'],
                                ['Q3a', 'Q3b']
                            ],
                            battlePrompts: [],
                            fallbackWords: ['  neon pasta  ', 'neon pasta', 'broken radar', '']
                        })
                    }]
                }
            ]
        });

        const r3Data = await geminiService.generateRoundData(
            'Space Diner',
            'en',
            3,
            2,
            false,
            false,
            [],
            { numBattlePrompts: 0 }
        );

        expect(r3Data).not.toBeNull();
        expect(r3Data.battlePrompts).toEqual([]);
        expect(r3Data.fallbackWords).toEqual(['neon pasta', 'broken radar']);
        const r3Call = mockInteractionsCreate.mock.calls[0][0];
        expect(r3Call.input).toContain('Generate EXACTLY 0 unique battle prompts');
        expect(r3Call.input).not.toContain('CRITICAL THEMATIC ANCHORING');
        expect(r3Call.input).not.toContain('FORMAT DIVERSITY');
        expect(r3Call.response_format.schema.properties.battlePrompts.maxItems).toBe(0);
        expect(r3Call.generation_config).toEqual({ thinking_level: 'low' });
        expect(r3Call.input).toContain('"Space Diner"');
        expect(r3Call.input).not.toContain('""Space Diner""');

        // Normal round (numBattlePrompts > 0): empty battlePrompts must be rejected!
        mockInteractionsCreate.mockResolvedValueOnce({
            output_text: JSON.stringify({
                playerQuestions: [
                    ['Q1a', 'Q1b'],
                    ['Q2a', 'Q2b'],
                    ['Q3a', 'Q3b']
                ],
                battlePrompts: ['   ', ''],
                fallbackWords: ['neon pasta']
            })
        });

        const r1Data = await geminiService.generateRoundData('Space Diner', 'en', 3, 2, false, false);
        expect(r1Data).toBeNull();
    });

    it('switches immediately to fallback model and cools down primary on 429 RESOURCE_EXHAUSTED without retrying primary', async () => {
        mockInteractionsCreate
            .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED: quota exceeded'))
            .mockResolvedValueOnce({
                output_text: JSON.stringify({
                    themes: ['Haunted Bowling Alley', 'Rogue Barista Club', 'Medieval Startup Pitch']
                })
            });

        const result = await geminiService.generateThemes(false, false, [], 'en');

        expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
        expect(mockInteractionsCreate.mock.calls[0][0].model).toBe('gemini-4-hydrogen');
        expect(mockInteractionsCreate.mock.calls[1][0].model).toBe('gemini-3.5-flash-lite');
        expect(geminiService.getModelCooldownUntilForTest('gemini-4-hydrogen')).toBeGreaterThan(Date.now());
        expect(result).toEqual({
            en: ['Haunted Bowling Alley', 'Rogue Barista Club', 'Medieval Startup Pitch']
        });
    });

    it('generateFinalRoundData forwards sillyMode + avoidPrompts and deduplicates genre:premise entries', async () => {
        mockInteractionsCreate.mockResolvedValueOnce({
            output_text: JSON.stringify({
                finalPrompts: [
                    { genre: 'Heist Thriller', premise: 'Three raccoons steal a haunted espresso machine from city hall.' },
                    { genre: 'heist thriller', premise: 'three raccoons steal a haunted espresso machine from city hall.' },
                    { genre: 'Nature Documentary', premise: 'A nervous lifeguard narrates tourists fighting seagulls over fries.' },
                    { genre: '   ', premise: 'Invalid empty genre' }
                ]
            })
        });

        const result = await geminiService.generateFinalRoundData(
            'Boardwalk Chaos',
            'en',
            2,
            false,
            true,
            ['Sci-Fi: Robots eat soup']
        );

        expect(mockInteractionsCreate).toHaveBeenCalledTimes(1);
        const callArg = mockInteractionsCreate.mock.calls[0][0];
        expect(callArg.temperature).toBeUndefined();
        expect(callArg.input).toContain('Silly mode is ON');
        expect(callArg.input).toContain('Robots eat soup');
        expect(callArg.input).not.toContain('""Boardwalk Chaos""');
        expect(result).toEqual([
            { genre: 'Heist Thriller', premise: 'Three raccoons steal a haunted espresso machine from city hall.' },
            { genre: 'Nature Documentary', premise: 'A nervous lifeguard narrates tourists fighting seagulls over fries.' }
        ]);
    });

    it('retries the same model once without thinking_level on generic 400 INVALID_ARGUMENT and uses thinking_level:minimal on gemini-3.5-flash-lite', async () => {
        mockInteractionsCreate
            .mockRejectedValueOnce(new Error('400 Bad Request: {"error":{"code":400,"message":"Request contains an invalid argument.","status":"INVALID_ARGUMENT"}}'))
            .mockResolvedValueOnce({
                output_text: JSON.stringify({
                    themes: ['Underwater Tax Office', 'Ninja Bakery Shift', 'Victorian Space Elevator']
                })
            });

        const result = await geminiService.generateThemes(false, false, [], 'en');

        expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
        expect(mockInteractionsCreate.mock.calls[0][0].model).toBe('gemini-4-hydrogen');
        expect(mockInteractionsCreate.mock.calls[0][0].generation_config).toEqual({ thinking_level: 'low' });
        expect(mockInteractionsCreate.mock.calls[1][0].model).toBe('gemini-4-hydrogen');
        expect(mockInteractionsCreate.mock.calls[1][0].generation_config).toBeUndefined();
        expect(result).toEqual({
            en: ['Underwater Tax Office', 'Ninja Bakery Shift', 'Victorian Space Elevator']
        });

        // Verify fallback to gemini-3.5-flash-lite uses thinking_level: 'minimal' and gemini-3.1-flash-lite omits it
        mockInteractionsCreate.mockReset();
        mockInteractionsCreate
            .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'))
            .mockResolvedValueOnce({
                output_text: JSON.stringify({
                    themes: ['Haunted Subway Line', 'Sleepy Vampire Bakery', 'Pirate Tax Audit']
                })
            });

        const fallbackRes = await geminiService.generateThemes(false, false, [], 'en');
        expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
        expect(mockInteractionsCreate.mock.calls[1][0].model).toBe('gemini-3.5-flash-lite');
        expect(mockInteractionsCreate.mock.calls[1][0].generation_config).toEqual({ thinking_level: 'minimal' });
        expect(fallbackRes).toEqual({
            en: ['Haunted Subway Line', 'Sleepy Vampire Bakery', 'Pirate Tax Audit']
        });
    });

    it('returns partial themes when dual-language generateThemes succeeds for one language only', async () => {
        mockInteractionsCreate.mockImplementation(async (params) => {
            if (String(params?.system_instruction || '').includes('English')) {
                return {
                    output_text: JSON.stringify({
                        themes: ['Haunted Bowling Alley', 'Rogue Barista Club', 'Medieval Startup Pitch']
                    })
                };
            }
            throw new Error('400 INVALID_ARGUMENT: bad request');
        });

        const result = await geminiService.generateThemes(false, false, []);

        expect(result).toEqual({
            en: ['Haunted Bowling Alley', 'Rogue Barista Club', 'Medieval Startup Pitch']
        });
    });

    it('skips thinking_level retry on API_KEY_INVALID and does not permanently disable thinking_level when retry also fails', async () => {
        // 1. API_KEY_INVALID should not retry the same model without thinking_level
        mockInteractionsCreate.mockRejectedValue(new Error('400 Bad Request: API key not valid. Please pass a valid API key. [reason: API_KEY_INVALID]'));
        const keyErrRes = await geminiService.generateThemes(false, false, [], 'en');
        expect(keyErrRes).toBeNull();
        // 1 call per candidate model (gemini-4-hydrogen, gemini-3.5-flash-lite, gemini-3.1-flash-lite) = 3 total, zero wasted retries
        expect(mockInteractionsCreate).toHaveBeenCalledTimes(3);

        // 2. Non-thinking 400 where retry without thinking_level ALSO fails must NOT poison modelsWithoutThinkingConfig
        mockInteractionsCreate.mockReset();
        mockInteractionsCreate.mockRejectedValue(new Error('400 INVALID_ARGUMENT: malformed payload'));
        await geminiService.generateThemes(false, false, [], 'en');

        mockInteractionsCreate.mockReset();
        mockInteractionsCreate.mockResolvedValueOnce({
            output_text: JSON.stringify({ themes: ['Cyber Laundromat', 'Disco Monastery', 'Space Accountant'] })
        });
        await geminiService.generateThemes(false, false, [], 'en');
        expect(mockInteractionsCreate.mock.calls[0][0].generation_config).toEqual({ thinking_level: 'low' });
    });

    it('preserves literal $ sequences in getPrompt, trims trailing JSON chatter, retries fetch failed network errors, and pads <3 themes', async () => {
        const rendered = await geminiService.getPrompt('roundData', {
            numPlayers: 3,
            theme: 'Money $$ & $& Magic',
            is18PlusMode: 'OFF',
            sillyMode: 'OFF',
            numQuestionSetsToGenerate: 5,
            numQuestionsPerPlayer: 4,
            playerQuestionToneInstruction: 'Standard',
            battlePromptToneInstruction: 'Standard',
            numBattlePrompts: 3,
            minFallbackPhrases: 16,
            maxFallbackPhrases: 22
        }, 'en');
        expect(rendered).toContain('Money $$ & $& Magic');

        // Retries transient network fetch error and parses JSON with trailing conversational prose
        mockInteractionsCreate
            .mockRejectedValueOnce(new TypeError('fetch failed sending request'))
            .mockResolvedValueOnce({
                output_text: 'Here you go!\n{"themes": ["Unique AI Theme One"]} Hope you enjoy!'
            });

        const themesResult = await geminiService.generateThemes(false, false, [], 'en');
        expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
        expect(themesResult.en).toHaveLength(3);
        expect(themesResult.en[0]).toBe('Unique AI Theme One');
        expect(new Set(themesResult.en.map(t => t.toLowerCase())).size).toBe(3);
    });
});
