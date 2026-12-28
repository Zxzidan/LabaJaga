/**
 * Indonesian Rupiah & Numeric Discipline utilities.
 * Always use dot thousands separators (Rp 21.000, never 21000.0).
 */

export function formatRupiah(value: number, options?: { showSign?: boolean }): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (rounded < 0) {
    return `-Rp ${formatted}`;
  }
  if (options?.showSign && rounded > 0) {
    return `+Rp ${formatted}`;
  }
  return `Rp ${formatted}`;
}

export function formatNumberId(value: number): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-${formatted}` : formatted;
}

export function formatPercent(
  value: number,
  options?: { decimals?: number; showSign?: boolean }
): string {
  const decimals = options?.decimals ?? 1;
  const fixed = Math.abs(value).toFixed(decimals).replace('.', ',');
  if (value < 0) {
    return `-${fixed}%`;
  }
  if (options?.showSign && value > 0) {
    return `+${fixed}%`;
  }
  return `${fixed}%`;
}

export function formatRelativeTime(iso: string): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return 'Baru saja';
  const diffMin = Math.floor((Date.now() - time) / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'Kemarin';
  return `${diffDay} hari lalu`;
}

export function formatBaseQuantity(qty: number, unit: string): string {
  const clean = Number.isInteger(qty) ? qty.toString() : qty.toFixed(1).replace('.', ',');
  return `${clean} ${unit}`;
}
