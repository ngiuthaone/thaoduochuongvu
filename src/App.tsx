/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, Dispatch, SetStateAction } from "react";
import Header from "./components/Header";
import Hero from "./components/Hero";
import Categories from "./components/Categories";
import Products from "./components/Products";
import ProductsPage from "./components/ProductsPage";
import ProductDetailModal from "./components/ProductDetailModal";
import CartDrawer from "./components/CartDrawer";
import CheckoutModal from "./components/CheckoutModal";
import AboutUs from "./components/AboutUs";
import Contact from "./components/Contact";
import Footer from "./components/Footer";
import AdminPanel from "./components/AdminPanel";
import { Product, CartItem, OrderDetails, Category, AboutUsData, ContactData, ConsultationRequest } from "./types";
import { products as initialProducts, categories as initialCategories } from "./data";
import { getSearchScore } from "./utils/search";
import { isOutOfStock } from "./utils/productStatus";
import { Eye, ShieldCheck, Heart, User, Clock, ArrowRight, X, ShoppingCart } from "lucide-react";

interface SiteDataState {
  products?: Product[];
  categories?: Category[];
  aboutUs?: AboutUsData;
  heroImage?: string;
  orders?: OrderDetails[];
  contact?: ContactData;
  consultations?: ConsultationRequest[];
}

const safeSetItem = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn(`Local storage quota exceeded for key "${key}". Storage will persist on the server:`, error);
  }
};

const safeGetItem = (key: string): string | null => {
  try {
    return sessionStorage.getItem(key) || localStorage.getItem(key);
  } catch (error) {
    console.warn(`Unable to read cached value for key "${key}":`, error);
    return null;
  }
};

const DEFAULT_HERO_IMAGE = "/api/static-image/hero_nui_rung_huong_vu.jpg";

function normalizeHeroImageValue(value: string): string {
  if (!value) return value;
  const normalizeOne = (item: unknown) => {
    if (typeof item !== "string") return item;
    const legacyPrefix = "/src/assets/images/";
    return item.startsWith(legacyPrefix)
      ? `/api/static-image/${encodeURIComponent(item.slice(legacyPrefix.length).split("?")[0])}`
      : item;
  };
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return JSON.stringify(parsed.map(normalizeOne));
    } catch {
      return value;
    }
  }
  return normalizeOne(value) as string;
}

const safeCacheHeroImage = (value: string) => {
  try {
    sessionStorage.setItem("huongvu_hero_image", value);
  } catch (error) {
    console.warn("Unable to cache hero image:", error);
  }
};

const MAX_CART_QUANTITY = 99;

// Read the cart defensively: a corrupted/legacy localStorage value must never crash the site.
const loadStoredCart = (): CartItem[] => {
  try {
    const raw = localStorage.getItem("huongvu_cart");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const merged: CartItem[] = [];
    for (const entry of parsed) {
      const product = entry?.product;
      const quantity = Math.floor(Number(entry?.quantity));
      if (
        !product ||
        typeof product !== "object" ||
        typeof product.id !== "string" ||
        !product.id ||
        typeof product.name !== "string" ||
        typeof product.image !== "string" ||
        typeof product.price !== "number" ||
        !Number.isFinite(product.price) ||
        !Number.isFinite(quantity) ||
        quantity < 1
      ) {
        continue;
      }

      const safeQuantity = Math.min(quantity, MAX_CART_QUANTITY);
      const existing = merged.find((item) => item.product.id === product.id);
      if (existing) {
        existing.quantity = Math.min(existing.quantity + safeQuantity, MAX_CART_QUANTITY);
      } else {
        merged.push({ product: product as Product, quantity: safeQuantity });
      }
    }
    return merged;
  } catch (error) {
    console.warn("Ignoring invalid saved cart:", error);
    return [];
  }
};

