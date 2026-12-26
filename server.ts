import express from "express";
import path from "path";
import fs from "fs";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { products as initialProducts, categories as initialCategories } from "./src/data.js";
import { isOutOfStock } from "./src/utils/productStatus.js";
import {
  createRateLimiter,
  requireSameOrigin,
  securityHeaders,
} from "./serverSecurity.js";

const DB_FILE = path.join(process.cwd(), "db.json");
const SITE_STATE_ID = "main";
const SUPABASE_READ_TIMEOUT_MS = Number(process.env.SUPABASE_READ_TIMEOUT_MS || 1500);
const SUPABASE_RETRY_COOLDOWN_MS = Number(process.env.SUPABASE_RETRY_COOLDOWN_MS || 30000);
let supabaseRetryAfter = 0;

function withTimeout<T>(promise: PromiseLike<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}
const ADMIN_SESSION_COOKIE = "huongvu_admin_session";
const ADMIN_SESSION_HOURS = Number(process.env.ADMIN_SESSION_HOURS || 8);
const IMAGE_BUCKET = process.env.SUPABASE_IMAGE_BUCKET || "site-images";

function getAdminSessionSecret(): string | null {
  const configured =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (configured) return configured;
  // Fail closed in production rather than signing admin cookies with a public fallback.
  if (process.env.NODE_ENV === "production") return null;
  return "dev-admin-session-secret";
}

let imageBucketReady = false;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const supabase = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

interface DBState {
  products: any[];
  categories: any[];
  aboutUs: any;
  heroImage: string;
  orders: any[];
  contact: any;
  consultations: any[];
}

const defaultAboutUs = {
  subtitle: "Hành Trình Gìn Giữ Di Sản",
  title: "VỀ CHÚNG TÔI - THẢO DƯỢC HƯƠNG VŨ",
  description: "Sứ mệnh mang từng giọt tinh túy, thảo mộc quý của núi cao hoang dã Tây Bắc tiếp cận hàng triệu gia đình Việt mong muốn tăng tuổi thọ và bồi bổ sức khỏe tự nhiên.",
  quote: "“Chất lượng từ chữ TÂM, uy tín gầy dựng qua năm tháng”",
  paragraph1: "Thảo Dược Hương Vũ bắt đầu từ niềm yêu quý những sản vật tự nhiên của vùng núi Bắc Hà, Lào Cai và kinh nghiệm tìm hiểu, lựa chọn các loại thảo dược được người dân địa phương sử dụng qua nhiều thế hệ.",
  paragraph2: "Chúng tôi tập trung vào những sản phẩm thảo dược có nguồn gốc rõ ràng, được lựa chọn kỹ từ khâu nguyên liệu, làm sạch đến sơ chế và bảo quản. Với nhiều sản phẩm, Hương Vũ vẫn ưu tiên phương pháp chế biến thủ công nhằm giữ được đặc tính tự nhiên, màu sắc và hương thơm vốn có của nguyên liệu.",
  paragraph3: "Không chạy theo những lời quảng cáo phóng đại, Hương Vũ mong muốn khách hàng nhớ đến mình bằng sự chân thành, chất lượng ổn định và cách làm ăn lâu dài. Mỗi sản phẩm gửi đi đều là sự trân trọng dành cho thảo dược quê hương Bắc Hà và cho sự tin tưởng của từng khách hàng.",
  statNumber: "15+ Năm",
  statLabel: "Châm cứu & thảo dược thuần tự nhiên rừng sâu"
};

const defaultContact = {
  companyName: "THẢO DƯỢC HƯƠNG VŨ",
  tagline: "Thảo Dược Đông Y Tây Bắc",
  address: "037, Ngọc Uyển, Xã Bắc Hà, Tỉnh Lào Cai, Việt Nam.",
  phone: "(+84)569315315",
  email: "huongvu2306@gmail.com",
  workingHours: "7h30 sáng - 22h00 đêm hàng ngày (kể cả Thứ 7 và Chủ nhật).",
  footerDesc: "Nguồn dược liệu hoang dã sấy hữu cơ mang nguyên vẹn dược tính thượng hạng bồi bổ thể trạng cho gia đình bạn.",
  footerCopyright: "© 2026 Thảo Dược Hương Vũ. Bản quyền thiết kế ván hàng thuộc Sapa Organic Farm.",
  commitment1Title: "CAM KẾT CHÍNH HÃNG",
  commitment1Desc: "Đền bù ngay gấp 10 lần giá trị hóa đơn nếu phát hiện hàng giả, sâm giả hay không rõ nguồn gốc.",
  commitment2Title: "GIAO HÀNG ĐỒNG KIỂM",
  commitment2Desc: "Nhận hàng toàn quốc nhanh chóng, được bóc hộp kiểm tra và ngửi chất lượng dược phẩm trước khi thanh toán.",
  commitment3Title: "ĐỔI TRẢ MIỄN PHÍ",
  commitment3Desc: "Đổi trả sản phẩm trong vòng 7 ngày nếu bị bung gói chân không hoặc sấy ẩm mốc do lỗi vận chuyển.",
  zaloLink: "https://zalo.me/84569315315",
  facebookLink: "https://www.facebook.com/thaoduochuongvu",
  tiktokLink: "https://www.tiktok.com/@huonggoluanongsantaybac",
  bannerBadge: "100% Nguyên Liệu Thiên Nhiên Rừng Già",
  bannerSubtitle: "Thảo Dược Đông Y Tây Bắc",
  bannerTitle: "HƯƠNG VŨ",
  bannerTagline: "TINH TÚY NÚI RỪNG TÂY BẮC",
  bannerDesc: "Chuyên cung cấp sỉ lẻ thảo dược, nông sản Tây Bắc và đồ gỗ mỹ nghệ tuyển chọn. Sản phẩm được lựa chọn kỹ, ưu tiên nguồn gốc rõ ràng, chất lượng tốt và giá trị sử dụng lâu dài.",
  headerHome: "TRANG CHỦ",
  headerProducts: "SẢN PHẨM",
  headerAbout: "VỀ CHÚNG TÔI",
  headerContact: "LIÊN HỆ",
  headerSearch: "Tìm kiếm sản phẩm...",
  sectionProductsTitle: "SẢN PHẨM MỚI THU HOẠCH",
  sectionCategoriesTitle: "DANH MỤC NỔI BẬT",
  showCategoriesSection: true,
  showProductsSection: true,
  showAboutSection: true,
  showContactSection: true
};

