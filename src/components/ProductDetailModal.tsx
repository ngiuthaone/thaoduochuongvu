import { useState } from "react";
import { X, CheckCircle, ShoppingBag, Info, AlertTriangle } from "lucide-react";
import { Product } from "../types";
import { useOverlay } from "../utils/overlay";
import { isOutOfStock, OUT_OF_STOCK_DETAIL_MESSAGE } from "../utils/productStatus";

interface ProductDetailModalProps {
  product: Product | null;
  supportPhone?: string;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

const MAX_DETAIL_QUANTITY = 99;

interface ProductDetailContentProps {
  product: Product;
  supportPhone: string;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  key?: string;
}

function ProductDetailContent({ product, supportPhone, onClose, onAddToCart }: ProductDetailContentProps) {
  const [quantity, setQuantity] = useState(1);
  const [successMsg, setSuccessMsg] = useState("");
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const outOfStock = isOutOfStock(product);
  const displaySupportPhone = supportPhone.trim() || "0569315315";
  const supportPhoneHref = `tel:${displaySupportPhone.replace(/[^0-9+]/g, "")}`;

  // Lock background scroll while the detail sheet is open and allow Esc to close the top-most overlay.
  useOverlay(true, onClose);

  const formatVND = (num: number) => {
    return num.toLocaleString("vi-VN") + "đ";
  };

  const handleIncrement = () => {
    if (outOfStock) return;
    setQuantity((prev) => Math.min(prev + 1, MAX_DETAIL_QUANTITY));
  };
  const handleDecrement = () => {
    if (outOfStock) return;
    if (quantity > 1) {
      setQuantity((prev) => prev - 1);
    }
  };

  const submitAddToCart = () => {
    // Out-of-stock products must never enter the cart, even through stale UI callbacks.
    if (outOfStock) return;
    onAddToCart(product, quantity);
    setSuccessMsg(`Đã thêm thành công ${quantity} sản phẩm vào giỏ hàng của bạn!`);
    setTimeout(() => {
      setSuccessMsg("");
      onClose();
    }, 2000);
  };

  const productImages = product.images && product.images.length > 0
    ? product.images
    : [product.image];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Dark overlay backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal wrapper keeps the close button visible while the sheet scrolls */}
      <div className="relative w-full max-w-4xl z-10">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-30 p-3 sm:p-2 rounded-full bg-white/95 hover:bg-[#8f2d24] text-[#153020] hover:text-white transition-all shadow-lg border border-[#e6dfd3] cursor-pointer touch-manipulation"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        <div
          data-product-id={product.id}
          data-stock-status={outOfStock ? "out-of-stock" : "in-stock"}
          className="bg-[#faf8f4] w-full rounded-2xl shadow-2xl border border-[#e6dfd3] max-h-[90vh] supports-[height:100dvh]:max-h-[90dvh] flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {successMsg && (
              <div className="sticky top-0 z-20 bg-[#153020] border-l-4 border-yellow-400 text-white font-sans text-xs px-4 py-3 shadow-lg flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="p-5 sm:p-8 pb-6 md:pb-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 items-start">

              {/* Product image gallery */}
              <div className="space-y-3 md:col-start-1 md:row-start-1">
                <div className="space-y-3">
                  <div className="aspect-4/3 w-full bg-[#f4ece0] rounded-xl overflow-hidden shadow border border-[#dfd4c0] relative group">
                    <img
                      src={productImages[activeImgIndex] || product.image}
                      alt={product.name}
                      className={`w-full h-full object-cover transition-all duration-300 ${
                        outOfStock ? "grayscale opacity-75" : ""
                      }`}
                      referrerPolicy="no-referrer"
                    />

                    {/* Left/Right navigation for carousel if multiple images exist */}
                    {productImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label="Ảnh trước"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveImgIndex((prev) => (prev === 0 ? productImages.length - 1 : prev - 1));
                          }}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-white/90 hover:bg-white text-[#153020] hover:text-[#8f2d24] shadow flex items-center justify-center transition-all cursor-pointer font-bold select-none text-base sm:text-sm z-10 touch-manipulation"
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          aria-label="Ảnh sau"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveImgIndex((prev) => (prev === productImages.length - 1 ? 0 : prev + 1));
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-white/90 hover:bg-white text-[#153020] hover:text-[#8f2d24] shadow flex items-center justify-center transition-all cursor-pointer font-bold select-none text-base sm:text-sm z-10 touch-manipulation"
                        >
                          ›
                        </button>
                      </>
                    )}
                  </div>

