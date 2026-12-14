import jwt from 'jsonwebtoken';

import { JWT_SECRET } from './secret.js';

export function verifyAdminToken(req) {
    let authHeader = '';
    if (typeof req === 'string') {
        authHeader = req.startsWith('Bearer ') ? req : 'Bearer ' + req;
    } else if (req && req.headers) {
        authHeader = req.headers.authorization || req.headers['authorization'] || '';
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return { valid: false, message: 'Missing or invalid authorization header.' };
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded.role !== 'admin') {
            return { valid: false, message: 'Forbidden. Admin role required.' };
        }
        return { valid: true, decoded };
    } catch (err) {
        return { valid: false, message: 'Invalid or expired token.' };
    }
}
