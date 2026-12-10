import { Router } from 'express';
import cookieParser from 'cookie-parser';
import { trackPageView, getStatsHandler, getPathCountHandler } from './analytics.controller';

const router = Router();

router.use(cookieParser());

router.post('/track', trackPageView);
router.get('/stats', getStatsHandler);
router.get('/path/:path(*)', getPathCountHandler);

export default router;