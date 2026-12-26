import { useEffect, useRef } from "react";
import { X, Trash2, ShoppingBag, ArrowRight, Truck, CheckCircle, AlertTriangle } from "lucide-react";
import { CartItem } from "../types";
import { useOverlay } from "../utils/overlay";
import { isOutOfStock } from "../utils/productStatus";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  supportPhone?: string;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: () => void;
  addedNotice?: { message: string; productId: string } | null;
  onDismissAddedNotice?: () => void;
}

export default function CartDrawer({
  isOpen,
  onClose,
  cart,
  supportPhone = "0569315315",
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
  addedNotice,
  onDismissAddedNotice,
}: CartDrawerProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const displaySupportPhone = supportPhone.trim() || "0569315315";
  const supportPhoneHref = `tel:${displaySupportPhone.replace(/[^0-9+]/g, "")}`;

  // Lock page scroll while the drawer is open and close it on Escape (top-most overlay only).
  useOverlay(isOpen, onClose);

  // Bring the freshly added product into view (and highlight it) without covering anything
  useEffect(() => {
    if (!isOpen || !addedNotice || !listRef.current) return;
    const items = Array.from(listRef.current.querySelectorAll("[data-cart-item]")) as HTMLElement[];
    const item = items.find((el) => el.dataset.cartItem === addedNotice.productId);
    if (item && typeof item.scrollIntoView === "function") {
      item.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isOpen, addedNotice]);

  if (!isOpen) return null;

  const unavailableItems = cart.filter((item) => isOutOfStock(item.product));
  const hasUnavailable = unavailableItems.length > 0;
  const totalAmount = cart.reduce(
    (sum, item) => (isOutOfStock(item.product) ? sum : sum + item.product.price * item.quantity),
    0
  );

  const formatVND = (num: number) => {
    return num.toLocaleString("vi-VN") + "đ";
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div className="w-[100dvw] sm:w-screen sm:max-w-md bg-[#faf8f4] shadow-2xl border-l border-[#dfd4c0] flex flex-col h-dvh sm:h-full transform transition-all duration-300">
          
          {/* Header */}
          <div className="px-4 sm:px-5 py-4 sm:py-6 bg-[#153020] text-white flex items-center justify-between shadow-md">
            <div className="flex items-center space-x-2.5 min-w-0">
              <ShoppingBag className="w-5 h-5 text-yellow-400" />
              <h2 className="font-serif text-base sm:text-lg font-bold tracking-wide truncate">GIỎ HÀNG CỦA BẠN</h2>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-white/10 text-white transition-colors cursor-pointer"
              aria-label="Đóng giỏ hàng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Inline "just added" confirmation — sits in normal flow under the header, never covers items */}
          {addedNotice && (
            <div
              role="status"
              aria-live="polite"
              className="shrink-0 flex items-start gap-2.5 bg-[#eef6ee] border-b border-[#cddccb] px-4 sm:px-5 py-2.5 text-[#153020]"
            >
              <CheckCircle className="w-4 h-4 text-[#2f7d4f] flex-shrink-0 mt-0.5" />
              <span className="font-sans text-[11px] sm:text-xs font-semibold leading-snug flex-1 min-w-0">
                {addedNotice.message}
              </span>
              {onDismissAddedNotice && (
                <button
                  type="button"
                  onClick={onDismissAddedNotice}
                  className="p-0.5 -m-0.5 text-[#153020]/50 hover:text-[#153020] rounded transition-colors cursor-pointer flex-shrink-0"
                  aria-label="Đóng thông báo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Cart items list */}
          <div ref={listRef} className="flex-1 overflow-y-auto py-4 sm:py-6 px-3 sm:px-4 space-y-3 sm:space-y-4">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center p-6 bg-white/40 rounded-xl border border-dashed border-[#dfd4c0] max-w-sm mx-auto my-6">
                <ShoppingBag className="w-12 h-12 text-[#153020]/20 mb-3" />
                <h3 className="font-serif text-[#153020] font-bold text-sm">Giỏ hàng rỗng</h3>
                <p className="text-slate-400 text-xs mt-1.5 leading-relaxed font-sans max-w-xs">
                  Hiện bạn chưa có sản phẩm nào trong giỏ. Vui lòng khám phá thảo dược bồi bổ sức khỏe của chúng tôi!
                </p>
                <button
                  onClick={onClose}
                  className="mt-5 px-5 py-2.5 bg-[#153020] hover:bg-[#8f2d24] text-white rounded-lg text-xs font-semibold tracking-wider transition-colors cursor-pointer"
                >
                  TIẾP TỤC MUA SẮM
                </button>
              </div>
            ) : (
              cart.map((item) => {
                const isJustAdded = addedNotice?.productId === item.product.id;
                const outOfStock = isOutOfStock(item.product);
                return (
                <div
                  key={item.product.id}
                  data-cart-item={item.product.id}
                  data-stock-status={outOfStock ? "out-of-stock" : "in-stock"}
                  className={`flex items-center p-3 sm:p-3.5 rounded-xl shadow-sm transition-all duration-300 relative border ${
                    outOfStock
                      ? "border-slate-300 bg-slate-100"
                      : isJustAdded
                        ? "border-[#2f7d4f] ring-2 ring-[#2f7d4f]/15 bg-[#f6faf5] shadow-md"
                        : "border-[#e8dfcf] bg-white hover:shadow-md"
                  }`}
                >
                  {/* Item Image */}
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden flex-shrink-0 bg-[#f4ece0] border border-[#e8dfcf] mr-3">
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className={`w-full h-full object-cover ${outOfStock ? "grayscale opacity-75" : ""}`}
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  {/* Product Metadata & Action row */}
                  <div className="flex-1 min-w-0 pr-7">
                    <h4 className={`font-serif text-xs font-bold truncate mb-0.5 ${outOfStock ? "text-slate-500" : "text-[#153020]"}`}>
                      {item.product.name}
                    </h4>
                    <p className={`font-sans text-xs font-semibold mb-1 ${outOfStock ? "text-slate-400 line-through" : "text-[#8f2d24]"}`}>
                      {formatVND(item.product.price)}
                    </p>
                    {outOfStock && (
                      <p className="mb-1.5 inline-flex items-center gap-1 rounded bg-slate-200 px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase tracking-wider text-slate-600">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Tạm hết hàng
                      </p>
                    )}

                    {/* Quantity modifier controls */}
                    <div className="flex flex-col min-[390px]:flex-row min-[390px]:items-center gap-2 min-[390px]:gap-3">
                      <div className={`flex items-center border rounded bg-white text-xs overflow-hidden h-7 ${
                        outOfStock ? "border-slate-300 opacity-60" : "border-[#dfd4c0]"
                      }`}>
                        <button
                          onClick={() => {
                            if (item.quantity > 1) {
                              onUpdateQuantity(item.product.id, item.quantity - 1);
                            } else {
                              onRemoveItem(item.product.id);
                            }
                          }}
                          className="px-2.5 py-0.5 hover:bg-slate-50 font-bold cursor-pointer"
                          aria-label={`Giảm số lượng ${item.product.name}`}
                        >
                          -
                        </button>
                        <span className="px-2 font-mono text-slate-700 font-bold select-none text-[11px]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                          disabled={outOfStock}
                          aria-label={`Tăng số lượng ${item.product.name}`}
                          className="px-2.5 py-0.5 hover:bg-slate-50 font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        >
                          +
                        </button>
                      </div>

                      <span className="font-sans text-[11px] text-slate-400">
                        Tổng: <span className={`font-semibold ${outOfStock ? "text-slate-400 line-through" : "text-slate-700"}`}>{formatVND(item.product.price * item.quantity)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Remove button */}
                  <button
                    onClick={() => onRemoveItem(item.product.id)}
                    className="absolute right-3 top-3 p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                    aria-label="Xóa sản phẩm"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                );
              })
            )}
          </div>

          {/* Checkout Footer Block */}
          {cart.length > 0 && (
            <div className="border-t border-[#dfd4c0] bg-white p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4">
              {hasUnavailable && (
                <div
                  role="alert"
                  data-stock-warning
                  className="flex items-start gap-2 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2.5 font-sans text-[11px] leading-relaxed text-slate-700"
                >
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-slate-600" />
                  <span>
                    <strong>{unavailableItems.map((item) => item.product.name).join(", ")}</strong> đang tạm hết hàng.
                    Vui lòng xóa sản phẩm hết hàng khỏi giỏ để tiếp tục đặt hàng hoặc liên hệ hotline{" "}
                    <a href={supportPhoneHref} className="font-bold text-[#8f2d24] hover:underline">{displaySupportPhone}</a>.
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center text-sm font-sans">
                <span className="text-[#a1b8aa]/40 font-bold">
                  {hasUnavailable ? "TẠM TÍNH (SẢN PHẨM CÒN HÀNG):" : "TẠM TÍNH:"}
                </span>
                <span className="text-xl font-bold font-serif text-[#153020] tracking-tight">{formatVND(totalAmount)}</span>
              </div>
              <div className="text-[11px] text-[#153020] flex items-start space-x-2 bg-[#eadecc]/30 px-3 py-2.5 rounded-lg border border-[#dfd4c0] leading-relaxed font-sans font-medium">
                <Truck className="w-4 h-4 text-[#8f2d24] shrink-0 mt-0.5" />
                <span>
                  Phí giao hàng thay đổi tuỳ thuộc vào trọng lượng sản phẩm, vui lòng chờ xác nhận phí giao hàng từ <strong>Thảo Dược Hương Vũ</strong> hoặc liên hệ Số điện thoại <a href={supportPhoneHref} className="font-bold text-[#8f2d24] hover:underline">{displaySupportPhone}</a> để biết được thông tin nhanh nhất.
                </span>
              </div>

              <button
                onClick={onCheckout}
                disabled={hasUnavailable}
                aria-disabled={hasUnavailable}
                data-cart-checkout
                className={`w-full h-12 text-xs font-bold tracking-widest rounded-lg flex items-center justify-center space-x-2 transition-all duration-300 ${
                  hasUnavailable
                    ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                    : "bg-[#8f2d24] hover:bg-[#aa392e] text-white shadow hover:shadow-lg transform active:scale-98 cursor-pointer"
                }`}
              >
                <span>{hasUnavailable ? "KHÔNG THỂ ĐẶT HÀNG" : "TIẾN HÀNH ĐẶT HÀNG"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