const defaultHeroImage = "/src/assets/images/hero_nui_rung_huong_vu.jpg";

function getDefaultDB(): DBState {
  return {
    products: initialProducts,
    categories: initialCategories,
    aboutUs: defaultAboutUs,
    heroImage: defaultHeroImage,
    orders: [],
    contact: defaultContact,
    consultations: []
  };
}

function normalizeImagePath(value: unknown) {
  if (typeof value !== "string") return value;
  const legacyPrefix = "/src/assets/images/";
  if (!value.startsWith(legacyPrefix)) return value;
  const filename = value.slice(legacyPrefix.length).split("?")[0];
  if (!filename) return value;
  return `/api/static-image/${encodeURIComponent(filename)}`;
}

function normalizeHeroImagePath(value: unknown): string {
  if (typeof value !== "string") return "";
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return JSON.stringify(parsed.map((item) => normalizeImagePath(item)));
      }
    } catch (err) {
      console.warn("Failed to parse hero image list:", err);
    }
  }
  return normalizeImagePath(value) as string;
}

function normalizeProductImagePaths<T extends { image?: unknown; images?: unknown }>(product: T): T {
  return {
    ...product,
    image: normalizeImagePath(product.image),
    images: Array.isArray(product.images)
      ? product.images.map((item) => normalizeImagePath(item))
      : product.images,
  };
}

function normalizeDB(parsed: Partial<DBState>): DBState {
  const defaults = getDefaultDB();
  const products = Array.isArray(parsed.products) ? parsed.products : defaults.products;
  const categories = Array.isArray(parsed.categories) ? parsed.categories : defaults.categories;
  const heroImage = typeof parsed.heroImage === "string" ? parsed.heroImage : defaults.heroImage;
  return {
    products: products.map((product) => normalizeProductImagePaths(product)),
    categories: categories.map((category) => ({
      ...category,
      image: normalizeImagePath(category.image),
    })),
    aboutUs: { ...defaults.aboutUs, ...(parsed.aboutUs || {}) },
    heroImage: normalizeHeroImagePath(heroImage),
    orders: Array.isArray(parsed.orders) ? parsed.orders : defaults.orders,
    contact: { ...defaults.contact, ...(parsed.contact || {}) },
    consultations: Array.isArray(parsed.consultations) ? parsed.consultations : defaults.consultations
  };
}

// The public API replaces stored images with same-origin proxy URLs such as
// /api/product-image/:id/0. Those URLs are for rendering only and must never be
// persisted back into the database by the admin panel.
const ADMIN_PROXY_IMAGE_PREFIXES = ["/api/hero-image/", "/api/product-image/", "/api/category-image/"];

function hasUnresolvedAdminImageProxy(value: unknown): boolean {
  if (typeof value === "string") {
    if (value.startsWith("[")) {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed.some((item) => hasUnresolvedAdminImageProxy(item));
      } catch {
        // Not a JSON list; check the raw string below.
      }
    }
    return ADMIN_PROXY_IMAGE_PREFIXES.some((prefix) => value.startsWith(prefix));
  }
  if (Array.isArray(value)) return value.some((item) => hasUnresolvedAdminImageProxy(item));
  return false;
}

