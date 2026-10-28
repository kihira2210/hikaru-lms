import { Router } from 'express';
import { AIGeneratorController } from './controllers/AIGeneratorController';
import { authenticateJWT } from '../../middlewares/auth.middleware';

const aiGeneratorController = new AIGeneratorController();

export const aiRouter = Router();

aiRouter.use(authenticateJWT);

aiRouter.get('/quota', aiGeneratorController.getQuota);
aiRouter.post('/quiz-gen', aiGeneratorController.generateQuiz);
aiRouter.post('/distractor', aiGeneratorController.generateDistractors);
aiRouter.post('/analyze-attempt', aiGeneratorController.analyzeAttempt);
