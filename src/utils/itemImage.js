import isBrowser from "./isBrowser";

/**
 * Caminho da imagem de um item (servida pelo resource `vrp`).
 * @param {string|number} index
 * @returns {string}
 */
export default function itemImage(index) {
  if (isBrowser()) return `https://cdn.atmus.dev.br/inventory/${index}.webp`;
  return `nui://vrp/config/inventory/${index}.webp`;
}
