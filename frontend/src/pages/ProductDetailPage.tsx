import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Heart, Ruler, Star, ShoppingBag, Check, AlertTriangle, ShieldCheck } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import SizeGuideModal from '../components/SizeGuideModal';
import ProductCard from '../components/ProductCard';
import type { Product } from '../types';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { addToCart, showToast } = useCart();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  // Review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const data = await apiFetch<{ product: Product; related: Product[] }>(`/products/${slug}`);
      setProduct(data.product);
      setRelated(data.related);
      setActiveImage(0);

      const firstInStock = data.product.variants.find((v) => v.stock > 0) || data.product.variants[0];
      if (firstInStock) {
        setSelectedColor(firstInStock.color_name);
        setSelectedSize(firstInStock.size);
      }
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
  }, [slug, user]);

  const colors = useMemo(() => {
    if (!product) return [];
    return Array.from(
      new Map(product.variants.map((v) => [v.color_name, { name: v.color_name, hex: v.color_hex }])).values()
    );
  }, [product]);

  const sizesForColor = useMemo(() => {
    if (!product) return [];
    return product.variants.filter((v) => v.color_name === selectedColor);
  }, [product, selectedColor]);

  const activeVariant = useMemo(() => {
    if (!product) return null;
    return (
      product.variants.find((v) => v.color_name === selectedColor && v.size === selectedSize) ||
      sizesForColor[0] ||
      null
    );
  }, [product, selectedColor, selectedSize, sizesForColor]);

  const handleColorSelect = (colorName: string) => {
    setSelectedColor(colorName);
    const matching = product?.variants.filter((v) => v.color_name === colorName) || [];
    const available = matching.find((v) => v.size === selectedSize && v.stock > 0) || matching.find((v) => v.stock > 0) || matching[0];
    if (available) setSelectedSize(available.size);
    setQuantity(1);
  };

  const handleAddToCart = async () => {
    if (!product || !activeVariant) return;
    try {
      await addToCart(product, activeVariant, quantity);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    if (!user) {
      showToast('Sign in to save items to your wishlist', 'error');
      navigate('/login');
      return;
    }
    const res = await apiFetch<{ wishlisted: boolean }>(`/products/wishlist/${product.id}`, { method: 'POST' });
    setProduct({ ...product, is_wishlisted: res.wishlisted });
    showToast(res.wishlisted ? 'Added to wishlist' : 'Removed from wishlist');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmittingReview(true);
    try {
      await apiFetch(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment
        })
      });
      setReviewTitle('');
      setReviewComment('');
      showToast('Thank you! Your review has been published.');
      await loadProduct();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="aspect-[3/4] rounded-2xl bg-[#ECE8DF] animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 bg-[#ECE8DF] rounded animate-pulse" />
          <div className="h-6 w-1/3 bg-[#ECE8DF] rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-semibold">Piece Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/catalogue')}
          className="px-6 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold"
        >
          Return to Catalogue
        </button>
      </div>
    );
  }

  const images = product.images.length ? product.images : [{ id: 0, product_id: product.id, url: '/images/men-coat.jpg', alt: product.name, sort_order: 0 }];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Multiple Images Gallery */}
        <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
          <div className="flex sm:flex-col gap-3 overflow-x-auto sm:w-20 shrink-0">
            {images.map((img, idx) => (
              <button
                key={img.id || idx}
                type="button"
                onClick={() => setActiveImage(idx)}
                className={`w-16 sm:w-20 aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                  activeImage === idx ? 'border-[#141413]' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img.url} alt={img.alt || product.name} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          <div className="flex-1 aspect-[3/4] rounded-2xl overflow-hidden bg-[#F1EEE7] border border-[#E6E2D8]">
            <img
              src={images[activeImage]?.url}
              alt={product.name}
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>

        {/* Right: Product Info & Variant Selection */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-2 border-b border-[#E6E2D8] pb-5">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-[#8E6B47] font-semibold">
              <span>{product.brand} · {product.subcategory}</span>
              {product.review_count > 0 && (
                <span className="inline-flex items-center gap-1 text-[#141413] tracking-normal">
                  <Star size={13} className="fill-[#C29356] text-[#C29356]" />
                  {product.avg_rating} ({product.review_count} reviews)
                </span>
              )}
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141413] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 pt-2 tabular-nums">
              <span className="text-2xl font-semibold text-[#141413]">{formatINR(product.effective_price)}</span>
              {product.discount_price !== null && product.discount_price < product.base_price && (
                <>
                  <span className="text-base text-[#8D877B] line-through">{formatINR(product.base_price)}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F2E9DE] text-[#8E6B47] text-xs font-semibold">
                    Save {product.discount_percent}%
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-[#787368]">Inclusive of applicable duties · SKU: {activeVariant?.sku || '—'}</p>
          </div>

          <p className="text-sm text-[#4A4740] leading-relaxed">{product.description}</p>

          {/* Color Selector */}
          <div className="space-y-2.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#141413]">Color</span>
              <span className="text-[#6B665D]">{selectedColor}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {colors.map((c) => {
                const active = c.name === selectedColor;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleColorSelect(c.name)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
                      active ? 'border-[#141413] bg-white shadow-xs' : 'border-[#DFDAD0] bg-white/60 hover:border-[#8D877B]'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-black/20" style={{ backgroundColor: c.hex }} />
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector + Size Guide */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#141413]">Select Size</span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1 text-[#8E6B47] font-medium hover:underline"
              >
                <Ruler size={13} /> Size Guide
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {sizesForColor.map((v) => {
                const active = v.size === selectedSize;
                const oos = v.stock <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={oos}
                    onClick={() => {
                      setSelectedSize(v.size);
                      setQuantity(1);
                    }}
                    className={`py-2.5 rounded-xl border text-xs font-semibold transition-all relative ${
                      oos
                        ? 'bg-[#EFECE4] border-[#E2DDD2] text-[#A8A296] line-through cursor-not-allowed'
                        : active
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#141413] border-[#DCD7CC] hover:border-[#141413]'
                    }`}
                  >
                    {v.size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Variant Stock Indicator */}
          {activeVariant && (
            <div className="text-xs flex items-center gap-2">
              {activeVariant.stock === 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[#9B2C2C] font-semibold">
                  <AlertTriangle size={14} /> Out of stock in {activeVariant.size} / {activeVariant.color_name}
                </span>
              ) : activeVariant.stock <= activeVariant.low_stock_threshold ? (
                <span className="inline-flex items-center gap-1.5 text-[#B45309] font-semibold">
                  <AlertTriangle size={14} /> Low Stock — Only {activeVariant.stock} left in {activeVariant.size}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#2E5E24] font-medium">
                  <Check size={14} /> In Stock ({activeVariant.stock} available in {activeVariant.size})
                </span>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <div className="flex items-center border border-[#D8D3C8] rounded-full bg-white h-12 px-2">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-8 h-8 text-base font-medium hover:bg-[#F3F1EC] rounded-full"
              >
                -
              </button>
              <span className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(activeVariant?.stock || 1, q + 1))}
                disabled={!activeVariant || quantity >= activeVariant.stock}
                className="w-8 h-8 text-base font-medium hover:bg-[#F3F1EC] rounded-full disabled:opacity-40"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock <= 0}
              onClick={handleAddToCart}
              className="flex-1 h-12 rounded-full bg-[#141413] text-[#FAF9F6] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#2C2B28] transition-colors disabled:bg-[#C6C0B4] disabled:cursor-not-allowed"
            >
              <ShoppingBag size={16} />
              {!activeVariant || activeVariant.stock <= 0 ? 'Out of Stock' : 'Add to Bag'}
            </button>

            <button
              type="button"
              onClick={handleToggleWishlist}
              className="w-12 h-12 rounded-full border border-[#D8D3C8] bg-white flex items-center justify-center hover:border-[#141413] transition-colors"
              aria-label="Toggle wishlist"
            >
              <Heart
                size={18}
                className={product.is_wishlisted ? 'fill-[#8E3A3A] text-[#8E3A3A]' : 'text-[#141413]'}
              />
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#F3F1EC] border border-[#E6E2D8] space-y-1.5 text-xs text-[#59554C]">
            <p><strong className="text-[#141413]">Fabric &amp; Care:</strong> {product.fabric_care}</p>
            <p className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#8E6B47]" />
              Complimentary returns within 14 days of delivery.
            </p>
          </div>
        </div>
      </div>

      {/* Ratings & Reviews */}
      <section className="border-t border-[#E6E2D8] pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Client Impressions</p>
            <h2 className="font-editorial text-3xl font-semibold mt-1">Ratings &amp; Reviews</h2>
          </div>

          <div className="p-5 rounded-2xl bg-[#F3F1EC] border border-[#E6E2D8] space-y-4">
            <div className="flex items-baseline gap-3">
              <span className="text-4xl font-semibold tabular-nums">{product.avg_rating || '—'}</span>
              <div className="text-xs text-[#6B665D]">
                <div className="flex gap-0.5 text-[#C29356]">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={13}
                      className={s <= Math.round(product.avg_rating) ? 'fill-[#C29356]' : 'text-[#CFC9BD]'}
                    />
                  ))}
                </div>
                <span className="mt-1 block">Based on {product.review_count} review(s)</span>
              </div>
            </div>

            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const cnt = product.rating_breakdown?.[star] || 0;
                const pct = product.review_count ? Math.round((cnt / product.review_count) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-6 text-[#59554C]">{star}★</span>
                    <div className="flex-1 h-1.5 bg-[#DFDAD0] rounded-full overflow-hidden">
                      <div className="h-full bg-[#C29356]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-7 text-right text-[#787368] tabular-nums">{cnt}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Write a review */}
          <form onSubmit={handleReviewSubmit} className="p-5 rounded-2xl bg-white border border-[#E6E2D8] space-y-3">
            <h3 className="text-sm font-semibold">Write a Review</h3>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReviewRating(r)}
                  className="p-0.5"
                  aria-label={`Rate ${r} stars`}
                >
                  <Star size={18} className={r <= reviewRating ? 'fill-[#C29356] text-[#C29356]' : 'text-[#D6D0C4]'} />
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Summary headline"
              className="w-full px-3 py-2 text-xs border border-[#DCD7CC] rounded-lg focus:outline-none focus:border-[#141413]"
            />
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share fit, fabric quality, and styling impressions..."
              className="w-full px-3 py-2 text-xs border border-[#DCD7CC] rounded-lg focus:outline-none focus:border-[#141413]"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#2C2B28] transition-colors"
            >
              {user ? (submittingReview ? 'Submitting...' : 'Publish Review') : 'Sign In to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {!product.reviews?.length ? (
            <p className="text-sm text-[#6B665D] py-8">No reviews yet. Be the first to review this piece.</p>
          ) : (
            product.reviews.map((rev) => (
              <div key={rev.id} className="p-5 rounded-2xl bg-white border border-[#E6E2D8] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex text-[#C29356]">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} size={13} className={s <= rev.rating ? 'fill-[#C29356]' : 'text-[#DFDAD0]'} />
                      ))}
                    </div>
                    <span className="text-sm font-semibold">{rev.title}</span>
                  </div>
                  <span className="text-[11px] text-[#787368]">
                    {new Date(rev.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                  </span>
                </div>
                <p className="text-xs text-[#4A4740] leading-relaxed">{rev.comment}</p>
                <div className="flex items-center gap-2 text-[11px] text-[#787368] pt-1">
                  <span className="font-medium text-[#141413]">{rev.user_name}</span>
                  {rev.is_verified_purchase === 1 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F2F6EE] text-[#2E5E24] font-medium">
                      Verified Buyer
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="border-t border-[#E6E2D8] pt-12 space-y-6">
          <h2 className="font-editorial text-3xl font-semibold">You May Also Appreciate</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        defaultCategory={product.category}
      />
    </div>
  );
}