function getHeroImagesArray(value: string): string[] {
  try {
    if (value && value.startsWith("[")) {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch (err) {
    console.warn("Failed to parse hero image list:", err);
  }

  return value ? [value] : [];
}

function asHeroImageResponse(value: string) {
  const images = getHeroImagesArray(value);
  if (images.length <= 1) {
    const firstImage = images[0] || value;
    return firstImage.startsWith("data:") ? "/api/hero-image/0" : firstImage;
  }
  return JSON.stringify(images.map((_, index) => `/api/hero-image/${index}`));
}

function asCatalogImageResponse(value: string, path: string) {
  return typeof value === "string" && value.startsWith("data:") ? path : value;
}

function getProductImagesArray(product: any): string[] {
  if (Array.isArray(product.images) && product.images.length > 0) {
    return product.images.filter((item: unknown): item is string => typeof item === "string");
  }

  return typeof product.image === "string" && product.image ? [product.image] : [];
}

function getPublicDB(state: DBState): DBState {
  const products = state.products.map((product) => {
    const id = encodeURIComponent(String(product.id || ""));
    const images = getProductImagesArray(product);
    return {
      ...product,
      image: asCatalogImageResponse(String(product.image || ""), `/api/product-image/${id}/0`),
      images: images.map((image, index) =>
        asCatalogImageResponse(image, `/api/product-image/${id}/${index}`)
      ),
    };
  });

  const categories = state.categories.map((category) => {
    const id = encodeURIComponent(String(category.id || ""));
    return {
      ...category,
      image: asCatalogImageResponse(String(category.image || ""), `/api/category-image/${id}`),
    };
  });

  return {
    ...state,
    products,
    categories,
    heroImage: asHeroImageResponse(state.heroImage),
    orders: [],
    consultations: [],
  };
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function parseDataUrlImage(value: string) {
  const match = value.match(/^data:([^;,]+)(;base64)?,(.*)$/);
  if (!match) return null;

  const [, rawMimeType, isBase64, payload] = match;
  const mimeType = rawMimeType.trim().toLowerCase();
  // Only allow raster image types that we are willing to serve back verbatim.
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) return null;

  const buffer = isBase64
    ? Buffer.from(payload, "base64")
    : Buffer.from(decodeURIComponent(payload), "utf-8");

  return { buffer, mimeType };
}

function isSafeImageRedirect(value: string): boolean {
  return (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\//i.test(value);
}

function hasInvalidDataImage(value: unknown): boolean {
  if (typeof value === "string") {
    if (value.startsWith("[")) {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed.some(hasInvalidDataImage);
      } catch {
        // Not a JSON list; check the raw string below.
      }
    }
    return value.startsWith("data:") && parseDataUrlImage(value) === null;
  }
  if (Array.isArray(value)) return value.some(hasInvalidDataImage);
  return false;
}

function isValidPrice(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0;
  }
  return false;
}

function formatVietnamTimestamp(): string {
  return new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
}

function getImageExtension(mimeType: string) {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  if (mimeType === "image/gif") return "gif";
  return "jpg";
}

async function ensureImageBucket() {
  if (!supabase || imageBucketReady) return;

  const { error } = await supabase.storage.getBucket(IMAGE_BUCKET);
  if (!error) {
    imageBucketReady = true;
    return;
  }

  const { error: createError } = await supabase.storage.createBucket(IMAGE_BUCKET, {
    public: true,
    fileSizeLimit: 8 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  });

  if (createError && !String(createError.message || "").toLowerCase().includes("already")) {
    throw createError;
  }

  imageBucketReady = true;
}

async function externalizeDataUrlImage(value: string, folder: string) {
  if (!supabase || !value.startsWith("data:")) return value;

  const parsed = parseDataUrlImage(value);
  if (!parsed) return value;

  await ensureImageBucket();

  const hash = createHash("sha256").update(parsed.buffer).digest("hex").slice(0, 24);
  const extension = getImageExtension(parsed.mimeType);
  const objectPath = `${folder}/${hash}.${extension}`;

  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(objectPath, parsed.buffer, {
      cacheControl: "31536000",
      contentType: parsed.mimeType,
      upsert: true,
    });

  if (error) throw error;

  const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(objectPath);
  return data.publicUrl;
}

async function externalizeHeroImage(value: string) {
  const images = getHeroImagesArray(value);
  if (images.length > 1 || value.startsWith("[")) {
    const nextImages = await Promise.all(
      images.map((image, index) => externalizeDataUrlImage(image, `hero/${index}`))
    );
    return JSON.stringify(nextImages);
  }

  return externalizeDataUrlImage(value, "hero");
}

async function externalizeDBImages(state: DBState): Promise<DBState> {
  if (!supabase) return state;

  const products = await Promise.all(
    state.products.map(async (product) => {
      const safeId = encodeURIComponent(String(product.id || "product"));
      const image = typeof product.image === "string"
        ? await externalizeDataUrlImage(product.image, `products/${safeId}`)
        : product.image;
      const images = Array.isArray(product.images)
        ? await Promise.all(
            product.images.map((item: unknown, index: number) =>
              typeof item === "string"
                ? externalizeDataUrlImage(item, `products/${safeId}/${index}`)
                : item
            )
          )
        : product.images;

      return { ...product, image, images };
    })
  );

  const categories = await Promise.all(
    state.categories.map(async (category) => {
      const safeId = encodeURIComponent(String(category.id || "category"));
      const image = typeof category.image === "string"
        ? await externalizeDataUrlImage(category.image, `categories/${safeId}`)
        : category.image;
      return { ...category, image };
    })
  );

  return {
    ...state,
    products,
    categories,
    heroImage: await externalizeHeroImage(state.heroImage),
  };
}

async function createSiteBackup(label = "auto") {
  if (!supabase) return;

  try {
    const { data, error } = await supabase
      .from("site_state")
      .select("data")
      .eq("id", SITE_STATE_ID)
      .maybeSingle();

    if (error || !data?.data) {
      if (error) console.warn("Backup skipped because current state could not be read:", error);
      return;
    }

    const backupId = `backup_${new Date().toISOString().replace(/[:.]/g, "-")}_${label}_${randomBytes(3).toString("hex")}`;
    const { error: backupError } = await supabase
      .from("site_state")
      .upsert({
        id: backupId,
        data: data.data,
        updated_at: new Date().toISOString(),
      });

    if (backupError) {
      console.warn("Backup skipped because insert failed:", backupError);
    }
  } catch (err) {
    console.warn("Backup skipped:", err);
  }
}

async function loadDB(): Promise<DBState> {
  if (supabase && Date.now() >= supabaseRetryAfter) {
    try {
      const { data, error } = await withTimeout(
        supabase
          .from("site_state")
          .select("data")
          .eq("id", SITE_STATE_ID)
          .maybeSingle(),
        SUPABASE_READ_TIMEOUT_MS,
        "Supabase read timed out"
      );
      supabaseRetryAfter = 0;

      if (error) throw error;
      if (data?.data) return normalizeDB(data.data as Partial<DBState>);

      const defaults = getDefaultDB();
      await saveDB(defaults);
      return defaults;
    } catch (err) {
      supabaseRetryAfter = Date.now() + SUPABASE_RETRY_COOLDOWN_MS;
      console.error("Error reading Supabase, falling back to db.json: ", err);
    }
  }

  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
      return normalizeDB(parsed);
    }
  } catch (err) {
    console.error("Error reading db.json, returning defaults: ", err);
  }
  return normalizeDB(getDefaultDB());
}

