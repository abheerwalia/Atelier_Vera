import { useState } from 'react';
import { X, Ruler } from 'lucide-react';

interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
  defaultCategory?: 'men' | 'women' | 'unisex';
}

const WOMEN_CHART = [
  { size: 'XS', chest: '80 - 84', waist: '62 - 66', hip: '88 - 92', uk: '6' },
  { size: 'S', chest: '85 - 89', waist: '67 - 71', hip: '93 - 97', uk: '8-10' },
  { size: 'M', chest: '90 - 94', waist: '72 - 76', hip: '98 - 102', uk: '12' },
  { size: 'L', chest: '95 - 101', waist: '77 - 83', hip: '103 - 109', uk: '14-16' }
];

const MEN_CHART = [
  { size: 'S', chest: '92 - 96', waist: '76 - 80', shoulder: '44', length: '70' },
  { size: 'M', chest: '97 - 102', waist: '81 - 86', shoulder: '46', length: '72' },
  { size: 'L', chest: '103 - 108', waist: '87 - 92', shoulder: '48', length: '74' },
  { size: 'XL', chest: '109 - 115', waist: '93 - 99', shoulder: '50', length: '76' }
];

export default function SizeGuideModal({ open, onClose, defaultCategory = 'women' }: SizeGuideModalProps) {
  const [tab, setTab] = useState<'women' | 'men'>(defaultCategory === 'men' ? 'men' : 'women');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="relative bg-[#FAF9F6] rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-[#E6E2D8] z-10">
        <div className="flex items-center justify-between pb-4 border-b border-[#E6E2D8]">
          <div className="flex items-center gap-2.5">
            <Ruler size={18} className="text-[#8E6B47]" />
            <h3 className="font-editorial text-2xl font-semibold">Atelier Size Guide</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-[#EFECE4]">
            <X size={18} />
          </button>
        </div>

        <div className="flex gap-2 mt-4">
          <button
            type="button"
            onClick={() => setTab('women')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === 'women' ? 'bg-[#141413] text-white' : 'bg-[#EFECE4] text-[#4A4740]'
            }`}
          >
            Womenswear (cm)
          </button>
          <button
            type="button"
            onClick={() => setTab('men')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === 'men' ? 'bg-[#141413] text-white' : 'bg-[#EFECE4] text-[#4A4740]'
            }`}
          >
            Menswear (cm)
          </button>
        </div>

        <div className="mt-5 overflow-x-auto">
          {tab === 'women' ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DFDAD0] text-[#787368] uppercase tracking-wider">
                  <th className="py-2.5 pr-3">Size</th>
                  <th className="py-2.5 px-3">Chest (cm)</th>
                  <th className="py-2.5 px-3">Waist (cm)</th>
                  <th className="py-2.5 px-3">Hip (cm)</th>
                  <th className="py-2.5 pl-3">UK Equiv.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {WOMEN_CHART.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2.5 pr-3 font-semibold">{row.size}</td>
                    <td className="py-2.5 px-3 tabular-nums">{row.chest}</td>
                    <td className="py-2.5 px-3 tabular-nums">{row.waist}</td>
                    <td className="py-2.5 px-3 tabular-nums">{row.hip}</td>
                    <td className="py-2.5 pl-3">{row.uk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DFDAD0] text-[#787368] uppercase tracking-wider">
                  <th className="py-2.5 pr-3">Size</th>
                  <th className="py-2.5 px-3">Chest (cm)</th>
                  <th className="py-2.5 px-3">Waist (cm)</th>
                  <th className="py-2.5 px-3">Shoulder (cm)</th>
                  <th className="py-2.5 pl-3">Length (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {MEN_CHART.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2.5 pr-3 font-semibold">{row.size}</td>
                    <td className="py-2.5 px-3 tabular-nums">{row.chest}</td>
                    <td className="py-2.5 px-3 tabular-nums">{row.waist}</td>
                    <td className="py-2.5 px-3 tabular-nums">{row.shoulder}</td>
                    <td className="py-2.5 pl-3 tabular-nums">{row.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p className="mt-5 text-xs text-[#6B665D] leading-relaxed bg-[#F2EFE8] p-3.5 rounded-xl">
          <span className="font-semibold text-[#141413]">Fit Note:</span> Our outerwear is cut with room for layering
          over mid-weight knitwear. If you are between sizes and prefer a closer tailored fit, size down one size.
        </p>
      </div>
    </div>
  );
}
