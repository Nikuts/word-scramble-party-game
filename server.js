import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { initAiClient } from './geminiService.js';
import { registerEventHandlers } from './game/handlers.js';
import { getGame, startGarbageCollector, stopGarbageCollector, stopEventLoopMonitor } from './game/manager.js';
import { terminateWordBankWorker } from './game/services/battleService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize the AI client (supports GEMINI_API_KEY and API_KEY)
initAiClient();

// Start periodic inactive game cleanup (runs every 30 minutes)
startGarbageCollector(30 * 60 * 1000);

const app = express();

// Baseline HTTP security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
});

// Enable Gzip/Deflate compression for all HTTP responses
app.use(compression({
    filter: (req, res) => {
        if (req.headers['x-no-compression']) return false;
        return compression.filter(req, res);
    },
    threshold: 1024 // Only compress responses > 1KB
}));

const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean)
    : "*";

const server = http.createServer(app);
const io = new SocketIOServer(server, {
    cors: {
        origin: corsOrigins.length === 0 ? "*" : corsOrigins,
        methods: ["GET", "POST"]
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 60000,
    perMessageDeflate: false // Disable per-message deflate to eliminate CPU compression overhead on frequent timer/vote packets
});

// Register all socket.io event handlers
io.on('connection', (socket) => {
    registerEventHandlers(io, socket);
});

// Ephemeral Option A Host TV TTS audio stream (never cached or embedded in Socket.IO state)
app.get('/api/games/:gameId/audio/:clipId', (req, res) => {
    const gameId = String(req.params.gameId || '').toUpperCase();
    const clipId = String(req.params.clipId || '');
    if (!/^[A-Z0-9]{4}$/.test(gameId) || !/^[a-f0-9]{16,32}$/.test(clipId)) {
        return res.status(404).end();
    }
    const game = getGame(gameId);
    const ttsAudio = game?.finaleTtsAudio;
    if (!ttsAudio || ttsAudio.clipId !== clipId || !Buffer.isBuffer(ttsAudio.buffer)) {
        return res.status(404).end();
    }
    res.setHeader('Content-Type', ttsAudio.mimeType || 'audio/wav');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(ttsAudio.buffer.length));
    return res.end(ttsAudio.buffer);
});

// Ephemeral Cloudflare Workers AI Finale Poster image stream (never cached or embedded in Socket.IO state)
app.get('/api/games/:gameId/poster/:clipId', (req, res) => {
    const gameId = String(req.params.gameId || '').toUpperCase();
    const clipId = String(req.params.clipId || '');
    if (!/^[A-Z0-9]{4,8}$/.test(gameId) || !/^[a-f0-9]{16,32}$/.test(clipId)) {
        return res.status(404).end();
    }
    const game = getGame(gameId);
    const posterImg = game?.finalePosterImage;
    if (!posterImg || posterImg.clipId !== clipId || !Buffer.isBuffer(posterImg.buffer)) {
        return res.status(404).end();
    }
    res.setHeader('Content-Type', posterImg.mimeType || 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600, immutable');
    res.setHeader('Content-Length', String(posterImg.buffer.length));
    return res.end(posterImg.buffer);
});

const PORT = process.env.PORT || 3000;
const viteCacheDir = Number(PORT) === 3000
    ? 'node_modules/.vite'
    : path.join(__dirname, 'node_modules', `.vite-${PORT}`);
const viteServerConfig = process.env.DISABLE_HMR === '1'
    ? { middlewareMode: true, hmr: false, ws: false }
    : {
        middlewareMode: true,
        hmr: { port: Number(process.env.HMR_PORT) || ((Number(PORT) || 3000) + 21678) }
    };

const isProduction = process.env.NODE_ENV === 'production';
const distPath = path.join(__dirname, 'dist');
const distExists = fs.existsSync(distPath);
let viteDevServer = null;

if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    viteDevServer = await createViteServer({
        cacheDir: viteCacheDir,
        server: viteServerConfig,
        appType: 'spa'
    });
    app.use(viteDevServer.middlewares);
} else if (distExists) {
    const assetsDirSegment = `${path.sep}assets${path.sep}`;
    app.use(express.static(distPath, {
        maxAge: '1d',
        setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            } else if (filePath.includes(assetsDirSegment)) {
                res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else {
                res.setHeader('Cache-Control', 'public, max-age=86400');
            }
        }
    }));
    app.get('*', (req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(distPath, 'index.html'));
    });
} else {
    console.warn("[Server] Production mode requested but dist/ not found. Falling back to Vite dev middleware.");
    const { createServer: createViteServer } = await import('vite');
    viteDevServer = await createViteServer({
        cacheDir: viteCacheDir,
        server: viteServerConfig,
        appType: 'spa'
    });
    app.use(viteDevServer.middlewares);
}

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

async function handleShutdown() {
    setTimeout(() => process.exit(0), 250).unref();
    try { stopGarbageCollector(); } catch {}
    try { stopEventLoopMonitor(); } catch {}
    try { terminateWordBankWorker(); } catch {}
    try { io?.close?.(); } catch {}
    try { await viteDevServer?.close?.(); } catch {}
    try { server.closeAllConnections?.(); } catch {}
    server.close(() => process.exit(0));
}
process.on('SIGINT', handleShutdown);
process.on('SIGTERM', handleShutdown);
