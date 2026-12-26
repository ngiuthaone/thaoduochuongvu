import { useState, FormEvent } from "react";
import { Phone, MapPin, Mail, Clock, Send, CheckCircle } from "lucide-react";
import { ContactData } from "../types";

interface ContactProps {
  contactData: ContactData;
  onAddConsultation: (consultation: { name: string; phone: string; message: string }) => void | Promise<unknown>;
}

export default function Contact({ contactData, onAddConsultation }: ContactProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg("");
    setIsSuccess(false);

    const cleanName = name.trim();
    const cleanPhone = phone.replace(/[\s.\-()]/g, "").trim();
    if (!cleanName) {
      setErrorMsg("Vui lòng nhập họ và tên của bạn.");
      return;
    }
    if (!cleanPhone) {
      setErrorMsg("Vui lòng nhập số điện thoại cần gọi.");
      return;
    }
    if (!/^\+?\d{9,11}$/.test(cleanPhone)) {
      setErrorMsg("Số điện thoại không hợp lệ. Vui lòng nhập 9 - 11 chữ số.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddConsultation({
        name: cleanName,
        phone: cleanPhone,
        message: msg.trim(),
      });
      setIsSuccess(true);
      setName("");
      setPhone("");
      setMsg("");
      setTimeout(() => {
        setIsSuccess(false);
      }, 6000);
    } catch (error) {
      setErrorMsg(
        error instanceof Error && error.message
          ? error.message
          : "Không thể gửi yêu cầu tư vấn. Vui lòng kiểm tra kết nối và thử lại."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-16 bg-[#faf8f4] border-t border-[#dfd4c0]/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Block Contact */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="font-serif italic text-sm text-[#8f2d24] font-medium uppercase tracking-widest block mb-2 font-semibold">
            Kết Nối Trực Tiếp
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-[#153020] tracking-tight">
            LIÊN HỆ VỚI CHÚNG TÔI
          </h2>
          <div className="h-0.5 w-16 bg-[#d4af37] mx-auto mt-4 rounded-full" />
          <p className="text-slate-500 text-xs sm:text-sm mt-4 leading-relaxed font-sans font-light">
            Chúng tôi luôn ở đây hỗ trợ giải đáp mọi thắc mắc về dược tính thảo dược quý của bạn. Gọi hotline hoặc điền biểu mẫu tư vấn ngay!
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          
          {/* Left Column: Store locations */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#153020] to-[#0c1f14] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-xl border border-[#dfd4c0]/10">
            <div className="space-y-8">
              <div>
                <h3 className="font-serif text-lg font-bold tracking-wider text-[#d4af37] mb-2 uppercase">
                  {contactData.companyName}
                </h3>
                <p className="font-sans text-[11px] uppercase tracking-widest text-[#a1b8aa]">
                  {contactData.tagline}
                </p>
                <div className="h-0.5 w-12 bg-white/20 mt-3 rounded-full" />
              </div>

              {/* Information list contact widgets */}
              <div className="space-y-5">
                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-full bg-white/10 text-[#d4af37] mt-0.5 flex-shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-sans font-bold text-xs text-white uppercase tracking-wider">Địa chỉ</h4>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{contactData.address}</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-full bg-white/10 text-[#d4af37] mt-0.5 flex-shrink-0">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-sans font-bold text-xs text-white uppercase tracking-wider">Hotline Tư Vấn Thảo Dược</h4>
                    <p className="text-sm font-bold text-yellow-300 mt-0.5">{contactData.phone}</p>
                    <p className="text-[10px] text-slate-400">Ấn để gọi</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-full bg-white/10 text-[#d4af37] mt-0.5 flex-shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-sans font-bold text-xs text-white uppercase tracking-wider">Email liên hệ</h4>
                    <p className="text-xs text-slate-300 mt-1">{contactData.email}</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-full bg-white/10 text-[#d4af37] mt-0.5 flex-shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-sans font-bold text-xs text-white uppercase tracking-wider">Thời gian tiếp nhận</h4>
                    <p className="text-xs text-slate-300 mt-1">{contactData.workingHours}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-8 border-t border-white/10 text-center select-none">
              <span className="text-[11px] text-slate-400 font-sans tracking-widest uppercase block">
                ⭐ Thảo dược sấy bảo toàn dược tính hàng đầu ⭐
              </span>
            </div>
          </div>

          {/* Right Column: Contact/Inquiry forms */}
          <div className="lg:col-span-7 bg-[#fbf9f5] border border-[#dfd4c0] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-between">
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#153020] mb-1">THÔNG TIN NHẬN TƯ VẤN</h3>
                <p className="text-slate-500 text-xs font-sans">
                  Để lại thông tin và cầu hỏi để được tư vấn miễn phí nhanh nhất.
                </p>
              </div>

              {errorMsg && (
                <div role="alert" className="bg-red-50 text-red-700 text-xs px-4 py-3 rounded-lg border border-red-200 flex items-center space-x-3 font-sans">
                  <span>⚠ {errorMsg}</span>
                </div>
              )}

              {isSuccess && (
                <div role="status" className="bg-emerald-50 text-emerald-800 text-xs px-4 py-3 rounded-lg border border-emerald-200 flex items-center space-x-3 font-sans">
                  <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <span>Lời nhắn của khách hàng đã được tiếp nhận, Thảo Dược Hương Vũ sẽ liên hệ bạn sớm nhất có thể.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5 font-sans">
                    Họ và tên của bạn <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nguyễn Văn A"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] placeholder-slate-400 font-sans"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5 font-sans">
                    Số điện thoại cần gọi <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="Số điện thoại của bạn"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] placeholder-slate-400 font-sans"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#153020] uppercase tracking-wide mb-1.5 font-sans">
                  Nội dung câu hỏi hoặc triệu chứng sức khỏe cần hỏi
                </label>
                <textarea
                  rows={4}
                  placeholder="Ví dụ: Tôi bị đau tức mỏi xương khớp khi giao mùa, hoặc tôi cần tìm mua củ Sâm Ngọc Linh rừng để ngâm mật ong..."
                  value={msg}
                  onChange={(e) => setMsg(e.target.value)}
                  className="w-full bg-white border border-[#c4bcae] rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#153020] placeholder-slate-400 font-sans resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 bg-[#153020] hover:bg-[#8f2d24] disabled:opacity-70 disabled:cursor-wait text-white text-xs font-bold tracking-widest rounded-lg flex items-center justify-center space-x-2 shadow hover:shadow-lg transition-all duration-300 transform active:scale-98 cursor-pointer"
              >
                <Send className="w-4 h-4 text-white" />
                <span>{isSubmitting ? "ĐANG GỬI..." : "GỬI ĐĂNG KÝ NGAY"}</span>
              </button>
            </form>
          </div>

        </div>

      </div>
    </section>
  );
}
