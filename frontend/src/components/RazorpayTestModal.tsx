import { useState } from 'react';
import { ShieldCheck, CreditCard, Smartphone, Building2, CheckCircle2, XCircle, X } from 'lucide-react';
import { formatINR } from '../lib/api';

interface RazorpayTestModalProps {
  open: boolean;
  razorpayOrderId: string;
  amountPaise: number;
  customerName: string;
  customerEmail: string;
  onSimulateSuccess: () => Promise<void>;
  onSimulateFailure: (reason: string) => Promise<void>;
  onClose: () => void;
}

export default function RazorpayTestModal({
  open,
  razorpayOrderId,
  amountPaise,
  customerName,
  customerEmail,
  onSimulateSuccess,
  onSimulateFailure,
  onClose
}: RazorpayTestModalProps) {
  const [method, setMethod] = useState<'card' | 'upi' | 'netbanking'>('upi');
  const [processing, setProcessing] = useState(false);

  if (!open) return null;

  const amountRupees = amountPaise / 100;

  const handleSuccess = async () => {
    setProcessing(true);
    try {
      await onSimulateSuccess();
    } finally {
      setProcessing(false);
    }
  };

  const handleFailure = async () => {
    setProcessing(true);
    try {
      await onSimulateFailure('Test payment declined by issuing bank (Razorpay Test Mode)');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" />
      <div className="relative bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 z-10">
        {/* Razorpay Header */}
        <div className="bg-[#072654] text-white px-6 py-5 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-400 text-[#072654] text-[10px] font-bold uppercase tracking-wider">
                Razorpay Test Mode
              </span>
              <span className="text-[11px] text-blue-200 font-mono">{razorpayOrderId}</span>
            </div>
            <h3 className="text-lg font-semibold mt-2">Atelier Vera Apparel</h3>
            <p className="text-2xl font-bold tabular-nums mt-0.5">{formatINR(amountRupees)}</p>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="text-blue-200 hover:text-white p-1"
            aria-label="Close payment modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="text-xs text-slate-500 flex items-center justify-between bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
            <span>Paying as <strong className="text-slate-800">{customerName}</strong></span>
            <span>{customerEmail}</span>
          </div>

          {/* Method selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Select Test Payment Method</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'upi', label: 'UPI / QR', icon: Smartphone },
                { id: 'card', label: 'Test Card', icon: CreditCard },
                { id: 'netbanking', label: 'Netbanking', icon: Building2 }
              ].map((m) => {
                const Icon = m.icon;
                const active = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id as 'card' | 'upi' | 'netbanking')}
                    className={`p-3 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-all ${
                      active
                        ? 'border-[#1E62D0] bg-blue-50/70 text-[#072654]'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <Icon size={16} />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {method === 'upi' && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-medium text-slate-800">Test UPI ID: <code className="bg-white px-1.5 py-0.5 rounded border">success@razorpay</code></p>
              <p className="text-slate-500">Simulates instant UPI collect verification with HMAC-SHA256 backend signature check.</p>
            </div>
          )}

          {method === 'card' && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-medium text-slate-800">Visa Test Card: <code className="bg-white px-1.5 py-0.5 rounded border">4111 •••• •••• 1111</code></p>
              <p className="text-slate-500">Expiry 12/28 · CVV 123 · 3DS Test Challenge</p>
            </div>
          )}

          {method === 'netbanking' && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-medium text-slate-800">HDFC / ICICI / SBI Test Bank</p>
              <p className="text-slate-500">Simulates bank authorization redirect and cryptographic callback verification.</p>
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={processing}
              onClick={handleSuccess}
              className="w-full py-3 rounded-xl bg-[#1E62D0] hover:bg-[#164EAD] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <CheckCircle2 size={17} />
              {processing ? 'Verifying Signature...' : `Simulate Payment Success (${formatINR(amountRupees)})`}
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={handleFailure}
              className="w-full py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <XCircle size={15} />
              Simulate Payment Failure (No Order Created)
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>Orders are only persisted after backend HMAC-SHA256 verification</span>
          </div>
        </div>
      </div>
    </div>
  );
}
