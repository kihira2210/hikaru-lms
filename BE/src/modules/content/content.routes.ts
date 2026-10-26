import { Router } from 'express';
import { AssessmentController } from './controllers/AssessmentController';
import { CollectionController } from './controllers/CollectionController';
import { LearningMaterialController } from './controllers/LearningMaterialController';
import { authenticateJWT } from '../../middlewares/auth.middleware';

const assessmentController = new AssessmentController();
const collectionController = new CollectionController();
const materialController = new LearningMaterialController();

export const contentRouter = Router();

contentRouter.use(authenticateJWT);

// Static paths are registered before parameterized ones to avoid route shadowing.
contentRouter.get('/list', collectionController.listContents);
contentRouter.get('/search', collectionController.searchContents);
contentRouter.get('/attempts/my', assessmentController.getMyAttempts);
contentRouter.get('/attempts/:id', assessmentController.getAttemptDetail);

contentRouter.post('/quiz', assessmentController.createQuiz);
contentRouter.get('/quiz/:id', assessmentController.getQuizById);
contentRouter.put('/quiz/:id', assessmentController.updateQuiz);

contentRouter.post('/flashcard', materialController.createFlashcard);
contentRouter.get('/flashcard/:id', materialController.getFlashcardById);
contentRouter.put('/flashcard/:id', materialController.updateFlashcard);

contentRouter.post('/document', materialController.createDocument);
contentRouter.post('/video', materialController.createVideo);
contentRouter.get('/material/:id', materialController.getMaterialById);
contentRouter.put('/material/:id', materialController.updateMaterial);

contentRouter.post('/:id/attempt', assessmentController.submitAttempt);
contentRouter.delete('/:id', materialController.deleteContent);
