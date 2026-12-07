// src/lib/dev/mockData.js
import { AVATARS } from '../config.js';

export const MOCK_PLAYERS_3_LOW_SCORE = [
    { id: 'p1', name: 'Alice', avatar: '🦊', isHost: true, isReady: true, isConnected: true, socketId: 'sock_p1', score: 1500 },
    { id: 'p2', name: 'Bob', avatar: '🐸', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p2', score: 150 },
    { id: 'p3', name: 'Charlie', avatar: '🤖', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p3', score: 0 }
];

export const MOCK_PLAYERS_6 = [
    { id: 'p1', name: 'Alice', avatar: '🦊', isHost: true, isReady: true, isConnected: true, socketId: 'sock_p1', score: 2800 },
    { id: 'p2', name: 'Bob', avatar: '🐸', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p2', score: 2400 },
    { id: 'p3', name: 'Charlie', avatar: '🤖', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p3', score: 1950 },
    { id: 'p4', name: 'Diana', avatar: '🧙', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p4', score: 2200 },
    { id: 'p5', name: 'Evan', avatar: '🐶', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p5', score: 1800 },
    { id: 'p6', name: 'Fiona', avatar: '🐱', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p6', score: 2100 }
];

export const MOCK_PLAYERS_14 = [
    { id: 'p1', name: 'Alice', avatar: '🦊', isHost: true, isReady: true, isConnected: true, socketId: 'sock_p1', score: 2800 },
    { id: 'p2', name: 'Bob', avatar: '🐸', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p2', score: 2400 },
    { id: 'p3', name: 'Charlie', avatar: '🤖', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p3', score: 1950 },
    { id: 'p4', name: 'Diana', avatar: '🧙', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p4', score: 2200 },
    { id: 'p5', name: 'Evan', avatar: '🐶', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p5', score: 1800 },
    { id: 'p6', name: 'Fiona', avatar: '🐱', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p6', score: 2100 },
    { id: 'p7', name: 'George', avatar: '👽', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p7', score: 1650 },
    { id: 'p8', name: 'Hannah', avatar: '🦆', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p8', score: 2300 },
    { id: 'p9', name: 'Ivan', avatar: '⚒️', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p9', score: 1900 },
    { id: 'p10', name: 'Julia', avatar: '👺', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p10', score: 2750 },
    { id: 'p11', name: 'Kevin', avatar: '🛡️', isHost: false, isReady: false, isConnected: true, socketId: 'sock_p11', score: 1400 },
    { id: 'p12', name: 'Luna', avatar: '🍄', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p12', score: 2150 },
    { id: 'p13', name: 'Max', avatar: '🦜', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p13', score: 1750 },
    { id: 'p14', name: 'Nora', avatar: '🐧', isHost: false, isReady: true, isConnected: true, socketId: 'sock_p14', score: 2050 }
];

export const MOCK_PLAYERS = MOCK_PLAYERS_6;

export const MOCK_WORD_BANK_EN = [
    { word: 'giant', authorId: 'p2', isBonus: false },
    { word: 'laser', authorId: 'p3', isBonus: false },
    { word: 'potato', authorId: 'p4', isBonus: false },
    { word: 'screaming', authorId: 'p2', isBonus: false },
    { word: 'internally', authorId: 'p3', isBonus: false },
    { word: 'at', authorId: 'p5', isBonus: false },
    { word: 'maximum', authorId: 'p4', isBonus: false },
    { word: 'volume', authorId: 'p2', isBonus: false },
    { word: 'secretly', authorId: 'p5', isBonus: false },
    { word: 'stole', authorId: 'p3', isBonus: false },
    { word: 'all', authorId: 'p4', isBonus: false },
    { word: 'the', authorId: 'p2', isBonus: false },
    { word: 'hot', authorId: 'p3', isBonus: false },
    { word: 'pizzas', authorId: 'p5', isBonus: false },
    { word: 'because', authorId: 'p4', isBonus: false },
    { word: 'dragons', authorId: 'p2', isBonus: false },
    { word: 'love', authorId: 'p3', isBonus: false },
    { word: 'spicy', authorId: 'p4', isBonus: false },
    { word: 'cheese', authorId: 'p5', isBonus: false },
    { word: 'and', authorId: 'p2', isBonus: false },
    { word: 'never', authorId: 'p3', isBonus: false },
    { word: 'apologize', authorId: 'p4', isBonus: false },
    { word: 'under', authorId: 'p5', isBonus: false },
    { word: 'any', authorId: 'p2', isBonus: false },
    { word: 'circumstances', authorId: 'p3', isBonus: false },
    { word: 'with', authorId: 'p4', isBonus: false },
    { word: 'fluffy', authorId: 'p5', isBonus: false },
    { word: 'slippers', authorId: 'p2', isBonus: false },
    { word: 'very', authorId: 'p3', isBonus: false },
    { word: 'dangerously', authorId: 'p4', isBonus: false },
    { word: 'unstable', authorId: 'p5', isBonus: false },
    { word: 'disco', authorId: 'p2', isBonus: false },
    { word: 'champion', authorId: 'p3', isBonus: false },
    { word: 'flying', authorId: 'p4', isBonus: false },
    { word: 'badger', authorId: 'p5', isBonus: false }
];

export const MOCK_WORD_BANK_UA = [
    { word: 'гігантська', authorId: 'p2', isBonus: false },
    { word: 'лазерна', authorId: 'p3', isBonus: false },
    { word: 'картопля', authorId: 'p4', isBonus: false },
    { word: 'кричить', authorId: 'p2', isBonus: false },
    { word: 'в', authorId: 'p3', isBonus: false },
    { word: 'подушку', authorId: 'p5', isBonus: false },
    { word: 'на', authorId: 'p4', isBonus: false },
    { word: 'повну', authorId: 'p2', isBonus: false },
    { word: 'гучність', authorId: 'p3', isBonus: false },
    { word: 'таємно', authorId: 'p5', isBonus: false },
    { word: 'викрала', authorId: 'p3', isBonus: false },
    { word: 'всю', authorId: 'p4', isBonus: false },
    { word: 'гарячу', authorId: 'p2', isBonus: false },
    { word: 'піцу', authorId: 'p3', isBonus: false },
    { word: 'бо', authorId: 'p5', isBonus: false },
    { word: 'дракони', authorId: 'p4', isBonus: false },
    { word: 'обожнюють', authorId: 'p2', isBonus: false },
    { word: 'гострий', authorId: 'p3', isBonus: false },
    { word: 'сир', authorId: 'p4', isBonus: false },
    { word: 'і', authorId: 'p5', isBonus: false },
    { word: 'ніколи', authorId: 'p2', isBonus: false },
    { word: 'не', authorId: 'p3', isBonus: false },
    { word: 'вибачаються', authorId: 'p4', isBonus: false },
    { word: 'за', authorId: 'p5', isBonus: false },
    { word: 'свої', authorId: 'p2', isBonus: false },
    { word: 'пухнасті', authorId: 'p3', isBonus: false },
    { word: 'капці', authorId: 'p4', isBonus: false },
    { word: 'дуже', authorId: 'p5', isBonus: false },
    { word: 'небезпечно', authorId: 'p2', isBonus: false },
    { word: 'святковий', authorId: 'p3', isBonus: false },
    { word: 'борсук', authorId: 'p4', isBonus: false },
    { word: 'раптом', authorId: 'p5', isBonus: false },
    { word: 'переміг', authorId: 'p2', isBonus: false }
];

export const MOCK_SUPERLATIVES_OBJECT = {
    ammoFactory: { playerId: 'p2', value: 500 },
    rainbowAlchemist: { playerId: 'p1', value: 4 },
    cleanSweeper: { playerId: 'p3', value: 2 },
    ghostwriter: { playerId: 'p2', playerIds: ['p2', 'p4'], value: 3 },
    secretAdmirer: { playerId: 'p1', targetPlayerId: 'p5', value: 4, total: 5, rate: 80 },
    comebackKid: { playerId: 'p3', value: 5, fromRank: 8, toRank: 3 },
    quickdraw: { playerId: 'p1', value: 9, ms: 9200 },
    buzzerBeater: { playerId: 'p6', value: 2, ms: 1800 },
    crowdPleaser: { playerId: 'p2', value: 7 },
    promptPirate: { playerId: 'p4', value: 6 },
    minimalist: { playerId: 'p4', count: 5 },
    shakespeare: { playerId: 'p5', count: 14 },
    bricklayer: { playerId: 'p6', count: 11 }
};

export const MOCK_SUPERLATIVES = [
    {
        title: "Clean Sweeper",
        title_uk: "Гроза Раундів",
        description: "Won 100% of votes in 2 or more battles.",
        description_uk: "Здобув 100% голосів у двох або більше битвах.",
        playerId: "p4",
        playerName: "Diana",
        avatar: "🐱",
        icon: "🧹"
    },
    {
        title: "Ammo Factory",
        title_uk: "Збройовий Барон",
        description: "Contributed the most words used in winning answers (+350 royalties).",
        description_uk: "Надав найбільше слів для переможних відповідей (+350 роялті).",
        playerId: "p2",
        playerName: "Bob",
        avatar: "🐸",
        icon: "🏭"
    },
    {
        title: "Rainbow Alchemist",
        title_uk: "Веселковий Алхімік",
        description: "Crafted answers uniting words from 4 different players.",
        description_uk: "Створив відповіді зі слів 4 різних авторів.",
        playerId: "p1",
        playerName: "Alice",
        avatar: "🦊",
        icon: "🌈"
    }
];

export const MOCK_ACTIVE_BATTLE_DUO = {
    id: 'b-1-0',
    prompt: 'Warning sign on the office coffee mug:',
    competitors: ['p1', 'p2'],
    formatConfig: { type: 'single_line' },
    answers: {
        p1: 'giant laser potato under cheese',
        p2: 'screaming fluffy badger disco champion'
    },
    votes: { p3: 'p2', p4: 'p1' }
};

export const MOCK_ACTIVE_BATTLE_TRIO = {
    id: 'b-1-0',
    prompt: 'Warning sign on the office coffee mug:',
    competitors: ['p1', 'p2', 'p3'],
    formatConfig: { type: 'single_line' },
    answers: {
        p1: 'giant laser potato under cheese',
        p2: 'screaming fluffy badger disco champion',
        p3: 'never apologize with hot pizzas'
    },
    votes: { p4: 'p2', p5: 'p2', p6: 'p1' }
};

export const MOCK_ACTIVE_BATTLE_QUAD = {
    id: 'b-1-0',
    prompt: 'Warning sign on the office coffee mug:',
    competitors: ['p1', 'p2', 'p3', 'p4'],
    formatConfig: { type: 'single_line' },
    answers: {
        p1: 'giant laser potato under cheese',
        p2: 'screaming fluffy badger disco champion',
        p3: 'never apologize with hot pizzas',
        p4: 'unleash turbo ducks across the universe'
    },
    votes: { p5: 'p2', p6: 'p1', p7: 'p4', p8: 'p2' }
};

export const MOCK_ACTIVE_BATTLE_REVEAL = {
    id: 'b-1-0',
    prompt: 'Warning sign on the office coffee mug:',
    competitors: ['p1', 'p2', 'p3'],
    formatConfig: { type: 'single_line' },
    answers: {
        p1: 'giant laser potato under cheese',
        p2: 'screaming fluffy badger disco champion',
        p3: 'never apologize with hot pizzas'
    },
    annotatedAnswers: {
        p1: {
            words: [
                { text: 'giant', authorIndex: 1 },
                { text: 'laser', authorIndex: 2 },
                { text: 'potato', authorIndex: 3 },
                { text: 'under', authorIndex: 4 },
                { text: 'cheese', authorIndex: 1 }
            ]
        },
        p2: {
            words: [
                { text: 'screaming', authorIndex: 0 },
                { text: 'fluffy', authorIndex: 2 },
                { text: 'badger', authorIndex: 3 },
                { text: 'disco', authorIndex: 0 },
                { text: 'champion', authorIndex: 2 }
            ]
        },
        p3: {
            words: [
                { text: 'never', authorIndex: 0 },
                { text: 'apologize', authorIndex: 1 },
                { text: 'with', authorIndex: 3 },
                { text: 'hot', authorIndex: 1 },
                { text: 'pizzas', authorIndex: 4 }
            ]
        }
    },
    votes: { p4: 'p2', p5: 'p2', p6: 'p1' },
    winnerId: 'p2',
    pointsAwarded: {
        p1: 250,
        p2: 1450,
        p3: 100
    },
    scoreBreakdown: {
        p1: { votes: 1, votePoints: 250, winBonus: 0, sweepBonus: 0, rainbowBonus: 0 },
        p2: { votes: 2, votePoints: 500, winBonus: 500, sweepBonus: 0, rainbowBonus: 450 },
        p3: { votes: 0, votePoints: 0, winBonus: 0, sweepBonus: 0, rainbowBonus: 100 }
    }
};

export function getMockFinaleSpotlightData(finaleMode = 'movie', lang = 'en', players = []) {
    const isUk = lang === 'uk' || lang === 'ua';
    const sorted = [...(players || [])].sort((a, b) => (b.score || 0) - (a.score || 0));
    const creator = sorted.find(p => p.id === 'p4') || sorted[2] || sorted[0] || { id: 'p3', name: isUk ? 'Аліса' : 'Alice', avatar: '🦊' };
    const brickAuthor = sorted[sorted.length - 1] || { name: isUk ? 'Фіона' : 'Fiona' };
    const voter = sorted[1] || { name: isUk ? 'Боб' : 'Bob' };

    const posterMap = {
        movie: {
            accent: '#00CFFD',
            secondary: '#FF00A8',
            en: { genre: 'NORDIC ACTION THRILLER', title: 'ALLEN WRENCH OF DESTINY', tagline: 'Three hours in the showroom. One missing wooden dowel. Zero survivors.', stamp: 'RATED R FOR RAGE', critic: '4.9★ · "Utterly Unhinged Cinema"' },
            uk: { genre: 'СКАНДИНАВСЬКИЙ БОЙОВИК', title: 'ШЕСТИГРАННИК ДОЛІ', tagline: 'Три години в лабіринті. Один зайвий шуруп. Нуль шансів на порятунок.', stamp: 'ХІТ СЕЗОНУ', critic: '4.9★ · «Абсолютний кінохаос»' },
            svgScene: '<defs><linearGradient id="mSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1a0b3b"/><stop offset="65%" stop-color="#6b145b"/><stop offset="100%" stop-color="#ff2a85"/></linearGradient><linearGradient id="mSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffe066"/><stop offset="100%" stop-color="#ff00a8"/></linearGradient></defs><rect width="320" height="190" fill="url(#mSky)"/><circle cx="160" cy="108" r="56" fill="url(#mSun)"/><rect x="96" y="106" width="128" height="4" fill="#3a0d47"/><rect x="96" y="116" width="128" height="6" fill="#3a0d47"/><rect x="96" y="128" width="128" height="8" fill="#3a0d47"/><polygon points="0,190 0,145 75,115 135,148 205,112 275,146 320,130 320,190" fill="#0d0a1f"/><path d="M128 38 L206 38 L206 56 L150 56 L150 156 L128 156 Z" fill="#00cffd" stroke="#ffffff" stroke-width="2.5"/><path d="M104 92 C82 78, 80 54, 96 42 C96 56, 102 68, 118 74 Z" fill="#fde047" stroke="#090814" stroke-width="2"/><path d="M216 92 C238 78, 240 54, 224 42 C224 56, 218 68, 202 74 Z" fill="#fde047" stroke="#090814" stroke-width="2"/>'
        },
        product: {
            accent: '#FACC15',
            secondary: '#FF2A85',
            en: { genre: 'AS SEEN ON TV', title: 'INSTANT EXCUSE TOASTER 3000', tagline: '★☆☆☆☆ "Burnt my bagel AND emailed my boss that I joined a monastery."', stamp: 'AS SEEN ON TV', critic: '★☆☆☆☆ · Verified Chaos Purchase' },
            uk: { genre: 'МАГАЗИН НА ДИВАНІ', title: 'ТОСТЕР МИТТЄВИХ ВІДМАЗОК 3000', tagline: '★☆☆☆☆ «Спалив круасан і сам написав шефу, що я пішов у монастир.»', stamp: 'ХІТ ПРОДАЖІВ', critic: '★☆☆☆☆ · Поверненню не підлягає' },
            svgScene: '<defs><radialGradient id="pBurst" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#facc15" stop-opacity="0.9"/><stop offset="55%" stop-color="#ea580c" stop-opacity="0.5"/><stop offset="100%" stop-color="#130d24"/></radialGradient></defs><rect width="320" height="190" fill="#130d24"/><circle cx="160" cy="98" r="88" fill="url(#pBurst)"/><rect x="102" y="76" width="116" height="78" rx="14" fill="#1e293b" stroke="#facc15" stroke-width="3"/><rect x="114" y="88" width="92" height="54" rx="8" fill="#334155"/><path d="M126 76 L126 42 C126 32, 194 32, 194 42 L194 76 Z" fill="#92400e" stroke="#fde047" stroke-width="2.5"/><circle cx="142" cy="114" r="6" fill="#ff00a8"/><circle cx="178" cy="114" r="6" fill="#ff00a8"/>'
        },
        news: {
            accent: '#FB7185',
            secondary: '#38BDF8',
            en: { genre: 'CHANNEL 9 LIVE', title: 'MAYOR REPLACED BY TALL TABBY', tagline: 'Eyewitness: "Honestly, the 3 AM zoomies budget makes more sense than taxes."', stamp: 'BREAKING LIVE', critic: 'TICKER · LASER POINTERS BANNED' },
            uk: { genre: 'КАНАЛ 9 · НАЖИВО', title: 'МЕРА ЗАМІНИВ КІТ У ПЛАЩІ', tagline: 'Очевидець: «Бюджет на нічний тигидик має більше сенсу, ніж податки.»', stamp: 'ПРЯМИЙ ЕФІР', critic: 'РЯДОК · ЛАЗЕРНІ УКАЗКИ ЗАБОРОНЕНО' },
            svgScene: '<rect width="320" height="190" fill="#0b132b"/><rect x="14" y="88" width="38" height="102" fill="#1c2541"/><rect x="58" y="64" width="44" height="126" fill="#233154"/><rect x="218" y="72" width="42" height="118" fill="#233154"/><circle cx="160" cy="70" r="24" fill="#f59e0b" stroke="#fde68a" stroke-width="2"/><path d="M126 148 L138 94 L182 94 L194 148 Z" fill="#475569" stroke="#94a3b8" stroke-width="2"/><rect x="116" y="142" width="88" height="48" fill="#1e293b" stroke="#fb7185" stroke-width="2"/>'
        }
    };

    const pKey = posterMap[finaleMode] ? finaleMode : 'movie';
    const tpl = posterMap[pKey];
    const loc = isUk ? tpl.uk : tpl.en;

    const finalePoster = {
        battleId: 'b-3-0',
        finaleMode: pKey,
        genre: loc.genre,
        premise: '',
        title: loc.title,
        tagline: loc.tagline,
        creatorId: creator.id,
        creatorName: creator.name,
        creatorAvatar: creator.avatar,
        svgScene: tpl.svgScene,
        stamp: loc.stamp,
        critic: loc.critic,
        accent: tpl.accent,
        secondary: tpl.secondary
    };

    const spotlightRoasts = isUk
        ? [
            {
                badge: 'НАЙКРАЩИЙ ФІНАЛ',
                context: `Автор: ${creator.name}`,
                text: `${creator.name} склеїла три випадкові слова у справжній хіт — зал уже вимагає продовження!`
            },
            {
                badge: 'ПРЕМІЯ «ЦЕГЛА»',
                context: `${brickAuthor.name} · 0 голосів`,
                text: `Окремий уклін ${brickAuthor.name} за роман без жодного голосу, поки ${voter.name} голосував за того самого друга.`
            }
        ]
        : [
            {
                badge: 'FINALE SHOWSTOPPER',
                context: `Pitch by ${creator.name}`,
                text: `${creator.name} stitched random opponent words into an instant classic — somebody greenlight the sequel.`
            },
            {
                badge: 'BRICKLAYER ALERT',
                context: `${brickAuthor.name} · 0 votes`,
                text: `Shoutout to ${brickAuthor.name} for crafting an entire 11-word Tolstoy essay that earned zero votes while ${voter.name} backed one friend all night.`
            }
        ];

    const personalRoast = isUk
        ? 'Твої слова підірвали зал — друзі наступної партії точно ховатимуть від тебе найкращі прикметники!'
        : 'Your wordplay stole the whole lobby — your friends are definitely hiding their best nouns from you next game.';

    return { finalePoster, spotlightRoasts, personalRoast };
}

export function createMockGameState(overrides = {}) {
    return {
        id: 'TEST',
        phase: 'lobby',
        currentRound: 1,
        maxRounds: 3,
        theme: 'Everyday Objects, Epic Backstories',
        language: 'en',
        is18PlusMode: false,
        sillyMode: true,
        players: [...MOCK_PLAYERS],
        preGeneratedThemes: {
            en: ['Everyday Objects, Epic Backstories', 'Bad Excuses For Being Late', 'Haunted 24-Hour Diner'],
            uk: ['Звичайні речі, епічні передісторії', 'Погані виправдання запізнення', 'Цілодобова забігайлівка з привидами'],
            ua: ['Звичайні речі, епічні передісторії', 'Погані виправдання запізнення', 'Цілодобова забігайлівка з привидами']
        },
        playerAnswers: {
            p1: { questions: [{ text: "What is your secret weapon?", answer: "giant laser potato" }] },
            p2: { questions: [{ text: "What is your secret weapon?", answer: "screaming fluffy badger" }] }
        },
        battleSchedule: [MOCK_ACTIVE_BATTLE_TRIO],
        currentVotingBattleIndex: 0,
        currentBattleIndex: 0,
        ...overrides
    };
}
