import { Product } from "../types";

// Strip Vietnamese accent tones so search works with or without diacritics.
export const removeVietnameseTones = (str: string): string => {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
};

export const getSearchScore = (product: Product, term: string): number => {
  const trimmedTerm = term.trim();
  if (!trimmedTerm) return 0;

  const cleanSearch = removeVietnameseTones(trimmedTerm).trim();
  const cleanName = removeVietnameseTones(product.name).trim();
  const cleanDesc = removeVietnameseTones(product.description || "").trim();

  let score = 0;

  const termLower = trimmedTerm.toLowerCase();
  const nameLower = product.name.toLowerCase().trim();
  const descLower = (product.description || "").toLowerCase().trim();

  // 1. Starts with exact search term in Name (Highest priority)
  if (nameLower.startsWith(termLower)) {
    score += 10000;
  } else if (cleanName.startsWith(cleanSearch)) {
    // Starts with accent-insensitive search term in Name
    score += 5000;
  }

  // 2. Word boundary match: any word inside Name starts with the term
  if (nameLower.includes(" " + termLower)) {
    score += 3000;
  } else if (cleanName.includes(" " + cleanSearch)) {
    score += 1500;
  }

  // 3. Substring match inside Name (matches starting from 2nd or 3rd character)
  if (nameLower.includes(termLower)) {
    score += 1000;
  } else if (cleanName.includes(cleanSearch)) {
    score += 500;
  }

  // 4. Match inside Description (much lower priority)
  if (descLower.includes(termLower)) {
    score += 10;
  } else if (cleanDesc.includes(cleanSearch)) {
    score += 5;
  }

  return score;
};

// Accent-insensitive search check used by compact catalog search boxes.
export const matchesProductSearch = (product: Product, term: string): boolean => {
  const cleanSearch = removeVietnameseTones(term).trim();
  if (!cleanSearch) return true;
  return (
    removeVietnameseTones(product.name).includes(cleanSearch) ||
    removeVietnameseTones(product.description || "").includes(cleanSearch)
  );
};
