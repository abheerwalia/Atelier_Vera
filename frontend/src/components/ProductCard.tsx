import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Star } from 'lucide-react';
import { formatINR } from '../lib/api';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  onToggleWishlist?: (productId: number) => void;
}

export default function ProductCard({ product, onToggleWishlist }: ProductCardProps) {
  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color_name, { name: v.color_name, hex: v.color_hex }])).values()
  );

  const primaryImage = product.images[0]?.url || '/images/men-coat.jpg';

  return (
    <div className="group flex flex-col">
      <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#F1EEE7] border border-[#E6E2D8]">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={primaryImage}
            alt={product.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {product.is_new_arrival === 1 && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#141413] text-[#FAF9F6] text-[10px] font-semibold uppercase tracking-wider">
              New
            </span>
          )}
          {product.discount_percent > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#8E6B47] text-white text-[10px] font-semibold uppercase tracking-wider">
              -{product.discount_percent}%
            </span>
          )}
          {!product.in_stock && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#7A2727] text-white text-[10px] font-semibold uppercase tracking-wider">
              Sold Out
            </span>
          )}
        </div>

        {/* Wishlist button */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleWishlist(product.id);
            }}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm border border-[#E2DDD2] flex items-center justify-center hover:scale-105 transition-transform"
            aria-label="Toggle wishlist"
          >
            <Heart
              size={15}
              className={product.is_wishlisted ? 'fill-[#8E3A3A] text-[#8E3A3A]' : 'text-[#4A4740]'}
            />
          </button>
        )}
      </div>

      <div className="pt-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#787368]">
            <span>{product.brand}</span>
            {product.review_count > 0 && (
              <span className="inline-flex items-center gap-1 text-[#4A4740]">
                <Star size={11} className="fill-[#C29356] text-[#C29356]" />
                {product.avg_rating} ({product.review_count})
              </span>
            )}
          </div>
          <Link
            to={`/product/${product.slug}`}
            className="block mt-0.5 text-sm font-medium text-[#141413] hover:text-[#8E6B47] transition-colors line-clamp-1"
          >
            {product.name}
          </Link>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-sm font-semibold text-[#141413]">{formatINR(product.effective_price)}</span>
            {product.discount_price !== null && product.discount_price < product.base_price && (
              <span className="text-xs text-[#8D877B] line-through">{formatINR(product.base_price)}</span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {uniqueColors.slice(0, 3).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="w-3 h-3 rounded-full border border-black/20"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
