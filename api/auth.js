import connectToDatabase from './_utils/db.js';
import Admin from './_models/Admin.js';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import jwt from 'jsonwebtoken';
import handleNotebookSync from './_utils/notebookSyncHandler.js';
import { handleSync } from './_utils/syncHandler.js';
import { handleUserAuthAction } from './_utils/userAuthHandler.js';
import { handleAiMathSolver } from './_utils/aiMathSolver.js';

import { JWT_SECRET } from './_utils/secret.js';
import { applyCors } from './_utils/cors.js';
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME_MS = 15 * 60 * 1000; // 15 minutes

export default async function handler(req, res) {
    // Stiknex Icons API + CDN (stiknex.site/icon-api/*) - lazy loaded, never touches normal auth traffic
    if ((req.url || '').includes('__ic=') || (req.url || '').startsWith('/icon-api')) {
        const { default: iconsHandler } = await import('./_utils/icons/handler.js');
        return iconsHandler(req, res);
    }
    // Stiknex Fonts API + CDN (stiknex.site/font-api/*)
    if ((req.url || '').includes('__fn=') || (req.url || '').startsWith('/font-api')) {
        const { default: fontsHandler } = await import('./_utils/fonts/handler.js');
        return fontsHandler(req, res);
    }
    // Stiknex CSS Classes API + CDN (stiknex.site/class-api/*)
    if ((req.url || '').includes('__cl=') || (req.url || '').startsWith('/class-api')) {
        const { default: classesHandler } = await import('./_utils/classes/handler.js');
        return classesHandler(req, res);
    }
    if (applyCors(req, res)) return;

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // Robust query parsing across Vercel, Express, and Vite
    let urlParams = {};
    try {
        const parsedUrl = new URL(req.url || '', 'http://localhost');
        urlParams = Object.fromEntries(parsedUrl.searchParams);
    } catch {}

    req.query = {
        ...urlParams,
        ...(req.query || {})
    };

    const action = req.query.action || (req.url?.includes('setup-2fa') ? 'setup-2fa' : 'login');

    if (action === 'upload-image' || action === 'notebook-upload-image') {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        try {
            const { uploadToCloudinary } = await import('./_utils/cloudinary.js');
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
            const { image, folder } = body;
            if (!image) {
                return res.status(400).json({ success: false, error: 'No image data provided' });
            }
            const result = await uploadToCloudinary(image, folder || 'stiknex');
            return res.status(200).json({ success: true, ...result });
        } catch (uploadErr) {
            console.error('Image upload error:', uploadErr);
            return res.status(500).json({ success: false, error: uploadErr.message });
        }
    }

    if (action.startsWith('notebook-')) {
        return handleNotebookSync(req, res);
    }

    if (action.startsWith('google-calendar-')) {
        const { handleGoogleCalendarAction } = await import('./_utils/googleCalendar.js');
        return handleGoogleCalendarAction(action, req, res);
    }

    if (
        action.startsWith('user-') ||
        action === 'save-typing-score' ||
        action === 'typing-leaderboard'
    ) {
        return handleUserAuthAction(action, req, res);
    }

    if (action === 'ai-math-solve' || action === 'ai-fraction-solve') {
        return handleAiMathSolver(action, req, res);
    }

    // Phase 5: AI / semantic search / uploads / backups / presence
    if (/^(ai|vec|blob|job|backup|presence)-/.test(action)) {
        const { default: handleAi } = await import('./_utils/aiHandler.js');
        return handleAi(action, req, res);
    }

    // Notepad mail merge (SMTP with the user's own app password; nothing stored)
    if (action === 'mail-send' || action === 'mail-verify') {
        const { default: handleMail } = await import('./_utils/mailHandler.js');
        return handleMail(action, req, res);
    }

    // Website copy tool: ticket for the external clone-service (no extra Vercel function)
    if (action === 'clone-ticket' || action === 'clone-status') {
        const { default: handleClone } = await import('./_utils/cloneHandler.js');
        return handleClone(action, req, res);
    }

    // Storage Manager (admin only, authenticator-gated changes)
    if (action.startsWith('storage-')) {
        const { default: handleStorage } = await import('./_utils/storage/handler.js');
        return handleStorage(action, req, res);
    }

    // Help & Feedback (public send, admin list/update)
    if (action.startsWith('feedback-')) {
        const { default: handleFeedback } = await import('./_utils/feedbackHandler.js');
        return handleFeedback(action, req, res);
    }

    if (action === 'sync') {
        return handleSync(req, res);
    }

    if (action === 'setup-2fa') {
        return handleSetup2FA(req, res);
    }

    return handleLogin(req, res);
}

