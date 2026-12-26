import { Product } from "../types";

export interface ProductBadgeInfo {
  text: string;
  bg: string;
}

const normalizeVietnamese = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * A product is considered out of stock when its admin-managed badge is
 * "tạm hết hàng" (accent/case/whitespace tolerant). Out-of-stock products stay
 * visible in the catalog so customers can see them, but cannot be ordered.
 */
export function isOutOfStock(product: { badge?: unknown } | null | undefined): boolean {
  if (!product || typeof product.badge !== "string") return false;
  const normalized = normalizeVietnamese(product.badge);
  return normalized === "tam het hang" || normalized === "het hang";
}

/**
 * Shared badge presentation for storefront cards (home, /products, catalog).
 */
export function getProductBadge(product: Product): ProductBadgeInfo | null {
  if (isOutOfStock(product)) {
    return { text: "Tạm hết hàng", bg: "bg-slate-700" };
  }
  if (product.badge === "không hiện") return null;
  if (product.badge) {
    const norm = product.badge.toLowerCase().trim();
    if (norm === "hot") return { text: "HOT", bg: "bg-orange-500 animate-pulse" };
    if (norm === "sắp cháy hàng") return { text: "Sắp cháy hàng", bg: "bg-amber-600 font-medium" };
    if (norm === "mới") return { text: "MỚI", bg: "bg-[#8f2d24]" };
    return { text: product.badge, bg: "bg-[#153020]" };
  }
  if (product.isNew) return { text: "MỚI", bg: "bg-[#8f2d24]" };
  return null;
}

export const OUT_OF_STOCK_DETAIL_MESSAGE =
  "Sản phẩm này tạm hết hàng nên không thể thêm vào giỏ hoặc đặt hàng lúc này.";
