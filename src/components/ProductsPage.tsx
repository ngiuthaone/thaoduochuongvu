import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Eye,
  PackageSearch,
  Search,
  ShoppingCart,
  X,
} from "lucide-react";
import { Category, Product } from "../types";
import { getProductBadge, isOutOfStock } from "../utils/productStatus";

interface ProductsPageProps {
  products: Product[];
  categories: Category[];
  initialCategory: string;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onProductClick: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onCategoryChange: (categoryId: string) => void;
}

const formatVND = (num: number) => num.toLocaleString("vi-VN") + "đ";
type SortMode = "recommended" | "price-asc" | "price-desc";

export default function ProductsPage({
  products,
  categories,
  initialCategory,
  searchQuery,
  setSearchQuery,
  onProductClick,
  onAddToCart,
  onCategoryChange,
}: ProductsPageProps) {
  // Unknown / stale category links should gracefully fall back to "Tất cả sản phẩm" instead of an empty page.
  const normalizeCategory = (categoryId: string) =>
    categoryId === "all" || categories.some((category) => category.id === categoryId)
      ? categoryId
      : "all";

  const [activeCategory, setActiveCategory] = useState(() => normalizeCategory(initialCategory || "all"));
  const [sortMode, setSortMode] = useState<SortMode>("recommended");

  useEffect(() => {
    setActiveCategory(normalizeCategory(initialCategory || "all"));
  }, [initialCategory, categories]);

  const activeCategoryData = useMemo(() => {
    return categories.find((category) => category.id === activeCategory);
  }, [activeCategory, categories]);

  const activeCategoryName = useMemo(() => {
    if (activeCategory === "all") return "Tất cả sản phẩm";
    return activeCategoryData?.name || "Danh mục";
  }, [activeCategory, activeCategoryData]);

  const filteredProducts = useMemo(() => {
    const list = products.filter((product) => {
      if (activeCategory !== "all" && product.category !== activeCategory) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === "price-asc") return a.price - b.price;
      if (sortMode === "price-desc") return b.price - a.price;
      const aScore = (a.isBestSeller ? 100 : 0) + (a.isNew ? 20 : 0);
      const bScore = (b.isBestSeller ? 100 : 0) + (b.isNew ? 20 : 0);
      return bScore - aScore;
    });
  }, [activeCategory, products, sortMode]);

  const getCategoryCount = (categoryId: string) =>
    products.filter((product) => product.category === categoryId).length;

  const getCategoryName = (categoryId: string) =>
    categories.find((category) => category.id === categoryId)?.name || "Thảo dược";

  const handleCategoryChange = (categoryId: string) => {
    setActiveCategory(categoryId);
    onCategoryChange(categoryId);
  };

  return (
    <main className="bg-[#faf8f4] min-h-screen">
      <section className="bg-[#153020] text-white border-b border-[#d4af37]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="max-w-2xl">
              <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-2 leading-tight">
                {activeCategoryName}
              </h1>
            </div>

            <div className="relative w-full lg:w-[26rem]">
              <input
                type="text"
                placeholder="Tìm tên sản phẩm..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="w-full bg-white text-[#153020] border border-[#d9cfbd] rounded-xl py-3.5 pl-11 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]/70 placeholder-slate-400 shadow-sm"
              />
              <Search className="w-4.5 h-4.5 absolute left-4 top-4 text-[#6b7a70]" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-3 w-7 h-7 rounded-full bg-[#8f2d24] text-white flex items-center justify-center hover:bg-[#b43a2f] transition-colors cursor-pointer"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section id="category-filter" className="sticky top-[82px] sm:top-[88px] z-30 border-b border-[#e8dfcf] bg-[#faf8f4]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
            <button
              type="button"
              onClick={() => handleCategoryChange("all")}
              className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "bg-[#153020] text-white border-[#153020]"
                  : "bg-white text-[#153020] border-[#e1d7c6] hover:border-[#153020]/35"
              }`}
            >
              Tất cả <span className="ml-1 opacity-75">({products.length})</span>
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => handleCategoryChange(category.id)}
                className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeCategory === category.id
                    ? "bg-[#153020] text-white border-[#153020]"
                    : "bg-white text-[#153020] border-[#e1d7c6] hover:border-[#153020]/35"
                }`}
              >
                {category.name} <span className="ml-1 opacity-75">({getCategoryCount(category.id)})</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="py-6 sm:py-9">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#e8dfcf] rounded-xl p-10 text-center">
              <PackageSearch className="w-12 h-12 mx-auto text-[#a1b8aa]" />
              <h2 className="font-serif text-2xl font-bold text-[#153020] mt-4">Không tìm thấy sản phẩm</h2>
              <p className="text-sm text-slate-500 mt-2">Hãy thử danh mục khác hoặc xoá từ khóa tìm kiếm.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  handleCategoryChange("all");
                }}
                className="mt-5 rounded-lg bg-[#153020] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#8f2d24] transition-colors cursor-pointer"
              >
                Xem lại tất cả
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
              {filteredProducts.map((product) => {
                const badge = getProductBadge(product);
                const outOfStock = isOutOfStock(product);
                return (
                  <article
                    key={product.id}
                    data-product-id={product.id}
                    data-stock-status={outOfStock ? "out-of-stock" : "in-stock"}
                    className={`group relative flex flex-col border rounded-xl overflow-hidden transition-all duration-300 ${
                      outOfStock
                        ? "bg-[#f5f4f2] border-[#dcd8d1] shadow-sm hover:border-slate-300"
                        : "bg-white border-[#e8dfcf] shadow-sm hover:shadow-xl hover:border-[#153020]/25"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onProductClick(product)}
                      aria-label={`Xem chi tiết ${product.name}`}
                      className="relative block aspect-square w-full bg-[#f3eadc] overflow-hidden text-left cursor-pointer touch-manipulation"
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        className={`w-full h-full object-cover transition-transform duration-500 ${
                          outOfStock ? "grayscale opacity-75" : "group-hover:scale-105"
                        }`}
                        referrerPolicy="no-referrer"
                      />
                      {badge && (
                        <span className={`pointer-events-none absolute top-3 left-3 text-white text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-md shadow ${badge.bg}`}>
                          {badge.text}
                        </span>
                      )}
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/55 to-transparent pb-3 pt-8 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#153020] shadow">
                          <Eye className="w-3.5 h-3.5" />
                          Xem chi tiết
                        </span>
                      </span>
                    </button>

                    <div className="p-4 flex flex-1 flex-col">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#f1eadf] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8f2d24]">
                          {getCategoryName(product.category)}
                        </span>
                        {product.isBestSeller && (
                          <span className="rounded-full bg-[#153020] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                            Bán chạy
                          </span>
                        )}
                      </div>
                      <h2
                        onClick={() => onProductClick(product)}
                        className="font-serif text-base font-bold text-[#153020] hover:text-[#8f2d24] cursor-pointer line-clamp-1"
                      >
                        {product.name}
                      </h2>
                      <p className="mt-1.5 text-xs text-slate-500 leading-relaxed line-clamp-2 min-h-9">
                        {product.description}
                      </p>
                      <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#f1eadf]">
                        <div>
                          {product.originalPrice && (
                            <div className="text-[11px] text-slate-400 line-through">{formatVND(product.originalPrice)}</div>
                          )}
                          <div className="text-base font-bold text-[#8f2d24]">{formatVND(product.price)}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          disabled={outOfStock}
                          aria-disabled={outOfStock}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold uppercase transition-colors shrink-0 whitespace-nowrap ${
                            outOfStock
                              ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                              : "bg-[#153020] text-white hover:bg-[#8f2d24] cursor-pointer"
                          }`}
                        >
                          {outOfStock ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Tạm hết hàng
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" />
                              Mua ngay
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
