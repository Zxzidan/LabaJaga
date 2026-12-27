import * as Print from 'expo-print';
import { Platform, Share } from 'react-native';

import { type PosChannel, type PosTransaction } from '@/types/domain';
import { formatRupiah } from '@/utils/format';

const CHANNEL_LABELS: Record<PosChannel, string> = {
  offline: 'Warung',
  gofood: 'GoFood',
  grabfood: 'GrabFood',
  shopeefood: 'ShopeeFood',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTimeId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/**
 * Generates a clean 58mm/80mm thermal-style customer receipt HTML.
 * Note: Private HPP & Net Profit figures are intentionally excluded from customer receipts.
 */
export function buildReceiptHtml(
  tx: PosTransaction,
  merchantName: string,
  merchantArea: string
): string {
  const channelLabel = CHANNEL_LABELS[tx.channel] ?? tx.channel;
  const dateText = formatDateTimeId(tx.recordedAt);

  const itemsHtml = tx.items
    .map(
      (item) => `
      <tr>
        <td class="item-name">${escapeHtml(item.name)}<br/><span class="item-qty">${item.quantity} x ${escapeHtml(
          formatRupiah(item.unitPrice)
        )}</span></td>
        <td class="item-total">${escapeHtml(formatRupiah(item.unitPrice * item.quantity))}</td>
      </tr>`
    )
    .join('');

  const cashHtml =
    tx.cashReceived !== undefined
      ? `
      <div class="row"><span>Tunai</span><span>${escapeHtml(formatRupiah(tx.cashReceived))}</span></div>
      <div class="row"><span>Kembalian</span><span>${escapeHtml(formatRupiah(tx.changeAmount ?? 0))}</span></div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Struk ${escapeHtml(tx.orderNumber)}</title>
  <style>
    @page { margin: 8px; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      color: #18181B;
      background: #FFFFFF;
      margin: 0 auto;
      padding: 16px 14px;
      max-width: 300px;
      font-size: 12px;
      line-height: 1.45;
      font-variant-numeric: tabular-nums;
    }
    .center { text-align: center; }
    .store { font-size: 15px; font-weight: 700; margin: 0 0 2px 0; }
    .area { font-size: 11px; color: #52525B; margin: 0; }
    .dash { border-top: 1px dashed #71717A; margin: 10px 0; }
    .row { display: flex; justify-content: space-between; gap: 8px; margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin: 4px 0; }
    td { vertical-align: top; padding: 4px 0; }
    .item-name { width: 65%; }
    .item-qty { font-size: 11px; color: #52525B; }
    .item-total { width: 35%; text-align: right; white-space: nowrap; }
    .total-row { font-size: 14px; font-weight: 700; margin: 5px 0; }
    .footer { font-size: 11px; color: #52525B; margin-top: 12px; text-align: center; }
  </style>
</head>
<body>
  <div class="center">
    <p class="store">${escapeHtml(merchantName)}</p>
    <p class="area">${escapeHtml(merchantArea)}</p>
  </div>
  <div class="dash"></div>
  <div class="row"><span>No. Order</span><span><strong>${escapeHtml(tx.orderNumber)}</strong></span></div>
  <div class="row"><span>Waktu</span><span>${escapeHtml(dateText)}</span></div>
  <div class="row"><span>Channel</span><span>${escapeHtml(channelLabel)}</span></div>
  <div class="row"><span>Bayar</span><span>${escapeHtml(tx.paymentMethod.toUpperCase())}</span></div>
  <div class="dash"></div>
  <table>${itemsHtml}</table>
  <div class="dash"></div>
  <div class="row total-row"><span>TOTAL</span><span>${escapeHtml(formatRupiah(tx.subtotal))}</span></div>
  ${cashHtml}
  <div class="dash"></div>
  <p class="footer">Terima kasih telah berbelanja!<br/>LabaJaga Surabaya</p>
</body>
</html>`;
}

export function buildReceiptPlainText(
  tx: PosTransaction,
  merchantName: string,
  merchantArea: string
): string {
  const channelLabel = CHANNEL_LABELS[tx.channel] ?? tx.channel;
  const lines: string[] = [
    merchantName.toUpperCase(),
    merchantArea,
    '----------------------------',
    `Order   : ${tx.orderNumber}`,
    `Waktu   : ${formatDateTimeId(tx.recordedAt)}`,
    `Channel : ${channelLabel}`,
    `Bayar   : ${tx.paymentMethod.toUpperCase()}`,
    '----------------------------',
  ];

  for (const item of tx.items) {
    lines.push(`${item.quantity}x ${item.name} = ${formatRupiah(item.unitPrice * item.quantity)}`);
  }

  lines.push('----------------------------');
  lines.push(`TOTAL     : ${formatRupiah(tx.subtotal)}`);
  if (tx.cashReceived !== undefined) {
    lines.push(`Tunai     : ${formatRupiah(tx.cashReceived)}`);
    lines.push(`Kembalian : ${formatRupiah(tx.changeAmount ?? 0)}`);
  }
  lines.push('----------------------------');
  lines.push('Terima kasih telah berbelanja!');
  lines.push('Powered by LabaJaga Surabaya');
  return lines.join('\n');
}

export async function printPosReceipt(
  tx: PosTransaction,
  merchantName: string,
  merchantArea: string
): Promise<void> {
  const html = buildReceiptHtml(tx, merchantName, merchantArea);

  if (Platform.OS === 'web') {
    const win = globalThis.window?.open('', '_blank', 'width=360,height=640');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => {
        win.print();
      }, 250);
      return;
    }
  }

  await Print.printAsync({ html });
}

export async function sharePosReceiptText(
  tx: PosTransaction,
  merchantName: string,
  merchantArea: string
): Promise<void> {
  const message = buildReceiptPlainText(tx, merchantName, merchantArea);
  await Share.share({
    title: `Struk ${tx.orderNumber}`,
    message,
  });
}
