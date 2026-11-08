import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { authRouter, userRouter } from './modules/identity/identity.routes';
import { orgRouter } from './modules/organization/organization.routes';
import { contentRouter } from './modules/content/content.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { adminRouter } from './modules/admin/admin.routes';

dotenv.config();

/**
 * Enable safe JSON serialization for Prisma BigInt fields (e.g., storageUsed, storageLimit).
 */
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:5173',
      'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({
    status: 'OK',
    service: 'Hikaru LMS API Gateway',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/user', userRouter);
app.use('/api/v1/org', orgRouter);
app.use('/api/v1/content', contentRouter);
app.use('/api/v1/ai', aiRouter);
app.use('/api/v1/admin', adminRouter);

app.listen(PORT, () => {
  console.log(`[Hikaru BE] Server running on http://localhost:${PORT}`);
});