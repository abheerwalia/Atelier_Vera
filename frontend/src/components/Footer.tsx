import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-[#141413] text-[#D7D2C8] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-2 space-y-4">
          <h3 className="font-editorial text-2xl tracking-[0.08em] text-[#FAF9F6]">ATELIER VERA</h3>
          <p className="text-sm text-[#A59F94] max-w-md leading-relaxed">
            Architectural menswear and womenswear crafted from Italian virgin wool, Japanese selvedge denim, and
            traceable organic cotton. Designed for longevity across seasons.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <span className="text-xs px-2.5 py-1 rounded border border-[#35332E] text-[#DEC098]">
              WELCOME15 · 15% Off
            </span>
            <span className="text-xs px-2.5 py-1 rounded border border-[#35332E] text-[#DEC098]">
              ATELIER500 · ₹500 Off
            </span>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-[#FAF9F6]">Collections</h4>
          <ul className="space-y-2 text-[#A59F94]">
            <li><Link to="/catalogue?category=women" className="hover:text-white">Womenswear</Link></li>
            <li><Link to="/catalogue?category=men" className="hover:text-white">Menswear</Link></li>
            <li><Link to="/catalogue?newArrival=true" className="hover:text-white">New Arrivals</Link></li>
            <li><Link to="/catalogue?trending=true" className="hover:text-white">Trending Pieces</Link></li>
          </ul>
        </div>

        <div className="space-y-3 text-sm">
          <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-[#FAF9F6]">Client Care</h4>
          <ul className="space-y-2 text-[#A59F94]">
            <li><Link to="/orders" className="hover:text-white">Order Tracking &amp; Returns</Link></li>
            <li><Link to="/profile" className="hover:text-white">Account &amp; Addresses</Link></li>
            <li><Link to="/cart" className="hover:text-white">Shopping Bag</Link></li>
            <li><Link to="/login" className="hover:text-white">Demo Credentials</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#292824] py-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center text-xs text-[#7F796E] gap-2">
        <span>© {new Date().getFullYear()} Atelier Vera Apparel Pvt. Ltd.</span>
        <span>Razorpay Test-Mode Integrated · JWT Secured · Live Variant Inventory</span>
      </div>
    </footer>
  );
}
