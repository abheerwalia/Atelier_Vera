import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { User as UserIcon, Phone, Mail, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

function validatePhoneClient(raw: string): { valid: boolean; error?: string } {
  const value = raw.trim();
  if (!value) {
    return { valid: false, error: 'Phone number is required' };
  }
  const cleaned = value.replace(/[\s\-()]/g, '');
  if (!/^\+?\d+$/.test(cleaned)) {
    return { valid: false, error: 'Phone number must contain digits only (optional + prefix)' };
  }
  const stripped91 = cleaned.replace(/^(\+91|91|0)/, '');
  if (/^(\+91|91|0)?[6-9]\d{9}$/.test(cleaned) && stripped91.length === 10) {
    if (/^(\d)\1{9}$/.test(stripped91)) {
      return { valid: false, error: 'Enter a valid active 10-digit mobile number' };
    }
    return { valid: true };
  }
  if (/^\+[1-9]\d{9,14}$/.test(cleaned)) {
    return { valid: true };
  }
  return {
    valid: false,
    error: 'Enter a valid 10-digit mobile number (e.g. 9876543210 or +91 9876543210)'
  };
}

function validateEmailClient(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { login, register } = useAuth();
  const { showToast } = useCart();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';

  const phoneValidation = validatePhoneClient(phone);
  const showPhoneError = phoneTouched && !phoneValidation.valid;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters)');
        return;
      }
      if (!validateEmailClient(email)) {
        setError('Please enter a valid email address');
        return;
      }
      setPhoneTouched(true);
      if (!phoneValidation.valid) {
        setError(phoneValidation.error || 'Please enter a valid phone number');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters');
        return;
      }
    } else {
      if (loginMethod === 'phone') {
        setPhoneTouched(true);
        if (!phoneValidation.valid) {
          setError(phoneValidation.error || 'Please enter a valid phone number');
          return;
        }
      } else if (!validateEmailClient(email)) {
        setError('Please enter a valid email address');
        return;
      }
      if (!password) {
        setError('Password is required');
        return;
      }
    }

    setBusy(true);
    try {
      const user =
        mode === 'login'
          ? await login(loginMethod === 'phone' ? phone.trim() : email.trim(), password)
          : await register({ name: name.trim(), email: email.trim(), password, phone: phone.trim() });

      showToast(`Welcome${mode === 'register' ? '' : ' back'}, ${user.name.split(' ')[0]}!`);
      navigate(user.role === 'admin' && redirect === '/' ? '/admin' : redirect);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const quickCustomerLogin = async () => {
    setError('');
    setBusy(true);
    try {
      const user = await login('maya@example.com', 'Customer@123');
      showToast(`Signed in as ${user.name}`);
      navigate(redirect);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="p-8 rounded-3xl bg-white border border-[#E6E2D8] shadow-xs space-y-6">
        <div className="text-center space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Atelier Account</p>
          <h1 className="font-editorial text-3xl font-semibold">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h1>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-full bg-[#F2EFE8]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setPhoneTouched(false);
            }}
            className={`py-2 rounded-full text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-[#141413] text-white' : 'text-[#59554C]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setPhoneTouched(false);
            }}
            className={`py-2 rounded-full text-xs font-semibold transition-colors ${
              mode === 'register' ? 'bg-[#141413] text-white' : 'text-[#59554C]'
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] text-xs text-[#8F2D2D] flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5 text-xs">
          {mode === 'login' && (
            <div className="flex items-center gap-2 pb-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('email');
                  setError('');
                }}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  loginMethod === 'email'
                    ? 'border-[#141413] bg-[#FAF9F6] text-[#141413]'
                    : 'border-[#E6E2D8] text-[#787368]'
                }`}
              >
                <Mail size={13} /> With Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('phone');
                  setError('');
                }}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  loginMethod === 'phone'
                    ? 'border-[#141413] bg-[#FAF9F6] text-[#141413]'
                    : 'border-[#E6E2D8] text-[#787368]'
                }`}
              >
                <Phone size={13} /> With Phone
              </button>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block font-medium text-[#4A4740] mb-1">Full Name</label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Maya Kapoor"
                className="w-full px-3.5 py-2.5 border border-[#DCD7CC] rounded-xl focus:outline-none focus:border-[#141413]"
              />
            </div>
          )}

          {(mode === 'register' || loginMethod === 'email') && (
            <div>
              <label className="block font-medium text-[#4A4740] mb-1">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 border border-[#DCD7CC] rounded-xl focus:outline-none focus:border-[#141413]"
              />
            </div>
          )}

          {(mode === 'register' || loginMethod === 'phone') && (
            <div>
              <label className="block font-medium text-[#4A4740] mb-1">
                Phone Number <span className="text-[#8F2D2D]">*</span>
              </label>
              <div className="relative">
                <input
                  required
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => setPhoneTouched(true)}
                  placeholder="+91 98765 43210"
                  className={`w-full px-3.5 py-2.5 pr-9 border rounded-xl focus:outline-none ${
                    showPhoneError
                      ? 'border-[#C53030] bg-[#FFF8F8]'
                      : phoneTouched && phoneValidation.valid
                      ? 'border-[#2E5E24]'
                      : 'border-[#DCD7CC] focus:border-[#141413]'
                  }`}
                />
                {phoneTouched && phoneValidation.valid && (
                  <CheckCircle2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#2E5E24]" />
                )}
              </div>
              {showPhoneError ? (
                <p className="text-[11px] text-[#B91C1C] mt-1">{phoneValidation.error}</p>
              ) : (
                <p className="text-[11px] text-[#787368] mt-1">10-digit mobile number (e.g. 9876543210 or +91 9876543210)</p>
              )}
            </div>
          )}

          <div>
            <label className="block font-medium text-[#4A4740] mb-1">Password</label>
            <input
              required
              type="password"
              minLength={mode === 'register' ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Min 6 characters' : 'Enter your password'}
              className="w-full px-3.5 py-2.5 border border-[#DCD7CC] rounded-xl focus:outline-none focus:border-[#141413]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full bg-[#141413] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#2C2B28] transition-colors disabled:opacity-50"
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Customer Demo Access Only — Admin access is restricted exclusively to the sole admin credentials */}
        <div className="pt-4 border-t border-[#ECE8DF] space-y-2.5">
          <p className="text-[11px] uppercase tracking-wider text-center text-[#787368] font-semibold">
            Demo Customer Account
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={quickCustomerLogin}
            className="w-full p-2.5 rounded-xl border border-[#DFDAD0] hover:border-[#141413] bg-[#FAF9F6] flex items-center justify-center gap-2 transition-colors"
          >
            <UserIcon size={14} />
            <span className="text-xs font-semibold text-[#141413]">Sign In as Customer (maya@example.com)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