export default function App() {
  const [cart, setCart] = useState<CartItem[]>(() => loadStoredCart());
  
  // Custom Dynamic State for customizable products, categories, about us, orders, hero background, and administration trigger
  const [productsList, setProductsList] = useState<Product[]>(initialProducts);

  const [categoriesList, setCategoriesList] = useState<Category[]>(initialCategories);

  const defaultAboutUs: AboutUsData = {
    subtitle: "Hành Trình Gìn Giữ Di Sản",
    title: "VỀ CHÚNG TÔI - THẢO DƯỢC HƯƠNG VŨ",
    description: "Sứ mệnh mang từng giọt tinh túy, thảo mộc quý của núi cao hoang dã Tây Bắc tiếp cận hàng triệu gia đình Việt mong muốn tăng tuổi thọ và bồi bổ sức khỏe tự nhiên.",
    quote: "“Chất lượng từ chữ TÂM, uy tín gầy dựng qua năm tháng”",
    paragraph1: "Thảo Dược Hướng Vũ bắt đầu từ niềm yêu quý những sản vật tự nhiên của vùng núi Bắc Hà, Lào Cai và kinh nghiệm tìm hiểu, lựa chọn các loại thảo dược được người dân địa phương sử dụng qua nhiều thế hệ.",
    paragraph2: "Chúng tôi tập trung vào những sản phẩm thảo dược có nguồn gốc rõ ràng, được lựa chọn kỹ từ khâu nguyên liệu, làm sạch đến sơ chế và bảo quản. Với nhiều sản phẩm, Hướng Vũ vẫn ưu tiên phương pháp chế biến thủ công nhằm giữ được đặc tính tự nhiên, màu sắc và hương thơm vốn có của nguyên liệu.",
    paragraph3: "Không chạy theo những lời quảng cáo phóng đại, Hướng Vũ mong muốn khách hàng nhớ đến mình bằng sự chân thành, chất lượng ổn định và cách làm ăn lâu dài. Mỗi sản phẩm gửi đi đều là sự trân trọng dành cho thảo dược quê hương Bắc Hà và cho sự tin tưởng của từng khách hàng.",
    statNumber: "15+ Năm",
    statLabel: "Châm cứu & thảo dược thuần tự nhiên rừng sâu"
  };

  const defaultContact: ContactData = {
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

  const [aboutUsData, setAboutUsData] = useState<AboutUsData>(defaultAboutUs);

  const [contactData, setContactData] = useState<ContactData>(defaultContact);

  const [orders, setOrders] = useState<OrderDetails[]>([]);

  const [consultations, setConsultations] = useState<ConsultationRequest[]>([]);

  const [heroImage, setHeroImage] = useState<string>(() => {
    const cached = safeGetItem("huongvu_hero_image");
    return cached ? normalizeHeroImageValue(cached) : DEFAULT_HERO_IMAGE;
  });

  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const updateIfChanged = <T,>(setter: Dispatch<SetStateAction<T>>, nextValue: T) => {
    setter((current) => (JSON.stringify(current) === JSON.stringify(nextValue) ? current : nextValue));
  };

  const applyServerData = useCallback((data: SiteDataState) => {
    if (data.products) updateIfChanged(setProductsList, data.products);
    if (data.categories) updateIfChanged(setCategoriesList, data.categories);
    if (data.aboutUs) updateIfChanged(setAboutUsData, data.aboutUs);
    if (data.heroImage) {
      const normalizedHeroImage = normalizeHeroImageValue(data.heroImage);
      safeCacheHeroImage(normalizedHeroImage);
      updateIfChanged(setHeroImage, normalizedHeroImage);
    }
    if (data.orders) updateIfChanged(setOrders, data.orders);
    if (data.contact) updateIfChanged(setContactData, { ...defaultContact, ...data.contact });
    if (data.consultations) updateIfChanged(setConsultations, data.consultations);
  }, []);

  const syncServerData = useCallback(async () => {
    try {
      const res = await fetch("/api/data", { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP error " + res.status);
      const data = (await res.json()) as SiteDataState;
      applyServerData(data);
      return true;
    } catch (err) {
      console.error("Error fetching shared site data:", err);
      return false;
    }
  }, [applyServerData]);

  const parseAdminResponse = (res: Response) => {
    if (res.status === 401) {
      throw new Error("Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.");
    }
    if (!res.ok) {
      return res.json().catch(() => null).then((body) => {
        throw new Error(body?.error || "Không thể lưu thay đổi lên server.");
      });
    }
    return res.json();
  };

  // Shared website content is owned by the server so every visitor sees the same admin-managed data.
  useEffect(() => {
    syncServerData();
    const timer = window.setInterval(syncServerData, 5000);
    return () => window.clearInterval(timer);
  }, [syncServerData]);

  const handleSetConsultations = (newConsults: ConsultationRequest[]) => {
    return fetch("/api/set_consultations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ consultations: newConsults }),
    })
      .then(parseAdminResponse)
      .then((data) => {
        if (data.consultations) setConsultations(data.consultations);
      })
      .catch((err) => {
        alert(err.message || "Không thể lưu thay đổi tư vấn.");
        syncServerData();
        throw err;
      });
  };

  const handleAddConsultation = async (newConsult: { name: string; phone: string; message: string }) => {
    const freshConsult: ConsultationRequest = {
      id: "CST-" + Date.now(),
      name: newConsult.name,
      phone: newConsult.phone,
      message: newConsult.message,
      createdAt: new Date().toLocaleString("vi-VN"),
      status: "pending"
    };
    const res = await fetch("/api/consultations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consultation: freshConsult }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error || "Không thể gửi yêu cầu tư vấn. Vui lòng thử lại.");
    }
    const savedConsult: ConsultationRequest = data?.consultation
      ? { ...freshConsult, ...data.consultation }
      : freshConsult;
    setConsultations((current) => [savedConsult, ...current]);
    return savedConsult;
  };

  const handleSetContactData = (newContact: ContactData) => {
    return fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ contact: newContact }),
    })
      .then(parseAdminResponse)
      .then((data) => {
        if (data.contact) setContactData({ ...defaultContact, ...data.contact });
      })
      .catch((err) => {
        alert(err.message || "Không thể lưu thông tin liên hệ.");
        syncServerData();
        throw err;
      });
  };

  const handleSetProducts = (newProds: Product[]) => {
    return fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ products: newProds }),
    })
      .then(parseAdminResponse)
      .then((data) => {
        if (data.products) setProductsList(data.products);
      })
      .catch((err) => {
        alert(err.message || "Không thể lưu sản phẩm.");
        syncServerData();
        throw err;
      });
  };

  const handleSetCategories = (newCats: Category[]) => {
    return fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ categories: newCats }),
    })
      .then(parseAdminResponse)
      .then((data) => {
        if (data.categories) setCategoriesList(data.categories);
      })
      .catch((err) => {
        alert(err.message || "Không thể lưu danh mục.");
        syncServerData();
        throw err;
      });
  };

  const handleSetAboutUsData = (newAbout: AboutUsData) => {
    return fetch("/api/about_us", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ aboutUs: newAbout }),
    })
      .then(parseAdminResponse)
      .then((data) => {
        if (data.aboutUs) setAboutUsData(data.aboutUs);
      })
      .catch((err) => {
        alert(err.message || "Không thể lưu phần giới thiệu.");
        syncServerData();
        throw err;
      });
  };

  const handleSetOrders = (newOrders: OrderDetails[]) => {
    return fetch("/api/set_orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ orders: newOrders }),
    })
      .then(parseAdminResponse)
      .then((data) => {
        if (data.orders) setOrders(data.orders);
      })
      .catch((err) => {
        alert(err.message || "Không thể lưu trạng thái đơn hàng.");
        syncServerData();
        throw err;
      });
  };

  const handleAddOrder = async (newOrder: OrderDetails) => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: newOrder }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error || "Không thể gửi đơn hàng. Vui lòng thử lại.");
    }
    // Trust the server-confirmed order (catalog price, ID, timestamp) in local state.
    const savedOrder: OrderDetails = data?.order ? { ...newOrder, ...data.order } : newOrder;
    setOrders((current) => [savedOrder, ...current]);
    return savedOrder;
  };

  const handleSetHeroImage = (newImage: string) => {
    return fetch("/api/hero_image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ heroImage: newImage }),
    })
      .then(parseAdminResponse)
      .then((data) => {
        if (data.heroImage) setHeroImage(data.heroImage);
      })
      .catch((err) => {
        alert(err.message || "Không thể lưu ảnh bìa.");
        syncServerData();
        throw err;
      });
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [activeDetailProduct, setActiveDetailProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [addedNotify, setAddedNotify] = useState<{ message: string; productId: string } | null>(null);
  const addedNotifyTimer = useRef<number | null>(null);
  const [currentRoute, setCurrentRoute] = useState(() => {
    if (typeof window === "undefined") return "/";
    return `${window.location.pathname}${window.location.search}`;
  });

  useEffect(() => {
    const handleRouteChange = () => {
      setCurrentRoute(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener("popstate", handleRouteChange);
    return () => window.removeEventListener("popstate", handleRouteChange);
  }, []);

  const navigateTo = (path: string, shouldScrollTop = true) => {
    window.history.pushState({}, "", path);
    setCurrentRoute(`${window.location.pathname}${window.location.search}`);
    if (shouldScrollTop) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Sync cart with localstorage
  useEffect(() => {
    safeSetItem("huongvu_cart", JSON.stringify(cart));
  }, [cart]);

  // Keep multiple tabs of this browser in sync. The cart is per-browser
  // (localStorage) and is never stored or shared on the server between visitors.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== "huongvu_cart" && event.key !== null) return;
      setCart(loadStoredCart());
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Keep cart items in sync with the latest catalog data (price/name/image updates from admin)
  useEffect(() => {
    if (!productsList.length) return;
    setCart((prevCart) => {
      let changed = false;
      const nextCart = prevCart.map((item) => {
        const freshProduct = productsList.find((product) => product.id === item.product.id);
        if (!freshProduct) return item;
        if (JSON.stringify(freshProduct) === JSON.stringify(item.product)) return item;
        changed = true;
        return { ...item, product: freshProduct };
      });
      return changed ? nextCart : prevCart;
    });
  }, [productsList]);

  // Handle auto scroll down to product sections when actively searching/filtering
  useEffect(() => {
    if (searchQuery.trim() !== "") {
      const timer = setTimeout(() => {
        const element = document.getElementById("products-section");
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [searchQuery]);

  // Handle adding items to cart
  const handleAddToCart = (product: Product, quantity: number = 1) => {
    // Always check the freshest catalog copy so a product that just went out of
    // stock cannot be added from a stale card or detail modal.
    const freshProduct = productsList.find((item) => item.id === product.id) || product;
    if (isOutOfStock(freshProduct)) return;

    const safeQuantity = Math.max(1, Math.min(Math.floor(Number(quantity) || 1), MAX_CART_QUANTITY));
    setCart((prevCart) => {
      const idx = prevCart.findIndex((item) => item.product.id === freshProduct.id);
      if (idx > -1) {
        const copy = [...prevCart];
        copy[idx] = {
          ...copy[idx],
          product: freshProduct,
          quantity: Math.min(copy[idx].quantity + safeQuantity, MAX_CART_QUANTITY),
        };
        return copy;
      } else {
        return [...prevCart, { product: freshProduct, quantity: safeQuantity }];
      }
    });

    // Automatically open the Cart Drawer so the user can see their added items immediately!
    setIsCartOpen(true);

    // Show the confirmation inline at the top of the Cart Drawer (never floating over products)
    setAddedNotify({
      message: `Đã thêm ${safeQuantity} × ${freshProduct.name} vào giỏ hàng thành công!`,
      productId: freshProduct.id,
    });
    if (addedNotifyTimer.current) window.clearTimeout(addedNotifyTimer.current);
    addedNotifyTimer.current = window.setTimeout(() => {
      setAddedNotify(null);
      addedNotifyTimer.current = null;
    }, 3000);
  };

  useEffect(() => () => {
    if (addedNotifyTimer.current) window.clearTimeout(addedNotifyTimer.current);
  }, []);

  const handleCloseCart = () => {
    setIsCartOpen(false);
    if (addedNotifyTimer.current) {
      window.clearTimeout(addedNotifyTimer.current);
      addedNotifyTimer.current = null;
    }
    setAddedNotify(null);
  };

  // Modify quantities inside cart
  const handleUpdateQuantity = (productId: string, quantity: number) => {
    const safeQuantity = Math.min(Math.max(Math.floor(Number(quantity) || 0), 0), MAX_CART_QUANTITY);
    setCart((prevCart) =>
      prevCart
        .map((item) => {
          if (item.product.id !== productId) return item;
          // Out-of-stock lines can be reduced/removed, never increased.
          if (isOutOfStock(item.product) && safeQuantity > item.quantity) return item;
          return { ...item, quantity: safeQuantity };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  // Remove an item entirely from cart
  const handleRemoveItem = (productId: string) => {
    setCart((prevCart) => prevCart.filter((item) => item.product.id !== productId));
  };

  // Clear cart on successful purchase invoice submission
  const handleClearCart = () => {
    setCart([]);
  };

  // Custom navigation anchor helper
  const handleNavigateSection = (sectionId: string) => {
    if (sectionId === "hero") {
      if (window.location.pathname !== "/") {
        navigateTo("/");
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setSelectedCategoryFilter("all");
      setSearchQuery("");
      return;
    }

    if (sectionId === "categories") {
      setSelectedCategoryFilter("all");
      navigateTo("/products");
      return;
    }

    if (sectionId.startsWith("cat-")) {
      setSelectedCategoryFilter(sectionId);
      navigateTo(`/products?category=${encodeURIComponent(sectionId.replace("cat-", ""))}`);
      return;
    }

    if (sectionId === "products") {
      setSelectedCategoryFilter("all");
      navigateTo("/products");
      return;
    }

    if (sectionId === "about" || sectionId === "contact") {
      if (window.location.pathname !== "/") {
        window.history.pushState({}, "", `/#${sectionId}`);
        setCurrentRoute("/");
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
        }, 50);
        return;
      }
    }

    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Proceed checkout helper
  const handleProceedCheckout = () => {
    // Defense in depth: the drawer disables checkout while out-of-stock items exist.
    if (cart.some((item) => isOutOfStock(item.product))) return;
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  // Filter products by searching (with relevance scoring and sorting)
  const searchedProducts = searchQuery.trim() !== ""
    ? productsList
        .map((p) => ({ product: p, score: getSearchScore(p, searchQuery.trim()) }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((item) => item.product)
    : productsList;
  const landingCategories = categoriesList.filter((category) => category.showOnLanding !== false).slice(0, 4);

  const routeUrl = typeof window !== "undefined"
    ? new URL(currentRoute, window.location.origin)
    : new URL("http://localhost/");
  // Treat "/products/" the same as "/products" (and "/" stays "/")
  const pathname = routeUrl.pathname.replace(/\/+$/, "") || "/";
  const isAdminRoute = pathname.startsWith("/admin");
  const isProductsRoute = pathname === "/products" || pathname === "/categories";
  const categoryFromUrl = routeUrl.searchParams.get("category") || "all";
  const renderAdminPanel = (
    isOpen: boolean,
    onClose: () => void,
    variant: "drawer" | "page" = "drawer"
  ) => (
    <AdminPanel
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      syncData={syncServerData}
      products={productsList}
      setProducts={handleSetProducts}
      categories={categoriesList}
      setCategories={handleSetCategories}
      aboutUsData={aboutUsData}
      setAboutUsData={handleSetAboutUsData}
      orders={orders}
      setOrders={handleSetOrders}
      heroImage={heroImage}
      setHeroImage={handleSetHeroImage}
      contactData={contactData}
      setContactData={handleSetContactData}
      consultations={consultations}
      setConsultations={handleSetConsultations}
    />
  );

  if (isAdminRoute) {
    return (
      <div className="bg-[#153020] min-h-screen font-sans antialiased">
        {renderAdminPanel(true, () => {
          window.history.pushState({}, "", "/");
          window.location.reload();
        }, "page")}
      </div>
    );
  }

  const pageContent = isProductsRoute ? (
    <ProductsPage
      products={searchedProducts}
      categories={categoriesList}
      initialCategory={categoryFromUrl}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      onProductClick={setActiveDetailProduct}
      onAddToCart={handleAddToCart}
      onCategoryChange={(categoryId) => {
        setSelectedCategoryFilter(categoryId === "all" ? "all" : `cat-${categoryId}`);
        navigateTo(categoryId === "all" ? "/products" : `/products?category=${encodeURIComponent(categoryId)}`, false);
      }}
    />
  ) : (
    <>
      {/* Hero Section Banner */}
      <Hero
        onExploreClick={() => handleNavigateSection("products")}
        heroImage={heroImage}
        contactData={contactData}
      />

      {/* Categories Grid list */}
      {contactData.showCategoriesSection !== false && (
        <Categories
          onCategorySelect={handleNavigateSection}
          categories={landingCategories}
          title={contactData.sectionCategoriesTitle}
        />
      )}

      {/* Main products catalog card lists */}
      {contactData.showProductsSection !== false && (
        <Products
          onProductClick={setActiveDetailProduct}
          onAddToCart={handleAddToCart}
          selectedCategoryFilter={selectedCategoryFilter}
          setSelectedCategoryFilter={setSelectedCategoryFilter}
          products={searchedProducts}
          categories={categoriesList}
          title={contactData.sectionProductsTitle}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onViewAllProducts={() => handleNavigateSection("products")}
        />
      )}

      {/* About Us section */}
      {contactData.showAboutSection !== false && (
        <AboutUs heroImage={heroImage} data={aboutUsData} />
      )}

      {/* Contact & Map locations section */}
      {contactData.showContactSection !== false && (
        <Contact contactData={contactData} onAddConsultation={handleAddConsultation} />
      )}
    </>
  );

  return (
    <div className="bg-[#faf8f4] text-[#153020] min-h-screen font-sans antialiased selection:bg-[#8f2d24] selection:text-white overflow-x-hidden w-full relative">
      
      {/* Primary Landing Page Header Header */}
      <Header
        cart={cart}
        setIsCartOpen={setIsCartOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onNavigate={handleNavigateSection}
        categories={categoriesList}
        contactData={contactData}
        activeNav={isProductsRoute ? "products" : undefined}
      />

      {pageContent}

      {/* Bottom Footer Section */}
      <Footer 
        onNavigate={handleNavigateSection} 
        contactData={contactData} 
        onAddConsultation={handleAddConsultation} 
      />

      {/* Detailed dialog modals */}
      <ProductDetailModal
        product={activeDetailProduct}
        supportPhone={contactData.phone}
        onClose={() => setActiveDetailProduct(null)}
        onAddToCart={(p, q) => handleAddToCart(p, q)}
      />

      {/* Cart Drawer panel slide right */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={handleCloseCart}
        addedNotice={addedNotify}
        onDismissAddedNotice={() => setAddedNotify(null)}
        cart={cart}
        supportPhone={contactData.phone}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onCheckout={handleProceedCheckout}
      />

      {/* Secure Order forms popup */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        cart={cart}
        supportPhone={contactData.phone}
        onOrderSuccess={(id, orderDetails) => handleAddOrder(orderDetails)}
        clearCart={handleClearCart}
      />

      {isAdminOpen && renderAdminPanel(true, () => setIsAdminOpen(false))}

    </div>
  );
}
