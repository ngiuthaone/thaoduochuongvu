import { useState, FormEvent } from "react";
import { X, CheckCircle, PhoneCall, Calendar, Receipt, Truck, AlertTriangle } from "lucide-react";
import { CartItem, OrderDetails } from "../types";
import { vietnamProvinces } from "../data/vietnam";
import { useOverlay } from "../utils/overlay";
import { isOutOfStock } from "../utils/productStatus";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  supportPhone?: string;
  onOrderSuccess: (orderId: string, orderDetails: OrderDetails) => void | Promise<unknown>;
  clearCart: () => void;
}

const normalizePhone = (value: string) => value.replace(/[\s.\-()]/g, "");

function CheckoutModalContent({
  onClose,
  cart,
  supportPhone = "0569315315",
  onOrderSuccess,
  clearCart,
}: Omit<CheckoutModalProps, "isOpen">) {
  const displaySupportPhone = supportPhone.trim() || "0569315315";
  const supportPhoneHref = `tel:${displaySupportPhone.replace(/[^0-9+]/g, "")}`;
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [orderTimeText, setOrderTimeText] = useState("");
  const [errorText, setErrorText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Closing before submitting keeps the cart intact; closing after a successful order clears it.
  const handleClose = () => {
    if (isSubmitting) return;
    if (isSubmitted) clearCart();
    onClose();
  };

  useOverlay(true, handleClose);

  const unavailableItems = cart.filter((item) => isOutOfStock(item.product));
  const hasUnavailable = unavailableItems.length > 0;
  const totalAmount = cart.reduce(
    (sum, item) => (isOutOfStock(item.product) ? sum : sum + item.product.price * item.quantity),
    0
  );

  const formatVND = (num: number) => {
    return num.toLocaleString("vi-VN") + "đ";
  };

  const handleOrderSubmission = async (e: FormEvent) => {
    e.preventDefault();
    setErrorText("");
    if (isSubmitting) return;

    if (cart.length === 0) {
      setErrorText("Giỏ hàng của bạn đang trống. Vui lòng chọn sản phẩm trước khi đặt hàng.");
      return;
    }

    if (cart.some((item) => isOutOfStock(item.product))) {
      setErrorText(
        `Sản phẩm ${unavailableItems.map((item) => item.product.name).join(", ")} tạm hết hàng. Vui lòng xóa khỏi giỏ hàng và thử lại.`
      );
      return;
    }

    if (!fullName.trim() || !phoneNumber.trim() || !address.trim()) {
      setErrorText("Vui lòng điền đầy đủ các thông tin bắt buộc (*)");
      return;
    }

    if (!province || !district) {
      setErrorText("Vui lòng chọn Tỉnh/Thành phố và Quận/Huyện");
      return;
    }

    // Accept 9-11 digits with an optional leading "+" (spaces, dots, dashes and parentheses ignored)
    const cleanedPhone = normalizePhone(phoneNumber);
    if (!/^\+?\d{9,11}$/.test(cleanedPhone)) {
      setErrorText("Số điện thoại không khả dụng. Vui lòng nhập đúng 9 - 11 chữ số.");
      return;
    }

    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const code = `HV-${randomNum}`;

    const now = new Date();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const date = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const year = now.getFullYear();
    const formattedTime = `${hours}:${minutes}, Ngày ${date}/${month}/${year}`;

    const newOrder: OrderDetails = {
      fullName: fullName.trim(),
      phoneNumber: cleanedPhone,
      address: `${address.trim()}, ${district}, ${province}`,
      note: note.trim(),
      items: cart.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        quantity: item.quantity,
        price: item.product.price,
      })),
      totalAmount: totalAmount,
      createdAt: formattedTime,
      status: "preparing",
    };

    setIsSubmitting(true);
    try {
      // Only show the success invoice after the server has stored the order.
      // This surfaces rate-limit or validation errors and keeps the cart intact for retry.
      await onOrderSuccess(code, newOrder);
      setOrderTimeText(formattedTime);
      setIsSubmitted(true);
    } catch (error) {
      setErrorText(
        error instanceof Error && error.message
          ? error.message
          : "Không thể gửi đơn hàng. Vui lòng kiểm tra kết nối và thử lại."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keep the submitted phone human-readable on the success screen (original spacing preserved)
  const displayPhone = phoneNumber.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={handleClose}
      />

      {/* Modal Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Đặt hàng nhanh"
        className="relative bg-[#faf8f4] w-full max-w-xl rounded-t-2xl sm:rounded-2xl shadow-2xl border border-[#e6dfd3] max-h-[100dvh] sm:max-h-[90vh] overflow-y-auto z-10 transform scale-100 transition-all duration-300"
      >
        {/* Close button icon */}
        <button
          type="button"
          onClick={handleClose}
          disabled={isSubmitting}
          className="absolute right-3 sm:right-4 top-3 sm:top-4 p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer disabled:opacity-40 disabled:cursor-wait z-20"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-4 sm:p-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {!isSubmitted ? (
            /* PHASE 1: FILL FORM */
            <form onSubmit={handleOrderSubmission} noValidate className="space-y-6">
              <div className="text-center">
                <h3 className="font-serif text-lg sm:text-2xl font-bold text-[#153020] pr-8 sm:pr-0">ĐẶT HÀNG NHANH</h3>
                <div className="text-slate-600 text-xs mt-2 leading-relaxed font-sans max-w-sm mx-auto space-y-0.5">
                  <div className="font-bold text-[#8f2d24] uppercase tracking-wider text-[11px]">Giao hàng toàn quốc</div>
                  <div className="text-[11px]">Miền Bắc: <span className="font-semibold text-[#153020]">1-3 ngày</span></div>
                  <div className="text-[11px]">Miền Trung/Nam: <span className="font-semibold text-[#153020]">3-4 ngày</span></div>
                </div>
                <div className="h-0.5 w-16 bg-[#8f2d24] mx-auto mt-2.5 rounded-full" />
              </div>

              {/* Error label */}
              {errorText && (
                <div role="alert" className="bg-red-50 text-red-700 text-xs px-4 py-2.5 rounded-md border border-red-200 font-sans">
                  ⚠ {errorText}
                </div>
              )}

              {hasUnavailable && (
                <div role="alert" data-stock-warning className="flex items-start gap-2 bg-slate-100 text-slate-700 text-xs px-4 py-2.5 rounded-md border border-slate-300 font-sans leading-relaxed">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-slate-600" />
                  <span>
                    <strong>{unavailableItems.map((item) => item.product.name).join(", ")}</strong> tạm hết hàng nên đơn hàng chưa thể gửi. Vui lòng đóng bảng này, mở giỏ hàng và xóa sản phẩm hết hàng để tiếp tục.
                  </span>
                </div>
              )}

              {/* Form Input fields */}
              <div className="space-y-4">
                {/* Full name */}
                <div>
                  <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5">
                    Họ và tên của bạn <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Ví dụ: Nguyễn Văn A"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] placeholder-slate-400 font-sans"
                  />
                </div>

                {/* Phone number */}
                <div>
                  <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5">
                    Số điện thoại liên hệ <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="Ví dụ: 0987654321"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] placeholder-slate-400 font-sans"
                  />
                </div>

                {/* Address */}
                <div>
                  <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5">
                    Địa chỉ nhận hàng chi tiết <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="street-address"
                    placeholder="Số nhà, ngõ ngách, tên đường, xã, thôn"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] placeholder-slate-400 font-sans"
                  />
                </div>

                {/* Province / District selects */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5">
                      Tỉnh/Thành phố <span className="text-red-600">*</span>
                    </label>
                    <select
                      required
                      value={province}
                      onChange={(e) => {
                        setProvince(e.target.value);
                        setDistrict("");
                      }}
                      className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] text-slate-900 font-sans"
                    >
                      <option value="">Chọn Tỉnh/Thành phố</option>
                      {vietnamProvinces.map((p) => (
                        <option key={p.id} value={p.name}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5">
                      Quận/Huyện <span className="text-red-600">*</span>
                    </label>
                    <select
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      disabled={!province}
                      className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] text-slate-900 font-sans disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      <option value="">Chọn Quận/Huyện</option>
                      {province &&
                        vietnamProvinces
                          .find((p) => p.name === province)
                          ?.districts.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                    </select>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5">
                    Ghi chú yêu cầu thêm
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Nhập ghi chú hoặc yêu cầu bọc quà riêng cho đơn hàng..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] placeholder-slate-400 font-sans resize-none"
                  />
                </div>
              </div>

              {/* Order Invoice Brief Preview */}
              <div className="bg-[#f2efe6] border border-[#e0d9cd] rounded-xl p-3.5 sm:p-4.5 space-y-2.5">
                <div className="flex items-center space-x-2 text-xs font-bold text-[#153020] uppercase">
                  <Receipt className="w-4 h-4 text-slate-700" />
                  <span>Tóm tắt đơn hàng ({cart.reduce((sum, i) => sum + i.quantity, 0)} món)</span>
                </div>

                <div className="max-h-24 overflow-y-auto space-y-1 text-xs text-[#3d4940] pr-1 font-sans">
                  {cart.map((item) => {
                    const outOfStock = isOutOfStock(item.product);
                    return (
                      <div key={item.product.id} className="flex flex-col min-[390px]:flex-row min-[390px]:justify-between min-[390px]:items-center gap-0.5 py-1 border-b border-white/40">
                        <span className={`truncate max-w-full min-[390px]:max-w-[320px] ${outOfStock ? "text-slate-400 line-through" : ""}`}>
                          {item.product.name} ×{item.quantity}
                          {outOfStock && <span className="ml-1.5 text-[9px] font-bold uppercase text-slate-500 no-underline">(Tạm hết hàng)</span>}
                        </span>
                        <span className={`font-semibold ${outOfStock ? "text-slate-400 line-through" : "text-slate-700"}`}>{formatVND(item.product.price * item.quantity)}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[#dfd4c0]/50 space-y-1">
                  <div className="flex flex-col min-[390px]:flex-row min-[390px]:justify-between min-[390px]:items-center gap-1 text-sm font-sans">
                    <span className="font-semibold text-[#153020]">GIÁ TRỊ HOÁ ĐƠN:</span>
                    <span className="text-base font-bold text-[#8f2d24]">{formatVND(totalAmount)}</span>
                  </div>
                  <div className="text-right text-[11px] text-slate-500 font-sans italic">
                    chưa bao gồm phí vận chuyển
                  </div>
                </div>

                <div className="pt-2.5 mt-2.5 border-t border-dashed border-[#dfd4c0]/60 text-[10.5px] sm:text-[11px] text-[#425246] leading-relaxed font-sans">
                  <div className="flex items-start space-x-2">
                    <Truck className="w-4 h-4 text-[#8f2d24] shrink-0 mt-0.5" />
                    <span>
                      Phí giao hàng thay đổi tuỳ thuộc vào trọng lượng sản phẩm, vui lòng chờ xác nhận phí giao hàng từ <strong>Thảo Dược Hương Vũ</strong> hoặc liên hệ Số điện thoại <a href={supportPhoneHref} className="font-bold text-[#8f2d24] hover:underline">{displaySupportPhone}</a> để biết được thông tin nhanh nhất.
                    </span>
                  </div>
                </div>
              </div>

              {/* CTA button */}
              <button
                type="submit"
                disabled={isSubmitting || hasUnavailable}
                className={`w-full h-12 text-xs font-bold tracking-widest rounded-lg flex items-center justify-center space-x-2 transition-all duration-300 ${
                  hasUnavailable
                    ? "bg-slate-300 text-slate-500 shadow-none cursor-not-allowed"
                    : isSubmitting
                      ? "bg-[#8f2d24] opacity-70 text-white shadow-none cursor-wait"
                      : "bg-[#8f2d24] hover:bg-[#aa392e] text-white shadow hover:shadow-lg transform active:scale-98 cursor-pointer"
                }`}
              >
                <span>
                  {isSubmitting
                    ? "ĐANG GỬI ĐƠN HÀNG..."
                    : hasUnavailable
                      ? "CÓ SẢN PHẨM TẠM HẾT HÀNG"
                      : "XÁC NHẬN ĐẶT HÀNG"}
                </span>
              </button>
            </form>
          ) : (
            /* PHASE 2: SUBMITTED SUCCESS */
            <div className="text-center py-4 space-y-6">
              <div className="mx-auto w-16 h-16 rounded-full bg-[#153020] text-emerald-400 flex items-center justify-center shadow-xl border border-white">
                <CheckCircle className="w-9 h-9 fill-transparent" />
              </div>

              <div className="space-y-2 select-none">
                <h3 className="font-serif text-2xl font-bold text-[#153020]">ĐẶT HÀNG THÀNH CÔNG!</h3>
                <p className="text-slate-500 text-xs font-sans">
                  Cảm ơn <span className="font-semibold text-[#153020]">{fullName}</span>, Đơn hàng của bạn đã được tiếp nhận thành phẩm.
                </p>
              </div>

              {/* Order Invoice Block cards */}
              <div className="bg-white border border-[#dfd4c0] rounded-2xl p-5 space-y-3.5 max-w-sm mx-auto shadow-inner text-left text-xs text-slate-600 font-sans">
                <div className="flex justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-400">Thời gian tạo:</span>
                  <span className="font-medium text-[#153020] flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1" />
                    <span>{orderTimeText}</span>
                  </span>
                </div>
                <div className="flex justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-400">Hình thức:</span>
                  <span className="font-medium text-slate-700">Thanh toán tại nhà (COD)</span>
                </div>
                <div className="flex justify-between pb-1">
                  <span className="text-slate-400">Giá trị hoá đơn:</span>
                  <span className="font-bold text-[#8f2d24] text-sm">{formatVND(totalAmount)}</span>
                </div>
                <div className="text-right text-[10px] text-slate-400 italic pb-2 border-b border-slate-100">
                  (chưa bao gồm phí vận chuyển)
                </div>
                <div className="pt-1.5 flex items-start text-[11px] text-[#153020]/90 leading-relaxed">
                  <span className="text-emerald-600 font-bold mr-1.5 font-sans">✓</span>
                  <span>Cảm ơn quý khách đã tin tưởng đặt hàng. Thảo Dược Hương Vũ sẽ giao hàng sớm nhất có thể.</span>
                </div>
              </div>

              {/* Reassuring Note Call widget */}
              <div className="bg-[#f0f9f3] border border-[#bef3cc]/70 p-4.5 rounded-xl max-w-sm mx-auto flex items-start space-x-3 text-left">
                <div className="bg-[#153020] p-2 rounded-full text-emerald-400 mt-1 flex-shrink-0 animate-bounce">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-[#153020] font-serif text-xs">XÁC MINH NHANH TRONG 15 PHÚT</h4>
                  <p className="text-[11px] text-[#2c3d31] leading-relaxed mt-1 font-sans">
                    Thảo Dược Hương Vũ sẽ liên hệ tới số điện thoại <span className="font-bold text-[#8f2d24]">{displayPhone}</span> để xác minh địa chỉ giao hàng và đóng gói đơn hàng đúng chuẩn cho bạn!
                  </p>
                </div>
              </div>

              <div className="pt-4 flex flex-col justify-center sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-6 py-3 bg-[#153020] hover:bg-[#8f2d24] text-white text-xs font-bold tracking-wider rounded-lg transition-all shadow cursor-pointer uppercase h-11"
                >
                  TIẾP TỤC MUA SẮM
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CheckoutModal(props: CheckoutModalProps) {
  if (!props.isOpen) return null;

  return <CheckoutModalContent {...props} />;
}
