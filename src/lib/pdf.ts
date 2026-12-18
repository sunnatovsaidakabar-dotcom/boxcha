import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatMoney, getMonthLabel } from './format';

export interface ReceiptPdfParams {
  kindergartenName: string;
  address: string;
  phone: string;
  receiptNumber: string;
  childName: string;
  groupName: string;
  year: number;
  month: number;
  amount: number;
  methodLabel: string;
  paymentDate: string;
  notes?: string;
  remainingDebt: number;
  cashierName: string;
}

export function downloadPaymentReceiptPdf(params: ReceiptPdfParams): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  doc.setFontSize(15);
  doc.text(params.kindergartenName || "Xususiy Bog'cha", 14, 18);
  doc.setFontSize(9);
  doc.text(`Manzil: ${params.address || '-'}`, 14, 24);
  doc.text(`Telefon: ${params.phone || '-'}`, 14, 29);

  doc.setDrawColor(200);
  doc.line(14, 33, 134, 33);

  doc.setFontSize(13);
  doc.text(`TO'LOV CHEKI #${params.receiptNumber}`, 14, 42);

  autoTable(doc, {
    startY: 48,
    theme: 'grid',
    styles: { fontSize: 10, cellPadding: 3 },
    head: [["Maydon", "Qiymat"]],
    body: [
      ["Bola F.I.O.", params.childName],
      ["Guruh", params.groupName || "Biriktirilmagan"],
      ["To'lov oyi", getMonthLabel(params.year, params.month)],
      ["To'lov sanasi", formatDate(params.paymentDate)],
      ["To'lov usuli", params.methodLabel],
      ["To'langan summa", formatMoney(params.amount)],
      ["Joriy qarz qoldig'i", formatMoney(params.remainingDebt)],
      ["Qabul qildi", params.cashierName],
      ...(params.notes ? [["Izoh", params.notes]] : []),
    ],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 130;
  doc.setFontSize(9);
  doc.text("To'lovingiz uchun rahmat!", 14, finalY + 12);
  doc.save(`chek-${params.receiptNumber}.pdf`);
}

export function exportTableToPdf(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.text(title, 14, 16);
  doc.setFontSize(9);
  doc.text(`Sana: ${formatDate(new Date())}`, 14, 22);

  autoTable(doc, {
    startY: 28,
    head: [headers],
    body: rows,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [14, 165, 233] },
  });

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}