                  {/* Thumbnails below if multiple images exist */}
                  {productImages.length > 1 && (
                    <div className="flex flex-nowrap sm:flex-wrap gap-2 justify-start sm:justify-center overflow-x-auto sm:overflow-visible max-h-24 p-1 scrollbar-none">
                      {productImages.map((img, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`Xem ảnh ${idx + 1}`}
                          onClick={() => setActiveImgIndex(idx)}
                          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-white flex-shrink-0 touch-manipulation ${
                            activeImgIndex === idx
                              ? "border-[#8f2d24] scale-105 shadow"
                              : "border-transparent opacity-70 hover:opacity-100 hover:border-slate-300"
                          }`}
                        >
                          <img src={img} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Detailed Product Information */}
              <div className="flex flex-col md:h-full md:justify-between md:space-y-6 md:col-start-2 md:row-start-1 md:row-span-2">
                <div>
                  {/* Product Name & Badge */}
                  <div className="flex items-center space-x-2.5 mb-2">
                    <span className="bg-[#8f2d24] text-white text-[9px] font-bold tracking-widest px-2 py-0.5 rounded uppercase shadow">
                      Cao Cấp
                    </span>
                    <span className="font-sans text-[11px] text-slate-500 font-medium uppercase tracking-wider">
                      Sản xuất tự nhiên
                    </span>
                  </div>

                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#153020] leading-tight mb-2.5">
                    {product.name}
                  </h3>

                  {outOfStock && (
                    <div role="status" className="mb-4 rounded-xl border border-slate-300 bg-slate-100 p-3.5 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                      <div className="font-sans text-xs leading-relaxed text-slate-700">
                        <p className="font-bold uppercase tracking-wider text-slate-800">Sản phẩm tạm hết hàng</p>
                        <p>
                          {OUT_OF_STOCK_DETAIL_MESSAGE} Vui lòng liên hệ hotline{" "}
                          <a href={supportPhoneHref} className="font-bold text-[#8f2d24] hover:underline whitespace-nowrap">
                            {displaySupportPhone}
                          </a>{" "}
                          để được tư vấn.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Product Prices */}
                  <div className="flex items-baseline space-x-4 mb-4">
                    <span className="font-sans font-extrabold text-[#8f2d24] text-2xl">
                      {formatVND(product.price)}
                    </span>
                    {product.originalPrice && (
                      <span className="font-sans text-sm text-slate-400 line-through tracking-wide">
                        {formatVND(product.originalPrice)}
                      </span>
                    )}
                  </div>

                  {/* Main Product Description */}
                  <p className="font-sans text-sm text-[#4b554d] leading-relaxed mb-5">
                    {product.description}
                  </p>

                  {/* Usage instructions header & card */}
                  <div className="border-t border-[#dfd4c0] pt-4.5 mb-5 space-y-2">
                    <h4 className="font-serif text-xs font-bold text-[#153020] uppercase tracking-wider flex items-center space-x-2">
                      <Info className="w-3.5 h-3.5 text-[#153020]" />
                      <span>HƯỚNG DẪN SỬ DỤNG HOÀN HẢO</span>
                    </h4>
                    <p className="bg-[#faf6ee] border border-[#e8dfcf] text-xs leading-relaxed text-[#555f56] p-3 rounded-lg font-sans">
                      {product.usage}
                    </p>
                  </div>
                </div>

                {/* Action Buttons: Quantity, Add to Cart (desktop/tablet two-column layout) */}
                <div className="hidden md:block border-t border-[#dfd4c0] pt-5">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-3 sm:space-y-0 sm:space-x-4">
                    {/* Quantity adjustment buttons */}
                    <div className={`flex items-center justify-between border border-[#c4bcae] rounded-lg bg-white h-11 w-full sm:w-36 shrink-0 overflow-hidden ${
                      outOfStock ? "opacity-50" : ""
                    }`}>
                      <button
                        type="button"
                        onClick={handleDecrement}
                        disabled={outOfStock}
                        className="h-full px-4 text-[#153020] hover:bg-[#faf6ee] text-lg font-bold cursor-pointer disabled:cursor-not-allowed disabled:hover:bg-transparent touch-manipulation"
                        aria-label="Giảm"
                      >
                        -
                      </button>
                      <span className="font-sans font-bold text-[#153020] text-sm select-none">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={handleIncrement}
                        disabled={outOfStock || quantity >= MAX_DETAIL_QUANTITY}
                        className="h-full px-4 text-[#153020] hover:bg-[#faf6ee] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent text-lg font-bold cursor-pointer touch-manipulation"
                        aria-label="Tăng"
                      >
                        +
                      </button>
                    </div>

                    {/* Add into cart button */}
                    <button
                      type="button"
                      onClick={submitAddToCart}
                      disabled={outOfStock}
                      aria-disabled={outOfStock}
                      className={`w-full sm:flex-1 h-11 min-h-11 shrink-0 text-xs font-bold tracking-wider rounded-lg flex items-center justify-center space-x-2 transition-all duration-300 ${
                        outOfStock
                          ? "bg-slate-200 text-slate-500 cursor-not-allowed shadow-none"
                          : "bg-[#153020] hover:bg-[#8f2d24] text-[#faf6f0] shadow hover:shadow-lg transform active:scale-98 cursor-pointer touch-manipulation"
                      }`}
                    >
                      {outOfStock ? (
                        <>
                          <AlertTriangle className="w-4 h-4 text-slate-500" />
                          <span>TẠM HẾT HÀNG</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-4 h-4 text-white" />
                          <span>THÊM VÀO GIỎ HÀNG</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center space-x-2 mt-4 text-[10px] text-slate-500 justify-center sm:justify-start">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                    <span>Sản phẩm thiên nhiên sấy hữu cơ đặc sản Tây Bắc, bồi bổ dài lâu.</span>
                  </div>
                </div>

              </div>

              {/* Health Benefits checklist box */}
              <div className="bg-gradient-to-br from-[#153020]/5 to-[#153020]/10 border border-[#e6dfd3] rounded-xl p-5 md:col-start-1 md:row-start-2">
                <h4 className="font-serif text-sm font-bold text-[#153020] tracking-wider uppercase mb-3 flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-[#8f2d24]" />
                  <span>CÔNG DỤNG CHO SỨC KHỎE</span>
                </h4>
                <ul className="space-y-2.5">
                  {product.benefits.map((benefit, idx) => (
                    <li key={idx} className="flex items-start space-x-2.5 text-xs text-[#2c3d31]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#8f2d24] mt-1.5 flex-shrink-0" />
                      <span className="font-sans leading-relaxed">{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

              {/* Mobile-only note under the health benefits box */}
              <div className="md:hidden flex items-center space-x-2 mt-5 text-[10px] text-slate-500 justify-center text-center">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                <span>Sản phẩm thiên nhiên sấy hữu cơ đặc sản Tây Bắc, bồi bổ dài lâu.</span>
              </div>
            </div>
          </div>

          {/* Mobile sticky action bar — quantity + add to cart on one line at the bottom */}
          <div className="md:hidden shrink-0 border-t border-[#dfd4c0] bg-[#faf8f4] px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-10px_24px_-18px_rgba(21,48,32,0.45)]">
            <div className="flex items-center gap-2.5">
              <div className={`flex items-center justify-between border border-[#c4bcae] rounded-lg bg-white h-11 w-[104px] shrink-0 overflow-hidden ${
                outOfStock ? "opacity-50" : ""
              }`}>
                <button
                  type="button"
                  onClick={handleDecrement}
                  disabled={outOfStock}
                  aria-label="Giảm"
                  className="h-full w-9 flex items-center justify-center text-[#153020] active:bg-[#faf6ee] disabled:cursor-not-allowed disabled:active:bg-transparent text-lg font-bold cursor-pointer touch-manipulation"
                >
                  -
                </button>
                <span className="font-sans font-bold text-[#153020] text-sm select-none tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  disabled={outOfStock || quantity >= MAX_DETAIL_QUANTITY}
                  aria-label="Tăng"
                  className="h-full w-9 flex items-center justify-center text-[#153020] active:bg-[#faf6ee] disabled:opacity-40 disabled:cursor-not-allowed disabled:active:bg-transparent text-lg font-bold cursor-pointer touch-manipulation"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={submitAddToCart}
                disabled={outOfStock}
                aria-disabled={outOfStock}
                className={`flex-1 min-w-0 h-11 min-h-11 text-[11px] min-[380px]:text-xs font-bold tracking-wide min-[380px]:tracking-wider rounded-lg flex items-center justify-center gap-1.5 transition-colors duration-200 whitespace-nowrap ${
                  outOfStock
                    ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                    : "bg-[#153020] active:bg-[#8f2d24] hover:bg-[#8f2d24] text-[#faf6f0] shadow hover:shadow-lg cursor-pointer touch-manipulation"
                }`}
              >
                {outOfStock ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    <span>TẠM HẾT HÀNG</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-white flex-shrink-0" />
                    <span>THÊM VÀO GIỎ HÀNG</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailModal({
  product,
  supportPhone = "0569315315",
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  if (!product) return null;

  return (
    <ProductDetailContent
      key={product.id}
      product={product}
      supportPhone={supportPhone}
      onClose={onClose}
      onAddToCart={onAddToCart}
    />
  );
}
