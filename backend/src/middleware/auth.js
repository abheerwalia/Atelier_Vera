import jwt from 'jsonwebtoken';
import { db } from '../db/schema.js';
import { ADMIN_EMAIL } from '../utils/validation.js';

const JWT_SECRET = process.env.JWT_SECRET || 'atelier_vera_super_secret_jwt_key_change_in_prod';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const decoded = verifyToken(token);
    const user = db.prepare('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?').get(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'Invalid user session' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token) {
    try {
      const decoded = verifyToken(token);
      const user = db.prepare('SELECT id, name, email, phone, role FROM users WHERE id = ?').get(decoded.id);
      if (user) req.user = user;
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (
    !req.user ||
    req.user.role !== 'admin' ||
    req.user.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()
  ) {
    return res.status(403).json({ error: 'Restricted: only the designated administrator can access this resource' });
  }
  next();
}
