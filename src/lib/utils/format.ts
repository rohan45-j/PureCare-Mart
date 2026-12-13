export function formatBdt(amount: number | string, symbol = "৳"): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(num)) return `${symbol} 0`;
  return `${symbol} ${Math.round(num).toLocaleString("en-US")}`;
}

export function calcDiscountPercent(
  regularPrice: number | string,
  salePrice: number | string
): number {
  const reg = Number(regularPrice);
  const sale = Number(salePrice);
  if (!Number.isFinite(reg) || !Number.isFinite(sale) || reg <= 0 || sale >= reg) {
    return 0;
  }
  return Math.round(((reg - sale) / reg) * 100);
}