async function saveDB(state: DBState, options: { backup?: boolean; label?: string } = {}) {
  const normalized = await externalizeDBImages(normalizeDB(state));

  if (supabase) {
    try {
      if (options.backup) {
        await createSiteBackup(options.label);
      }

      const { error } = await supabase
        .from("site_state")
        .upsert({
          id: SITE_STATE_ID,
          data: normalized,
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;
      return normalized;
    } catch (err) {
      console.error("Error saving Supabase, falling back to db.json: ", err);
    }
  }

  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(normalized, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving db.json: ", err);
  }

  return normalized;
}

function formatVND(num: number) {
  return Number(num || 0).toLocaleString("vi-VN") + "đ";
}

function parseCookies(cookieHeader = "") {
  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        if (index === -1) return [part, ""];
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      })
  );
}

function safeCompare(a: string, b: string) {
  // Hash both sides first so comparison time does not reveal the secret length.
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

function createAdminSession() {
  const secret = getAdminSessionSecret();
  if (!secret) return null;

  const expiresAt = Date.now() + ADMIN_SESSION_HOURS * 60 * 60 * 1000;
  const token = Buffer.from(`${expiresAt}.${createHmac("sha256", secret).update(String(expiresAt)).digest("base64url")}`).toString("base64url");
  return { token, expiresAt };
}

function getAdminSession(req: any) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[ADMIN_SESSION_COOKIE];
  if (!token) return null;

  const secret = getAdminSessionSecret();
  if (!secret) return null;

  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const sep = decoded.lastIndexOf(".");
    if (sep <= 0) return null;
    const payload = decoded.slice(0, sep);
    const sig = decoded.slice(sep + 1);
    const expected = createHmac("sha256", secret).update(payload).digest("base64url");
    if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const expiresAt = Number(payload);
    if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
    return { token, expiresAt };
  } catch {
    return null;
  }
}

function setAdminCookie(res: any, token: string, expiresAt: number) {
  const cookieParts = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))}`,
  ];

  if (process.env.NODE_ENV === "production") {
    cookieParts.push("Secure");
  }

  res.setHeader("Set-Cookie", cookieParts.join("; "));
}

function clearAdminCookie(res: any) {
  const cookieParts = [`${ADMIN_SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Strict", "Max-Age=0"];
  if (process.env.NODE_ENV === "production") {
    cookieParts.push("Secure");
  }
  res.setHeader("Set-Cookie", cookieParts.join("; "));
}

function requireAdmin(req: any, res: any, next: any) {
  if (!getAdminSession(req)) {
    res.status(401).json({ success: false, error: "Admin session required" });
    return;
  }

  next();
}

async function sendTelegramMessage(text: string) {
  if (process.env.TELEGRAM_NOTIFY_ENABLED !== "true") return;

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    console.warn("Telegram notification skipped: missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID");
    return false;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok === false) {
      console.error("Telegram notification failed:", result);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Telegram notification request failed:", err);
    return false;
  }
}

async function notifyTelegramNewOrder(order: any) {
  const itemsText = (order.items || [])
    .map((item: any) => `- ${item.name} x${item.quantity}: ${formatVND(item.price * item.quantity)}`)
    .join("\n");

  const text = [
    "ĐƠN HÀNG MỚI - THẢO DƯỢC HƯƠNG VŨ",
    `Khách: ${order.fullName}`,
    `SĐT: ${order.phoneNumber}`,
    `Địa chỉ: ${order.address}`,
    `Tổng tiền: ${formatVND(order.totalAmount)}`,
    `Thời gian: ${order.createdAt}`,
    order.note ? `Ghi chú: ${order.note}` : "",
    "",
    itemsText,
  ].filter(Boolean).join("\n");

  await sendTelegramMessage(text);
}

async function notifyTelegramNewConsultation(consultation: any) {
  const text = [
    "YÊU CẦU TƯ VẤN MỚI - THẢO DƯỢC HƯƠNG VŨ",
    `Khách: ${consultation.name}`,
    `SĐT: ${consultation.phone}`,
    `Thời gian: ${consultation.createdAt}`,
    consultation.message ? `Nội dung: ${consultation.message}` : "",
  ].filter(Boolean).join("\n");

  await sendTelegramMessage(text);
}

function sendAdminSaveError(res: any, error: unknown, fallback: string) {
  console.error(fallback, error);
  const message = error instanceof Error ? error.message : fallback;
  res.status(500).json({ success: false, error: message || fallback });
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isValidPhoneNumber(value: string): boolean {
  return /^\+?\d{9,11}$/.test(value);
}

function normalizePhoneNumber(value: string): string {
  return value.replace(/[\s.\-()]/g, "");
}

type PublicOrder = {
  fullName: string;
  phoneNumber: string;
  address: string;
  note: string;
  items: { productId: string; name: string; quantity: number; price: number }[];
  totalAmount: number;
  createdAt: string;
  status: "preparing";
};

type PublicOrderResult = {
  order: PublicOrder | null;
  outOfStockProduct?: string;
};

// Public order payloads are validated and rebuilt on the server so anonymous callers
// cannot inject arbitrary fields, spoof prices, order out-of-stock products, or write
// malformed records.
function buildPublicOrder(raw: unknown, products: any[]): PublicOrderResult {
  const invalid: PublicOrderResult = { order: null };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return invalid;
  const input = raw as Record<string, unknown>;

  const fullName = cleanText(input.fullName, 120);
  const phoneNumber = normalizePhoneNumber(cleanText(input.phoneNumber, 30));
  const address = cleanText(input.address, 300);
  const note = cleanText(input.note, 500);
  if (!fullName || !address || !isValidPhoneNumber(phoneNumber)) return invalid;

  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length === 0 || rawItems.length > 100) return invalid;

  const catalog = new Map<string, any>();
  for (const product of products) {
    if (product && typeof product === "object") catalog.set(String(product.id ?? ""), product);
  }

  const items: { productId: string; name: string; quantity: number; price: number }[] = [];
  for (const rawItem of rawItems) {
    if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) return invalid;
    const item = rawItem as Record<string, unknown>;
    const productId = cleanText(item.productId, 100);
    const quantity = Math.floor(Number(item.quantity));
    if (!productId || !Number.isFinite(quantity) || quantity < 1 || quantity > 99) return invalid;

    // Name, price and stock status always come from the server catalog, never from the client.
    const product = catalog.get(productId);
    const price = Number(product?.price);
    const name = cleanText(product?.name, 200);
    if (!product || !name || !Number.isFinite(price) || price < 0) return invalid;

    if (isOutOfStock(product)) {
      return { order: null, outOfStockProduct: name };
    }

    items.push({ productId, name, quantity, price: Math.round(price) });
  }

  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const createdAt = formatVietnamTimestamp();

  return {
    order: { fullName, phoneNumber, address, note, items, totalAmount, createdAt, status: "preparing" },
  };
}