async function handleSetup2FA(req, res) {
    try {
        await connectToDatabase();
        
        const adminEmail = "vishal.mall02@outlook.com";
        
        // Check if this specific admin exists
        let admin = await Admin.findOne({ email: adminEmail });
        
        if (admin && admin.twoFactorSecret) {
            return res.status(403).json({ 
                success: false, 
                message: 'Forbidden. 2FA is already setup. For security reasons, setup is locked.' 
            });
        }

        // Wipe old admins to avoid conflicts and keep only the owner
        await Admin.deleteMany({ email: { $ne: adminEmail } });

        // Generate a new TOTP secret for Microsoft Authenticator
        const secret = speakeasy.generateSecret({ 
            name: 'Stiknex Admin Panel',
            issuer: 'Stiknex' 
        });

        if (!admin) {
            admin = new Admin({
                email: adminEmail,
                role: 'admin',
                twoFactorSecret: secret.base32,
                failedLoginAttempts: 0
            });
        } else {
            admin.twoFactorSecret = secret.base32;
            admin.failedLoginAttempts = 0;
            admin.lockUntil = undefined;
        }

        await admin.save();

        // Generate QR code data URL (Base64 image)
        const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);

        return res.status(200).json({ 
            success: true, 
            message: '2FA Setup Complete. Please scan the QR code with Microsoft Authenticator.',
            secretBase32: secret.base32,
            qrCodeUrl: qrCodeDataUrl
        });

    } catch (error) {
        console.error('Setup 2FA error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
}

async function handleLogin(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, message: 'Method Not Allowed' });
    }

    try {
        await connectToDatabase();
        
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
        const { email, totpToken } = body;
        
        if (!email || !totpToken) {
            return res.status(400).json({ success: false, message: 'Please provide email and authenticator code.' });
        }

        const admin = await Admin.findOne({ email });
        if (!admin || !admin.twoFactorSecret) {
            return res.status(401).json({ success: false, message: 'Invalid credentials.' });
        }

        // BRUTE FORCE PROTECTION: Check if account is locked
        if (admin.isLocked) {
            const lockTimeLeft = Math.ceil((admin.lockUntil - Date.now()) / 60000);
            return res.status(429).json({ 
                success: false, 
                message: `Account temporarily locked due to too many failed attempts. Try again in ${lockTimeLeft} minutes.` 
            });
        }

        // Verify TOTP token
        const isVerified = speakeasy.totp.verify({
            secret: admin.twoFactorSecret,
            encoding: 'base32',
            token: totpToken,
            window: 1
        });

        if (!isVerified) {
            // Increment failed attempts
            admin.failedLoginAttempts = (admin.failedLoginAttempts || 0) + 1;
            
            if (admin.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
                admin.lockUntil = Date.now() + LOCK_TIME_MS;
            }
            await admin.save();

            return res.status(401).json({ success: false, message: 'Invalid or expired authenticator code.' });
        }

        // SUCCESS: Reset brute force counters
        admin.failedLoginAttempts = 0;
        admin.lockUntil = undefined;
        await admin.save();

        // Generate JWT Token (Expires in 30 days)
        const token = jwt.sign(
            { id: admin._id, email: admin.email, role: admin.role },
            JWT_SECRET,
            { expiresIn: '30d' }
        );

        return res.status(200).json({ 
            success: true, 
            message: 'Login successful.',
            token: token,
            data: {
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ success: false, message: 'Server error' });
    }
}
