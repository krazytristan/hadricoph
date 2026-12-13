import { SalesItem, SalesTransaction, StoreSettings } from '@/app/types';
import { formatManilaDateTime, formatPHP } from './format';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
) {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // Include UTF-8 BOM so Excel preserves Peso (₱) symbols
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ExcelSheetData {
  name: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

function escapeXml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function downloadExcelWorkbook(filename: string, sheets: ExcelSheetData[]) {
  const worksheetsXml = sheets
    .map((sheet) => {
      const safeName = escapeXml(sheet.name.slice(0, 31));
      const headerCells = sheet.headers
        .map(
          (h) =>
            `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
        )
        .join('');
      const dataRows = sheet.rows
        .map((row) => {
          const cells = row
            .map((cell) => {
              const isNum = typeof cell === 'number' && Number.isFinite(cell);
              return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
            })
            .join('');
          return `<Row>${cells}</Row>`;
        })
        .join('\n');

      return `
      <Worksheet ss:Name="${safeName}">
        <Table>
          <Row>${headerCells}</Row>
          ${dataRows}
        </Table>
      </Worksheet>`;
    })
    .join('\n');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#111111" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  ${worksheetsXml}
</Workbook>`;

  const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildThermalReceiptHtml(params: {
  transaction: SalesTransaction;
  items: SalesItem[];
  settings: StoreSettings;
  widthMm: 58 | 80;
}): string {
  const { transaction, items, settings, widthMm } = params;
  const pageWidth = widthMm === 58 ? '58mm' : '80mm';
  const contentWidth = widthMm === 58 ? '52mm' : '72mm';
  const fontSize = widthMm === 58 ? '10px' : '11px';

  const itemsHtml = items
    .map(
      (item) => `
      <div style="margin-bottom:6px; border-bottom:1px dashed #ddd; padding-bottom:4px;">
        <div style="font-weight:700; text-transform:uppercase;">${escapeXml(item.productName)}</div>
        <div style="font-size:9px; color:#555;">
          ${item.sku ? `SKU: ${escapeXml(item.sku)} | ` : ''}${escapeXml(item.variantDetails)}
        </div>
        <div style="display:flex; justify-content:space-between; margin-top:2px;">
          <span>${item.quantity} x ${formatPHP(item.unitPrice, 2)}</span>
          <span style="font-weight:700;">${formatPHP(item.itemTotal, 2)}</span>
        </div>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeXml(transaction.orderNumber || transaction.id)}</title>
  <style>
    @page { size: ${pageWidth} auto; margin: 2mm; }
    * { box-sizing: border-box; font-family: 'Courier New', Courier, monospace; }
    body { margin: 0; padding: 4px; width: ${contentWidth}; font-size: ${fontSize}; color: #111; background: #fff; }
    .center { text-align: center; }
    .divider { border-top: 1px dashed #111; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; }
    .bold { font-weight: 700; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:15px; font-weight:900; letter-spacing:2px;">${escapeXml(settings.storeName.toUpperCase())}</div>
    <div style="font-size:9px; margin-top:2px;">${escapeXml(settings.address)}</div>
    <div style="font-size:9px;">${escapeXml(settings.city)}, ${escapeXml(settings.province)}</div>
    <div style="font-size:9px;">${escapeXml(settings.phone)}</div>
  </div>
  <div class="divider"></div>
  <div class="row"><span>TX #:</span><span class="bold">${escapeXml(transaction.orderNumber || transaction.id)}</span></div>
  <div class="row"><span>Date:</span><span>${escapeXml(formatManilaDateTime(transaction.transactionDateTime))}</span></div>
  <div class="row"><span>Channel:</span><span>${escapeXml(transaction.type)}</span></div>
  <div class="row"><span>Cashier:</span><span>${escapeXml(transaction.staffName || transaction.staffMemberId?.split('@')[0] || 'Staff')}</span></div>
  ${transaction.customerName || transaction.customerEmail ? `<div class="row"><span>Customer:</span><span>${escapeXml(transaction.customerName || transaction.customerEmail)}</span></div>` : ''}
  <div class="divider"></div>
  ${itemsHtml}
  <div class="row"><span>Subtotal:</span><span>${formatPHP(transaction.subtotalAmount, 2)}</span></div>
  ${(transaction.discountAmount || 0) > 0 ? `<div class="row"><span>Discount${transaction.voucherApplied ? ` (${escapeXml(transaction.voucherApplied)})` : ''}:</span><span>-${formatPHP(transaction.discountAmount, 2)}</span></div>` : ''}
  ${(transaction.shippingFee || 0) > 0 ? `<div class="row"><span>Shipping:</span><span>${formatPHP(transaction.shippingFee, 2)}</span></div>` : ''}
  ${(transaction.taxAmount || 0) > 0 ? `<div class="row"><span>Tax:</span><span>${formatPHP(transaction.taxAmount, 2)}</span></div>` : ''}
  <div class="divider"></div>
  <div class="row bold" style="font-size:13px;"><span>TOTAL:</span><span>${formatPHP(transaction.totalAmount, 2)}</span></div>
  <div class="row"><span>Payment:</span><span>${escapeXml(transaction.paymentType)}</span></div>
  ${transaction.referenceNumber ? `<div class="row"><span>Ref #:</span><span>${escapeXml(transaction.referenceNumber)}</span></div>` : ''}
  ${transaction.paymentType === 'Cash' ? `
    <div class="row"><span>Tendered:</span><span>${formatPHP(transaction.amountTendered ?? transaction.totalAmount, 2)}</span></div>
    <div class="row bold"><span>Change:</span><span>${formatPHP(transaction.changeDue ?? 0, 2)}</span></div>
  ` : ''}
  <div class="divider"></div>
  <div class="center" style="font-size:9px; white-space:pre-line; line-height:1.4;">${escapeXml(settings.receiptFooter)}</div>
  <div class="center" style="font-size:8px; margin-top:8px; color:#666;">IG: ${escapeXml(settings.instagramHandle)} • FB: ${escapeXml(settings.facebookHandle)}</div>
</body>
</html>`;
}

export function printThermalReceipt(params: {
  transaction: SalesTransaction;
  items: SalesItem[];
  settings: StoreSettings;
  widthMm: 58 | 80;
}) {
  const html = buildThermalReceiptHtml(params);
  const printWindow = window.open('', '_blank', 'width=420,height=720');
  if (!printWindow) {
    throw new Error('Popup blocked. Please allow popups to print thermal receipts.');
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 250);
}

export function downloadReceiptFile(params: {
  transaction: SalesTransaction;
  items: SalesItem[];
  settings: StoreSettings;
  widthMm: 58 | 80;
}) {
  const html = buildThermalReceiptHtml(params);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `HadriCo-Receipt-${params.transaction.orderNumber || params.transaction.id}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
