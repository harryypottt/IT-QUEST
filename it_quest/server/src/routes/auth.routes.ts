import { Router } from 'express';
import { login } from '../controllers/auth/login.controller.js';
import { googleLogin } from '../controllers/auth/google.controller.js';
import { logout } from '../controllers/auth/logout.controller.js';
import { refreshToken } from '../controllers/auth/refresh.controller.js';
import { getProfile } from '../controllers/auth/profile.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';

// 1. I-IMPORT ANG REGISTER AT VERIFY EMAIL CONTROLLERS:
import { register } from '../controllers/auth/register.controller.js'; // i-check ang exact filename/path mo
import { verifyEmail } from '../controllers/auth/verify.controller.js'; // i-check din ang filename

const router = Router();

// 2. IDAGDAG ANG ENDPOINTS NA ITO:
router.post('/register', register);
router.post('/verify-email', verifyEmail);

router.post('/google', googleLogin);
router.post('/login', login);
router.post('/logout', logout);
router.post('/refresh', refreshToken);
router.get('/me', authMiddleware, getProfile);

export default router;