// Load environment variables before any module reads process.env at import time
import 'dotenv/config';
import express from 'express';
import cors, { type CorsOptions } from 'cors';
import { authRouter, userRouter } from './modules/identity/identity.routes';
import { orgRouter } from './modules/organization/organization.routes';
import { contentRouter } from './modules/content/content.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { adminRouter } from './modules/admin/admin.routes';

/**
 * Enable safe JSON serialization for Prisma BigInt fields (e.g., storageUsed, storageLimit).
 */
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';

/** Local dev origins (Vite dev server on 3000/5173), allowed outside production only. */
const DEV_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

/**
 * Builds the CORS allow-list from the comma-separated `CORS_ORIGIN` variable
 * (e.g. "https://hikaru.vercel.app,https://hikaru-git-main.vercel.app"), plus localhost in dev.
 * @returns Normalized origins without trailing slashes.
 */
function resolveAllowedOrigins(): string[] {
  const configured = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return isProduction ? configured : [...new Set([...configured, ...DEV_ORIGINS])];
}

const allowedOrigins = resolveAllowedOrigins();

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Non-browser clients (curl, Render health checks) send no Origin header
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
};

const app = express();

app.use(cors(corsOptions));
app.use(express.json({ limit: '256kb' }));

/**
 * Lightweight liveness probe for Render health checks and pre-demo wake-up.
 * @returns 200 with `{ status: 'ok', timestamp }`.
 */
const healthHandler: express.RequestHandler = (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
};
app.get('/health', healthHandler);
app.get('/api/v1/health', healthHandler);

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/user', userRouter);
app.use('/api/v1/org', orgRouter);
app.use('/api/v1/content', contentRouter);
app.use('/api/v1/ai', aiRouter);
app.use('/api/v1/admin', adminRouter);

app.listen(PORT, HOST, () => {
  console.log(`[Hikaru BE] Server listening on http://${HOST}:${PORT}`);
  console.log(`[Hikaru BE] CORS allowed origins: ${allowedOrigins.join(', ') || '(none)'}`);
});
