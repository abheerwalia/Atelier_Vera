import express from 'express';
import bcrypt from 'bcryptjs';
import { db, transaction } from '../db/schema.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { ADMIN_EMAIL, normalizePhone, validateEmail, validatePhone } from '../utils/validation.js';

const router = express.Router();

router.post('/register', (req, res) => {
  const { name, email, password, phone } = req.body || {};

  if (!name?.trim() || name.trim().length < 2) {
    return res.status(400).json({ error: 'Full name (at least 2 characters) is required' });
  }
  if (!validateEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }
  const phoneCheck = validatePhone(phone);
  if (!phoneCheck.valid) {
    return res.status(400).json({ error: phoneCheck.error });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === ADMIN_EMAIL.toLowerCase()) {
    return res.status(403).json({ error: 'This email is reserved and cannot be registered' });
  }

  const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(normalizedEmail);
  if (existingEmail) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const normalizedPhone = phoneCheck.normalized;
  const allPhones = db.prepare("SELECT id, phone FROM users WHERE phone != ''").all();
  if (allPhones.some((u) => normalizePhone(u.phone) === normalizedPhone)) {
    return res.status(409).json({ error: 'An account with this phone number already exists' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
    .run(name.trim(), normalizedEmail, passwordHash, normalizedPhone, 'customer');

  const user = db
    .prepare('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(result.lastInsertRowid);

  const token = signToken(user);
  res.status(201).json({ user, token });
});

router.post('/login', (req, res) => {
  const { email = '', phone = '', identifier = '', password = '' } = req.body || {};
  const loginValue = (identifier || email || phone || '').trim();

  if (!loginValue || !password) {
    return res.status(400).json({ error: 'Email or phone number and password are required' });
  }

  let userRow = null;
  const isPhoneAttempt = !loginValue.includes('@') && (Boolean(phone) || /^[\d+\s\-()]+$/.test(loginValue));

  if (isPhoneAttempt) {
    const phoneCheck = validatePhone(loginValue);
    if (!phoneCheck.valid) {
      return res.status(400).json({ error: phoneCheck.error });
    }
    const normalizedPhone = phoneCheck.normalized;
    const candidates = db.prepare("SELECT * FROM users WHERE phone != ''").all();
    userRow = candidates.find((u) => normalizePhone(u.phone) === normalizedPhone) || null;
  } else {
    if (!validateEmail(loginValue)) {
      return res.status(400).json({ error: 'Please enter a valid email address or 10-digit phone number' });
    }
    userRow = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(loginValue.toLowerCase());
  }

  if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  // Enforce single-admin rule even at token issuance
  if (userRow.role === 'admin' && userRow.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    return res.status(403).json({ error: 'Unauthorized admin account' });
  }

  // If phone was additionally supplied alongside email, validate it matches format
  if (email && phone) {
    const extraPhoneCheck = validatePhone(phone);
    if (!extraPhoneCheck.valid) {
      return res.status(400).json({ error: extraPhoneCheck.error });
    }
  }

  const user = {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    phone: userRow.phone,
    role: userRow.role,
    created_at: userRow.created_at
  };

  const token = signToken(user);
  res.json({ user, token });
});

router.get('/me', requireAuth, (req, res) => {
  const addresses = db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(req.user.id);
  res.json({ user: req.user, addresses });
});

router.put('/profile', requireAuth, (req, res) => {
  const { name, phone = '' } = req.body || {};
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }

  let normalizedPhone = '';
  if (phone && phone.trim()) {
    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) {
      return res.status(400).json({ error: phoneCheck.error });
    }
    normalizedPhone = phoneCheck.normalized;
  }

  db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name.trim(), normalizedPhone, req.user.id);
  const user = db
    .prepare('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  res.json({ user });
});

router.get('/addresses', requireAuth, (req, res) => {
  const addresses = db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(req.user.id);
  res.json({ addresses });
});

router.post('/addresses', requireAuth, (req, res) => {
  const {
    label = 'Home',
    full_name,
    phone,
    line1,
    line2 = '',
    city,
    state,
    postal_code,
    country = 'India',
    is_default = false
  } = req.body || {};

  if (!full_name?.trim() || !line1?.trim() || !city?.trim() || !state?.trim() || !postal_code?.trim()) {
    return res.status(400).json({ error: 'All required shipping address fields must be filled' });
  }

  const phoneCheck = validatePhone(phone);
  if (!phoneCheck.valid) {
    return res.status(400).json({ error: `Shipping ${phoneCheck.error}` });
  }

  const address = transaction(() => {
    const existingCount = db.prepare('SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?').get(req.user.id).cnt;
    const makeDefault = is_default || existingCount === 0 ? 1 : 0;
    if (makeDefault) {
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
    }
    const result = db
      .prepare(`
        INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        req.user.id,
        label.trim(),
        full_name.trim(),
        phoneCheck.normalized,
        line1.trim(),
        line2.trim(),
        city.trim(),
        state.trim(),
        postal_code.trim(),
        country.trim(),
        makeDefault
      );
    return db.prepare('SELECT * FROM addresses WHERE id = ?').get(result.lastInsertRowid);
  });

  res.status(201).json({ address });
});

router.put('/addresses/:id', requireAuth, (req, res) => {
  const addressId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(addressId, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'Address not found' });
  }

  const {
    label = existing.label,
    full_name = existing.full_name,
    phone = existing.phone,
    line1 = existing.line1,
    line2 = existing.line2,
    city = existing.city,
    state = existing.state,
    postal_code = existing.postal_code,
    country = existing.country,
    is_default = Boolean(existing.is_default)
  } = req.body || {};

  const phoneCheck = validatePhone(phone);
  if (!phoneCheck.valid) {
    return res.status(400).json({ error: `Shipping ${phoneCheck.error}` });
  }

  const address = transaction(() => {
    if (is_default) {
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
    }
    db.prepare(`
      UPDATE addresses
      SET label = ?, full_name = ?, phone = ?, line1 = ?, line2 = ?, city = ?, state = ?, postal_code = ?, country = ?, is_default = ?
      WHERE id = ? AND user_id = ?
    `).run(
      label.trim(),
      full_name.trim(),
      phoneCheck.normalized,
      line1.trim(),
      line2.trim(),
      city.trim(),
      state.trim(),
      postal_code.trim(),
      country.trim(),
      is_default ? 1 : 0,
      addressId,
      req.user.id
    );
    return db.prepare('SELECT * FROM addresses WHERE id = ?').get(addressId);
  });

  res.json({ address });
});

router.delete('/addresses/:id', requireAuth, (req, res) => {
  const addressId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(addressId, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'Address not found' });
  }

  transaction(() => {
    db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(addressId, req.user.id);
    if (existing.is_default) {
      const next = db.prepare('SELECT id FROM addresses WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(req.user.id);
      if (next) {
        db.prepare('UPDATE addresses SET is_default = 1 WHERE id = ?').run(next.id);
      }
    }
  });

  res.json({ success: true });
});

export default router;