function buildPublicConsultation(raw: unknown): { id: string; name: string; phone: string; message: string; createdAt: string; status: "pending" } | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;

  const name = cleanText(input.name, 120);
  const phone = normalizePhoneNumber(cleanText(input.phone, 30));
  const message = cleanText(input.message, 1000);
  if (!name || !isValidPhoneNumber(phone)) return null;

  return {
    id: `CST-${Date.now()}-${randomBytes(2).toString("hex")}`,
    name,
    phone,
    message,
    createdAt: formatVietnamTimestamp(),
    status: "pending",
  };
}

type CreateAppOptions = {
  serveClient?: boolean;
};

export async function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.disable("x-powered-by");

  // On Vercel, X-Forwarded-For is overwritten by the platform with the real client IP.
  // Self-hosted deployments behind a reverse proxy can opt in with TRUST_PROXY=<hops>.
  const trustProxyHops = process.env.VERCEL === "1" ? 1 : Number(process.env.TRUST_PROXY || 0);
  if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) {
    app.set("trust proxy", trustProxyHops);
  }

  app.use(securityHeaders);

  // API responses are dynamic and may contain private admin data; never cache them.
  // Image routes override this with their own public Cache-Control header.
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  const loginIpLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyPrefix: "login-ip",
    message: "Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau ít phút.",
  });
  const loginAccountLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyPrefix: "login-account",
    message: "Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau ít phút.",
    keyGenerator: (req) => {
      const phone = typeof req.body?.phone === "string" ? req.body.phone.trim().slice(0, 32) : "";
      return phone || null;
    },
  });
  // Orders and consultations share one write budget per IP to stop form spam.
  const publicWriteLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 10,
    keyPrefix: "public-write",
    message: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút hoặc gọi hotline để được hỗ trợ.",
  });
  const adminWriteLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 120,
    keyPrefix: "admin-write",
    message: "Quá nhiều thao tác quản trị. Vui lòng thử lại sau ít giây.",
  });
  const dataReadLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 300,
    keyPrefix: "data-read",
    message: "Quá nhiều yêu cầu. Vui lòng thử lại sau ít giây.",
  });
  const imageReadLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 600,
    keyPrefix: "image-read",
    message: "Quá nhiều yêu cầu hình ảnh. Vui lòng thử lại sau ít giây.",
  });
  const apiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 1200,
    keyPrefix: "api",
    message: "Quá nhiều yêu cầu. Vui lòng thử lại sau ít giây.",
  });

  app.use("/api", apiLimiter);

  // Public form routes only need a small JSON body. Large base64 image payloads
  // are accepted only for authenticated admin saves that actually need them.
  const smallJsonParser = express.json({ limit: "1mb" });
  const largeJsonParser = express.json({ limit: "60mb" });
  const ADMIN_LARGE_BODY_PATHS = new Set([
    "/api/products",
    "/api/categories",
    "/api/about_us",
    "/api/contact",
    "/api/hero_image",
    "/api/set_orders",
    "/api/set_consultations",
    "/api/admin/restore_backup",
  ]);
  app.use((req, res, next) => {
    const wantsLargeBody =
      req.method === "POST" &&
      ADMIN_LARGE_BODY_PATHS.has(req.path) &&
      Boolean(getAdminSession(req));
    (wantsLargeBody ? largeJsonParser : smallJsonParser)(req, res, next);
  });
  app.use(express.urlencoded({ limit: "1mb", extended: true }));

  const ADMIN_MUTATION_PATHS = new Set([
    "/api/admin/login",
    "/api/admin/logout",
    "/api/admin/restore_backup",
    "/api/admin/upload_url",
    "/api/products",
    "/api/categories",
    "/api/about_us",
    "/api/contact",
    "/api/hero_image",
    "/api/set_orders",
    "/api/set_consultations",
    "/api/reset",
    "/api/telegram/test",
  ]);

  // CSRF defense in depth + write throttling for admin mutations.
  app.use((req, res, next) => {
    if (req.method !== "POST" || !ADMIN_MUTATION_PATHS.has(req.path)) {
      next();
      return;
    }
    requireSameOrigin(req, res, (originError?: unknown) => {
      if (originError) {
        next(originError);
        return;
      }
      if (req.path === "/api/admin/login" || req.path === "/api/admin/logout") {
        next();
        return;
      }
      adminWriteLimiter(req, res, next);
    });
  });

  app.get("/healthz", (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // API Routes
  app.get("/api/data", dataReadLimiter, async (req, res) => {
    const db = await loadDB();
    res.setHeader("Vary", "Cookie");
    res.json(getAdminSession(req) ? db : getPublicDB(db));
  });

  app.get("/api/hero-image/:index", imageReadLimiter, async (req, res) => {
    const index = Number(req.params.index || 0);
    const db = await loadDB();
    const images = getHeroImagesArray(db.heroImage);
    const image = images[index];

    if (!image) {
      res.status(404).send("Hero image not found");
      return;
    }

    if (!image.startsWith("data:")) {
      if (!isSafeImageRedirect(image)) {
        res.status(400).send("Invalid image source");
        return;
      }
      res.redirect(image);
      return;
    }

    const parsed = parseDataUrlImage(image);
    if (!parsed) {
      res.status(400).send("Invalid hero image");
      return;
    }

    res.setHeader("Content-Type", parsed.mimeType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(parsed.buffer);
  });

  app.get("/api/product-image/:id/:index", imageReadLimiter, async (req, res) => {
    const index = Number(req.params.index || 0);
    const db = await loadDB();
    const product = db.products.find((item) => String(item.id) === req.params.id);
    const images = product ? getProductImagesArray(product) : [];
    const image = images[index] || product?.image;

    if (!image) {
      res.status(404).send("Product image not found");
      return;
    }

    if (!image.startsWith("data:")) {
      if (!isSafeImageRedirect(image)) {
        res.status(400).send("Invalid image source");
        return;
      }
      res.redirect(image);
      return;
    }

    const parsed = parseDataUrlImage(image);
    if (!parsed) {
      res.status(400).send("Invalid product image");
      return;
    }

    res.setHeader("Content-Type", parsed.mimeType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(parsed.buffer);
  });

  app.get("/api/category-image/:id", imageReadLimiter, async (req, res) => {
    const db = await loadDB();
    const category = db.categories.find((item) => String(item.id) === req.params.id);
    const image = category?.image;

    if (!image) {
      res.status(404).send("Category image not found");
      return;
    }

    if (!image.startsWith("data:")) {
      if (!isSafeImageRedirect(image)) {
        res.status(400).send("Invalid image source");
        return;
      }
      res.redirect(image);
      return;
    }

    const parsed = parseDataUrlImage(image);
    if (!parsed) {
      res.status(400).send("Invalid category image");
      return;
    }

    res.setHeader("Content-Type", parsed.mimeType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(parsed.buffer);
  });

  app.get("/api/static-image/:filename", imageReadLimiter, (req, res) => {
    const filename = path.basename(req.params.filename);
    const imagePath = path.join(process.cwd(), "src", "assets", "images", filename);

    if (!fs.existsSync(imagePath)) {
      res.status(404).send("Static image not found");
      return;
    }

    res.setHeader("Cache-Control", "public, max-age=86400");
    res.sendFile(imagePath);
  });

  app.post("/api/admin/login", loginIpLimiter, loginAccountLimiter, (req, res) => {
    const phone = typeof req.body?.phone === "string" ? req.body.phone.trim().slice(0, 128) : "";
    const pin = typeof req.body?.pin === "string" ? req.body.pin.trim().slice(0, 128) : "";
    const adminPhone = process.env.ADMIN_PHONE || (process.env.NODE_ENV === "production" ? "" : "0569315315");
    const adminPin = process.env.ADMIN_PIN || (process.env.NODE_ENV === "production" ? "" : "28082004");

    if (!adminPhone || !adminPin) {
      res.status(500).json({ success: false, error: "Admin credentials are not configured" });
      return;
    }

    // Evaluate both comparisons so the response does not reveal which field matched.
    const phoneOk = safeCompare(phone, adminPhone);
    const pinOk = safeCompare(pin, adminPin);
    if (phoneOk && pinOk) {
      const session = createAdminSession();
      if (!session) {
        console.error("Admin session secret is not configured.");
        res.status(500).json({ success: false, error: "Cấu hình phiên quản trị chưa đầy đủ." });
        return;
      }
      setAdminCookie(res, session.token, session.expiresAt);
      res.json({ success: true, expiresAt: session.expiresAt });
      return;
    }

    res.status(401).json({ success: false, error: "Invalid admin credentials" });
  });

  app.post("/api/admin/logout", (req, res) => {
    clearAdminCookie(res);
    res.json({ success: true });
  });

  app.get("/api/admin/session", (req, res) => {
    const session = getAdminSession(req);
    if (!session) {
      res.status(401).json({ success: false });
      return;
    }

    res.json({ success: true, expiresAt: session.expiresAt });
  });

  app.get("/api/admin/backups", requireAdmin, async (_req, res) => {
    if (!supabase) {
      res.json({ success: true, backups: [] });
      return;
    }

    const { data, error } = await supabase
      .from("site_state")
      .select("id,updated_at")
      .like("id", "backup_%")
      .order("updated_at", { ascending: false })
      .limit(50);

    if (error) {
      res.status(500).json({ success: false, error: "Không thể đọc danh sách backup." });
      return;
    }

    res.json({ success: true, backups: data || [] });
  });

  app.post("/api/admin/restore_backup", requireAdmin, async (req, res) => {
    if (!supabase) {
      res.status(400).json({ success: false, error: "Supabase chưa được cấu hình." });
      return;
    }

    const { backupId } = req.body || {};
    if (typeof backupId !== "string" || !backupId.startsWith("backup_")) {
      res.status(400).json({ success: false, error: "Backup không hợp lệ." });
      return;
    }

    const { data, error } = await supabase
      .from("site_state")
      .select("data")
      .eq("id", backupId)
      .maybeSingle();

    if (error || !data?.data) {
      res.status(404).json({ success: false, error: "Không tìm thấy backup." });
      return;
    }

    const restored = await saveDB(normalizeDB(data.data as Partial<DBState>), {
      backup: true,
      label: "before_restore",
    });
    res.json({ success: true, data: restored });
  });

  app.post("/api/admin/upload_url", requireAdmin, async (req, res) => {
    try {
      if (!supabase) {
        res.status(503).json({ success: false, error: "Supabase storage chưa được cấu hình." });
        return;
      }

      const { folder, filename, contentType } = req.body || {};
      const normalizedMimeType = typeof contentType === "string" ? contentType.trim().toLowerCase() : "";
      const mimeType = ALLOWED_IMAGE_MIME_TYPES.has(normalizedMimeType)
        ? normalizedMimeType
        : null;

      if (!mimeType) {
        res.status(400).json({ success: false, error: "Chỉ hỗ trợ tải lên file ảnh JPG, PNG, WEBP hoặc GIF." });
        return;
      }

      await ensureImageBucket();

      const cleanFolder = String(folder || "uploads").replace(/[^\w.-]/g, "").slice(0, 40) || "uploads";
      const cleanName = String(filename || "image").replace(/[^\w.-]/g, "").slice(0, 80) || "image";
      const extension = getImageExtension(mimeType);
      const objectPath = `${cleanFolder}/${Date.now()}_${randomBytes(6).toString("hex")}_${cleanName}.${extension}`;

      const { data, error } = await supabase.storage
        .from(IMAGE_BUCKET)
        .createSignedUploadUrl(objectPath, { upsert: false });

      if (error || !data?.signedUrl) {
        sendAdminSaveError(res, error || new Error("Không tạo được URL tải lên."), "Không tạo được URL tải lên ảnh.");
        return;
      }

      const publicUrl = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(objectPath).data.publicUrl;
      res.json({ success: true, url: data.signedUrl, publicUrl });
    } catch (error) {
      sendAdminSaveError(res, error, "Không tạo được URL tải lên ảnh.");
    }
  });

  app.post("/api/products", requireAdmin, async (req, res) => {
    try {
      const { products } = req.body;
      const isPlainProduct = (product: any) =>
        product &&
        typeof product === "object" &&
        !Array.isArray(product) &&
        typeof product.id === "string" &&
        product.id.trim() !== "" &&
        typeof product.name === "string" &&
        product.name.trim() !== "" &&
        isValidPrice(product.price);
      if (!Array.isArray(products) || products.length > 500 || !products.every(isPlainProduct)) {
        res.status(400).json({ error: "Dữ liệu sản phẩm không hợp lệ." });
        return;
      }
      if (products.some((product: any) => hasUnresolvedAdminImageProxy(product.image) || hasUnresolvedAdminImageProxy(product.images))) {
        res.status(400).json({ error: "Dữ liệu hình ảnh sản phẩm chưa đồng bộ. Vui lòng tải lại trang quản trị rồi thử lại." });
        return;
      }
      if (products.some((product: any) => hasInvalidDataImage(product.image) || hasInvalidDataImage(product.images))) {
        res.status(400).json({ error: "Định dạng hình ảnh sản phẩm không hợp lệ. Chỉ hỗ trợ JPG, PNG, WEBP hoặc GIF." });
        return;
      }
      const db = await loadDB();
      db.products = products;
      const saved = await saveDB(db, { backup: true, label: "products" });
      res.json({ success: true, products: saved.products });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể lưu sản phẩm.");
    }
  });

  app.post("/api/categories", requireAdmin, async (req, res) => {
    try {
      const { categories } = req.body;
      const isPlainCategory = (category: any) =>
        category &&
        typeof category === "object" &&
        !Array.isArray(category) &&
        typeof category.id === "string" &&
        category.id.trim() !== "" &&
        typeof category.name === "string" &&
        category.name.trim() !== "";
      if (!Array.isArray(categories) || categories.length > 100 || !categories.every(isPlainCategory)) {
        res.status(400).json({ error: "Dữ liệu danh mục không hợp lệ." });
        return;
      }
      if (categories.some((category: any) => hasUnresolvedAdminImageProxy(category.image))) {
        res.status(400).json({ error: "Dữ liệu hình ảnh danh mục chưa đồng bộ. Vui lòng tải lại trang quản trị rồi thử lại." });
        return;
      }
      if (categories.some((category: any) => hasInvalidDataImage(category.image))) {
        res.status(400).json({ error: "Định dạng hình ảnh danh mục không hợp lệ. Chỉ hỗ trợ JPG, PNG, WEBP hoặc GIF." });
        return;
      }
      const db = await loadDB();
      db.categories = categories;
      const saved = await saveDB(db, { backup: true, label: "categories" });
      res.json({ success: true, categories: saved.categories });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể lưu danh mục.");
    }
  });

  app.post("/api/about_us", requireAdmin, async (req, res) => {
    try {
      const { aboutUs } = req.body;
      if (!aboutUs || typeof aboutUs !== "object" || Array.isArray(aboutUs)) {
         res.status(400).json({ error: "Invalid aboutUs data" });
         return;
      }
      const db = await loadDB();
      db.aboutUs = aboutUs;
      const saved = await saveDB(db, { backup: true, label: "about" });
      res.json({ success: true, aboutUs: saved.aboutUs });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể lưu phần giới thiệu.");
    }
  });

  app.post("/api/contact", requireAdmin, async (req, res) => {
    try {
      const { contact } = req.body;
      if (!contact || typeof contact !== "object" || Array.isArray(contact)) {
         res.status(400).json({ error: "Invalid contact data" });
         return;
      }
      const db = await loadDB();
      db.contact = contact;
      const saved = await saveDB(db, { backup: true, label: "contact" });
      res.json({ success: true, contact: saved.contact });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể lưu thông tin liên hệ.");
    }
  });

  app.post("/api/hero_image", requireAdmin, async (req, res) => {
    try {
      const { heroImage } = req.body;
      if (typeof heroImage !== "string") {
         res.status(400).json({ error: "Invalid heroImage string" });
         return;
      }
      if (hasUnresolvedAdminImageProxy(heroImage)) {
        res.status(400).json({ error: "Dữ liệu ảnh bìa chưa đồng bộ. Vui lòng tải lại trang quản trị rồi thử lại." });
        return;
      }
      if (hasInvalidDataImage(heroImage)) {
        res.status(400).json({ error: "Định dạng ảnh bìa không hợp lệ. Chỉ hỗ trợ JPG, PNG, WEBP hoặc GIF." });
        return;
      }
      const db = await loadDB();
      db.heroImage = heroImage;
      const saved = await saveDB(db, { backup: true, label: "hero" });
      res.json({ success: true, heroImage: saved.heroImage });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể lưu ảnh bìa.");
    }
  });

  // Customer orders contain personal data (name, phone, address) — admin only.
  app.get("/api/orders", requireAdmin, async (req, res) => {
    const db = await loadDB();
    res.json(db.orders);
  });

  app.post("/api/orders", publicWriteLimiter, async (req, res) => {
    const db = await loadDB();
    const result = buildPublicOrder(req.body?.order, db.products);
    if (!result.order) {
      if (result.outOfStockProduct) {
        res.status(409).json({
          success: false,
          error: `Sản phẩm "${result.outOfStockProduct}" tạm hết hàng. Vui lòng xóa sản phẩm này khỏi giỏ hàng và thử lại.`,
        });
        return;
      }
      res.status(400).json({ success: false, error: "Thông tin đơn hàng hoặc sản phẩm không hợp lệ." });
      return;
    }
    const order = result.order;
    db.orders = [order, ...db.orders];
    await saveDB(db);
    void notifyTelegramNewOrder(order);
    res.json({ success: true, order });
  });

  app.post("/api/set_orders", requireAdmin, async (req, res) => {
    try {
      const { orders } = req.body;
      if (
        !Array.isArray(orders) ||
        orders.length > 10000 ||
        orders.some((order: any) => !order || typeof order !== "object" || Array.isArray(order))
      ) {
        res.status(400).json({ error: "Invalid orders array" });
        return;
      }
      const db = await loadDB();
      db.orders = orders;
      const saved = await saveDB(db, { backup: true, label: "orders" });
      res.json({ success: true, orders: saved.orders });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể lưu trạng thái đơn hàng.");
    }
  });

  app.post("/api/consultations", publicWriteLimiter, async (req, res) => {
    const consultation = buildPublicConsultation(req.body?.consultation);
    if (!consultation) {
      res.status(400).json({ success: false, error: "Thông tin đăng ký tư vấn không hợp lệ." });
      return;
    }
    const db = await loadDB();
    db.consultations = [consultation, ...(db.consultations || [])];
    await saveDB(db);
    void notifyTelegramNewConsultation(consultation);
    res.json({ success: true, consultation });
  });

  app.post("/api/telegram/test", requireAdmin, async (req, res) => {
    const ok = await sendTelegramMessage(
      "Tin nhắn test Telegram từ website Thảo Dược Hương Vũ. Kết nối thông báo đã hoạt động."
    );

    if (!ok) {
      res.status(400).json({
        success: false,
        error: "Telegram chưa gửi được. Kiểm tra TELEGRAM_NOTIFY_ENABLED, TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID.",
      });
      return;
    }

    res.json({ success: true });
  });

  app.post("/api/set_consultations", requireAdmin, async (req, res) => {
    try {
      const { consultations } = req.body;
      if (
        !Array.isArray(consultations) ||
        consultations.length > 10000 ||
        consultations.some((item: any) => !item || typeof item !== "object" || Array.isArray(item))
      ) {
        res.status(400).json({ error: "Invalid consultations array" });
        return;
      }
      const db = await loadDB();
      db.consultations = consultations;
      const saved = await saveDB(db, { backup: true, label: "consultations" });
      res.json({ success: true, consultations: saved.consultations });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể lưu thay đổi tư vấn.");
    }
  });

  app.post("/api/reset", requireAdmin, async (req, res) => {
    try {
      const freshDB = getDefaultDB();
      const saved = await saveDB(normalizeDB(freshDB), { backup: true, label: "reset" });
      res.json({ success: true, data: saved });
    } catch (error) {
      sendAdminSaveError(res, error, "Không thể khôi phục dữ liệu gốc.");
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ success: false, error: "API endpoint not found" });
  });

  if (options.serveClient !== false) {
    // Vite middle-layer integration
    if (process.env.NODE_ENV !== "production") {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), "dist");
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  // Final error boundary: return JSON for malformed/oversized request bodies
  // instead of Express' default HTML error page (which could expose stack traces).
  app.use((err: any, _req: any, res: any, next: any) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const status = Number(err?.status || err?.statusCode || 0);
    if (err?.type === "entity.too.large" || status === 413) {
      res.status(413).json({ success: false, error: "Dữ liệu gửi lên quá lớn." });
      return;
    }
    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      res.status(400).json({ success: false, error: "Dữ liệu JSON không hợp lệ." });
      return;
    }
    if (err?.type === "charset.unsupported" || err?.type === "encoding.unsupported") {
      res.status(415).json({ success: false, error: "Định dạng dữ liệu không được hỗ trợ." });
      return;
    }

    console.error("Unhandled request error:", err);
    res.status(500).json({ success: false, error: "Đã xảy ra lỗi máy chủ." });
  });

  return app;
}

export async function startServer() {
  const app = await createApp();
  const PORT = Number(process.env.PORT || 3000);

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

if (process.env.VERCEL !== "1") {
  startServer();
}
