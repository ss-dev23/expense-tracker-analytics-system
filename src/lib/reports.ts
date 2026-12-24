import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  CategoryBreakdownRow,
  KpiSummary,
  MonthlySummaryRow,
  Transaction,
} from '../types.ts';
import {formatCurrency} from './analytics.ts';

// Built-in jsPDF Helvetica lacks the ₹ glyph, so use ASCII-safe "Rs. " with Indian grouping
function formatPdfInr(amount: number, showSign = false): string {
  return formatCurrency(amount, showSign, 'Rs. ');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(content: BlobPart, filename: string, mimeType: string) {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTransactionsCsv(transactions: Transaction[]) {
  const header = 'ID,Date,Type,Category,Amount (INR),Description';
  const rows = transactions.map((tx) =>
    [
      tx.id,
      tx.date,
      tx.type,
      escapeCsvCell(tx.category),
      tx.amount.toFixed(2),
      escapeCsvCell(tx.description),
    ].join(','),
  );
  triggerDownload([header, ...rows].join('\n'), 'transactions.csv', 'text/csv;charset=utf-8;');
}

export function downloadCategorySummaryCsv(categories: CategoryBreakdownRow[]) {
  const header = 'Category,Transactions,Total (INR),Average (INR),Share (%)';
  const rows = categories.map((c) =>
    [
      escapeCsvCell(c.category),
      c.count,
      c.total.toFixed(2),
      c.average.toFixed(2),
      c.sharePct.toFixed(2),
    ].join(','),
  );
  triggerDownload([header, ...rows].join('\n'), 'category_summary.csv', 'text/csv;charset=utf-8;');
}

export function downloadPdfReport(options: {
  transactions: Transaction[];
  kpis: KpiSummary;
  categories: CategoryBreakdownRow[];
  monthly: MonthlySummaryRow[];
  periodLabel: string;
}) {
  const {transactions, kpis, categories, monthly, periodLabel} = options;
  const doc = new jsPDF({unit: 'pt', format: 'letter'});
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('Expense Tracker & Analytics Report', margin, 54);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const generated = new Date().toISOString().slice(0, 16).replace('T', ' ');
  doc.text(
    `Period: ${periodLabel}   |   Generated: ${generated}   |   Entries: ${kpis.transactionCount}`,
    margin,
    72,
  );

  // KPI Grid
  const boxW = (pageWidth - margin * 2) / 4;
  const boxY = 90;
  const boxH = 54;
  const kpiItems = [
    {label: 'TOTAL INCOME', value: formatPdfInr(kpis.totalIncome), color: [15, 118, 110] as const},
    {label: 'TOTAL EXPENSE', value: formatPdfInr(kpis.totalExpense), color: [220, 38, 38] as const},
    {label: 'NET BALANCE', value: formatPdfInr(kpis.netBalance), color: [15, 23, 42] as const},
    {label: 'SAVINGS RATE', value: `${kpis.savingsRate.toFixed(1)}%`, color: [15, 23, 42] as const},
  ];
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, boxY, pageWidth - margin * 2, boxH, 'FD');

  kpiItems.forEach((item, idx) => {
    const x = margin + idx * boxW;
    if (idx > 0) doc.line(x, boxY, x, boxY + boxH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(item.label, x + 10, boxY + 19);
    doc.setFontSize(12);
    doc.setTextColor(item.color[0], item.color[1], item.color[2]);
    doc.text(item.value, x + 10, boxY + 40);
  });

  let cursorY = boxY + boxH + 26;

  // Monthly Summary
  if (monthly.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Monthly Roll-Up (INR)', margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 8,
      margin: {left: margin, right: margin},
      head: [['Month', 'Income (INR)', 'Expense (INR)', 'Net Balance (INR)', 'Savings Rate']],
      body: monthly.map((m) => [
        m.month,
        formatPdfInr(m.income),
        formatPdfInr(m.expense),
        formatPdfInr(m.net),
        `${m.savingsRate.toFixed(1)}%`,
      ]),
      headStyles: {fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5},
      bodyStyles: {fontSize: 8.5, textColor: [15, 23, 42]},
      alternateRowStyles: {fillColor: [248, 250, 252]},
      columnStyles: {
        1: {halign: 'right'},
        2: {halign: 'right'},
        3: {halign: 'right'},
        4: {halign: 'right'},
      },
    });
    cursorY = (doc as unknown as {lastAutoTable?: {finalY: number}}).lastAutoTable?.finalY ?? cursorY + 80;
    cursorY += 22;
  }

  // Category Breakdown
  if (categories.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Expense Category Breakdown (INR)', margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 8,
      margin: {left: margin, right: margin},
      head: [['Category', 'Transactions', 'Total Spent (INR)', 'Average (INR)', 'Share']],
      body: categories.map((c) => [
        c.category,
        String(c.count),
        formatPdfInr(c.total),
        formatPdfInr(c.average),
        `${c.sharePct.toFixed(1)}%`,
      ]),
      headStyles: {fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5},
      bodyStyles: {fontSize: 8.5, textColor: [15, 23, 42]},
      alternateRowStyles: {fillColor: [248, 250, 252]},
      columnStyles: {
        1: {halign: 'right'},
        2: {halign: 'right'},
        3: {halign: 'right'},
        4: {halign: 'right'},
      },
    });
    cursorY = (doc as unknown as {lastAutoTable?: {finalY: number}}).lastAutoTable?.finalY ?? cursorY + 80;
    cursorY += 22;
  }

  // Ledger
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Transaction Ledger (Recent 60 Entries)', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    margin: {left: margin, right: margin},
    head: [['Date', 'Type', 'Category', 'Description', 'Amount (INR)']],
    body: transactions.slice(0, 60).map((tx) => [
      tx.date,
      tx.type,
      tx.category,
      tx.description || '—',
      formatPdfInr(tx.type === 'Income' ? tx.amount : -tx.amount, true),
    ]),
    headStyles: {fillColor: [15, 23, 42], textColor: 255, fontSize: 8},
    bodyStyles: {fontSize: 8, textColor: [15, 23, 42]},
    alternateRowStyles: {fillColor: [248, 250, 252]},
    columnStyles: {4: {halign: 'right'}},
  });

  // Page footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);
    doc.line(margin, h - 36, pageWidth - margin, h - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Expense Tracker & Analytics System', margin, h - 22);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, h - 22, {align: 'right'});
  }

  doc.save('expense_report.pdf');
}
