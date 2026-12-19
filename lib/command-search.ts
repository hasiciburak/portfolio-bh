/**
 * Folds a string so that "Özgeçmiş", "ozgecmis" and "ÖZGEÇMİŞ" compare equal.
 * Dotless ı has no decomposition, so it is mapped by hand.
 */
export const foldForSearch = (value: string): string =>
  value
    .toLocaleLowerCase("en")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

/** True when every word of the query starts some word in the searchable text. */
export const matchesQuery = (searchText: string, query: string): boolean => {
  const words = foldForSearch(searchText).split(/[^\p{L}\p{N}]+/u);
  return foldForSearch(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .every((part) => words.some((word) => word.startsWith(part)));
};
