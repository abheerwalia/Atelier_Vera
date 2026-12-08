export const ADMIN_EMAIL = 'abheerwalia11@gmail.com';

export function normalizePhone(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  // Normalize 10-digit Indian mobile or +91 prefixed mobile to +91XXXXXXXXXX
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned.slice(1)}`;
  }
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
}

export function validatePhone(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return { valid: false, error: 'Phone number is required' };
  }
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');

  // Reject letters or unexpected symbols
  if (!/^\+?\d+$/.test(cleaned)) {
    return { valid: false, error: 'Phone number must contain only digits (and optional + country code)' };
  }

  // Indian 10-digit mobile (optional +91 or 91 or 0 prefix) or international E.164 (10 to 15 digits)
  const stripped91 = cleaned.replace(/^(\+91|91|0)/, '');
  if (/^(\+91|91|0)?[6-9]\d{9}$/.test(cleaned) && stripped91.length === 10) {
    // Reject trivial repeated digits like 9999999999
    if (/^(\d)\1{9}$/.test(stripped91)) {
      return { valid: false, error: 'Please enter a valid active phone number' };
    }
    return { valid: true, normalized: `+91${stripped91}` };
  }

  if (/^\+[1-9]\d{9,14}$/.test(cleaned)) {
    return { valid: true, normalized: cleaned };
  }

  return {
    valid: false,
    error: 'Enter a valid 10-digit mobile number (e.g. 9876543210 or +91 9876543210)'
  };
}

export function validateEmail(raw) {
  if (!raw || typeof raw !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}
