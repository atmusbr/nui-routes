/** Formatadores `Intl` reusados (construir um por chamada é caro no CEF). */
const numberFormatter = new Intl.NumberFormat("pt-BR");

export const formatNumber = (value) => numberFormatter.format(value);
