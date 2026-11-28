import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  computeDonationTotalsByCurrency,
  formatDonationAmountDisplay,
  formatFrenchNumber,
} from './donations';
import type {
  ContactRecord,
  DonationRecord,
  VolunteerRecord,
} from '../types/mission';

type DocWithAutoTable = jsPDF & {
  lastAutoTable?: {
    finalY: number;
  };
};

export interface PdfFilterContext {
  countryFilter?: string;
  domainFilter?: string;
  searchQuery?: string;
}

export function sanitizePdfText(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/\r\n/g, '\n')
    .trim();
}

export function getTodayDateParts(date = new Date()): {
  displayDate: string;
  displayTime: string;
  fileDate: string;
} {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear());
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return {
    displayDate: `${day}/${month}/${year}`,
    displayTime: `${hours}:${minutes}:${seconds}`,
    fileDate: `${day}-${month}-${year}`,
  };
}

function formatPdfTimestamp(ms: number | null): string {
  if (!ms) return 'En attente';
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
  return sanitizePdfText(formatted);
}

function buildFilterSummary(filters?: PdfFilterContext): string {
  if (!filters) return '';
  const parts: string[] = [];
  if (filters.domainFilter && filters.domainFilter !== 'Tous') {
    parts.push(`Domaine = ${filters.domainFilter}`);
  }
  if (filters.countryFilter && filters.countryFilter !== 'Tous') {
    parts.push(`Pays = ${filters.countryFilter}`);
  }
  if (filters.searchQuery && filters.searchQuery.trim()) {
    parts.push(`Recherche = "${filters.searchQuery.trim()}"`);
  }
  return parts.length > 0 ? `Filtre appliqué : ${parts.join(' | ')}` : '';
}

function createBasePdfDocument(
  title: string,
  displayDate: string,
  displayTime: string,
  filterSummary: string
): { doc: DocWithAutoTable; startY: number } {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  }) as DocWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;

  // MVI Emblem badge
  doc.setFillColor(6, 78, 59); // emerald-900
  doc.roundedRect(marginX, 11, 13, 10, 2, 2, 'F');
  doc.setFillColor(234, 88, 12); // orange-600 accent bar
  doc.rect(marginX, 19.2, 13, 1.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('MVI', marginX + 6.5, 17, { align: 'center' });

  // Organization Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(6, 78, 59);
  doc.text('Mission Volontaire Internationale (MVI)', marginX + 16.5, 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Association franco-togolaise · Solidarité & Développement durable', marginX + 16.5, 21);

  // Date & fresh timestamp on top right
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date du jour : ${displayDate}`, pageWidth - marginX, 15, { align: 'right' });

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Données à jour au ${displayDate} à ${displayTime}`,
    pageWidth - marginX,
    20,
    { align: 'right' }
  );

  // Divider line
  doc.setDrawColor(214, 211, 209);
  doc.setLineWidth(0.35);
  doc.line(marginX, 24.5, pageWidth - marginX, 24.5);

  // Document Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(28, 25, 23);
  doc.text(title, marginX, 33);

  let currentY = 38.5;
  if (filterSummary) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(120, 113, 108);
    doc.text(sanitizePdfText(filterSummary), marginX, currentY);
    currentY += 5.5;
  }

  return { doc, startY: currentY };
}

function finalizePdfFooterAndPages(
  doc: DocWithAutoTable,
  footerText: string,
  displayDate: string,
  displayTime: string
): void {
  const marginX = 12;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const finalY = doc.lastAutoTable?.finalY ?? 60;

  let summaryY = finalY + 9;
  if (summaryY > pageHeight - 16) {
    doc.addPage();
    summaryY = 20;
  }

  // Summary box at the bottom of the table
  doc.setFillColor(245, 245, 244);
  doc.setDrawColor(214, 211, 209);
  doc.roundedRect(marginX, summaryY - 5, pageWidth - marginX * 2, 9, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(28, 25, 23);
  doc.text(sanitizePdfText(footerText), marginX + 4, summaryY + 0.8);

  // Page numbering on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 113, 108);
    doc.text(
      `Mission Volontaire Internationale (MVI) · Données à jour au ${displayDate} à ${displayTime}`,
      marginX,
      pageHeight - 7
    );
    doc.text(`Page ${i} / ${pageCount}`, pageWidth - marginX, pageHeight - 7, {
      align: 'right',
    });
  }
}

export function buildDonationsPdf(
  donations: DonationRecord[],
  filters?: PdfFilterContext,
  now = new Date()
): { doc: jsPDF; filename: string } {
  const { displayDate, displayTime, fileDate } = getTodayDateParts(now);
  const filterSummary = buildFilterSummary(filters);
  const { doc, startY } = createBasePdfDocument(
    'Liste des Dons',
    displayDate,
    displayTime,
    filterSummary
  );

  const marginX = 12;
  const pageWidth = doc.internal.pageSize.getWidth();
  const totals = computeDonationTotalsByCurrency(donations);

  const totalParts = [
    `Total FCFA : ${sanitizePdfText(formatFrenchNumber(totals.FCFA))} FCFA`,
    `Total Euro : ${sanitizePdfText(formatFrenchNumber(totals.EUR))} €`,
    `Total USD : ${sanitizePdfText(formatFrenchNumber(totals.USD))} $`,
  ];
  if (totals.GBP > 0) {
    totalParts.push(`Total GBP : ${sanitizePdfText(formatFrenchNumber(totals.GBP))} £`);
  }
  if (totals.CAD > 0) {
    totalParts.push(`Total CAD : ${sanitizePdfText(formatFrenchNumber(totals.CAD))} CAD`);
  }

  // Totals strip above table
  const totalsLine = totalParts.join('    |    ');
  doc.setFillColor(245, 245, 244);
  doc.setDrawColor(214, 211, 209);
  doc.roundedRect(marginX, startY - 3.5, pageWidth - marginX * 2, 9, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(234, 88, 12);
  doc.text(totalsLine, marginX + 3.5, startY + 2.2);

  const bodyRows = donations.map((d) => [
    sanitizePdfText(d.name) || '—',
    sanitizePdfText(d.email) || '—',
    sanitizePdfText(d.whatsapp) || '—',
    sanitizePdfText(d.country) || '—',
    sanitizePdfText(formatDonationAmountDisplay(d.amount, d.currency)),
    sanitizePdfText(d.donationType),
    formatPdfTimestamp(d.createdAtMs),
    sanitizePdfText(d.message) || '—',
  ]);

  autoTable(doc, {
    startY: startY + 9,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [[
      'Nom du donateur',
      'Email',
      'Téléphone',
      'Pays',
      'Montant',
      'Type de don',
      'Date',
      'Message',
    ]],
    body: bodyRows.length > 0 ? bodyRows : [['Aucun don trouvé pour ce filtre.', '', '', '', '', '', '', '']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      overflow: 'linebreak',
      textColor: [28, 25, 23],
      lineColor: [214, 211, 209],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [6, 78, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [245, 245, 244],
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
    },
    columnStyles: {
      0: { cellWidth: 36, fontStyle: 'bold' },
      1: { cellWidth: 46 },
      2: { cellWidth: 32 },
      3: { cellWidth: 24 },
      4: { cellWidth: 28, fontStyle: 'bold', textColor: [194, 65, 12] },
      5: { cellWidth: 22 },
      6: { cellWidth: 27 },
      7: { cellWidth: 58 },
    },
  });

  const countLabel = donations.length > 1 ? 'dons' : 'don';
  finalizePdfFooterAndPages(
    doc,
    `Nombre total de dons : ${donations.length} ${countLabel}`,
    displayDate,
    displayTime
  );

  return {
    doc,
    filename: `MVI-Dons-${fileDate}.pdf`,
  };
}

export function buildVolunteersPdf(
  volunteers: VolunteerRecord[],
  filters?: PdfFilterContext,
  now = new Date()
): { doc: jsPDF; filename: string } {
  const { displayDate, displayTime, fileDate } = getTodayDateParts(now);
  const filterSummary = buildFilterSummary(filters);
  const { doc, startY } = createBasePdfDocument(
    'Liste des Volontaires',
    displayDate,
    displayTime,
    filterSummary
  );

  const marginX = 12;
  const bodyRows = volunteers.map((v) => [
    sanitizePdfText(v.fullName) || '—',
    sanitizePdfText(v.email) || '—',
    sanitizePdfText(v.whatsapp) || '—',
    sanitizePdfText(v.country) || '—',
    sanitizePdfText(v.domain) || '—',
    formatPdfTimestamp(v.createdAtMs),
    sanitizePdfText(v.status) || '—',
  ]);

  autoTable(doc, {
    startY: startY + 2,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [[
      'Nom',
      'Email',
      'Téléphone',
      'Pays',
      'Domaine',
      'Date',
      'Statut',
    ]],
    body: bodyRows.length > 0 ? bodyRows : [['Aucune candidature trouvée pour ce filtre.', '', '', '', '', '', '']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      overflow: 'linebreak',
      textColor: [28, 25, 23],
      lineColor: [214, 211, 209],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [6, 78, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [245, 245, 244],
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
    },
    columnStyles: {
      0: { cellWidth: 44, fontStyle: 'bold' },
      1: { cellWidth: 58 },
      2: { cellWidth: 38 },
      3: { cellWidth: 30 },
      4: { cellWidth: 36 },
      5: { cellWidth: 35 },
      6: { cellWidth: 32, fontStyle: 'bold' },
    },
  });

  const countLabel = volunteers.length > 1 ? 'volontaires' : 'volontaire';
  finalizePdfFooterAndPages(
    doc,
    `Nombre total de volontaires : ${volunteers.length} ${countLabel}`,
    displayDate,
    displayTime
  );

  return {
    doc,
    filename: `MVI-Volontaires-${fileDate}.pdf`,
  };
}

export function buildContactsPdf(
  contacts: ContactRecord[],
  filters?: PdfFilterContext,
  now = new Date()
): { doc: jsPDF; filename: string } {
  const { displayDate, displayTime, fileDate } = getTodayDateParts(now);
  const filterSummary = buildFilterSummary(filters);
  const { doc, startY } = createBasePdfDocument(
    'Liste des Contacts',
    displayDate,
    displayTime,
    filterSummary
  );

  const marginX = 12;
  const bodyRows = contacts.map((c) => [
    sanitizePdfText(c.name) || '—',
    sanitizePdfText(c.email) || '—',
    sanitizePdfText(c.whatsapp) || '—',
    sanitizePdfText(c.country) || '—',
    sanitizePdfText(c.subject || 'Demande générale'),
    formatPdfTimestamp(c.createdAtMs),
    sanitizePdfText(c.message) || '—',
  ]);

  autoTable(doc, {
    startY: startY + 2,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [[
      'Nom',
      'Email',
      'Téléphone',
      'Pays',
      'Sujet',
      'Date',
      'Message',
    ]],
    body: bodyRows.length > 0 ? bodyRows : [['Aucun contact trouvé pour ce filtre.', '', '', '', '', '', '']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      overflow: 'linebreak',
      textColor: [28, 25, 23],
      lineColor: [214, 211, 209],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [6, 78, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [245, 245, 244],
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
    },
    columnStyles: {
      0: { cellWidth: 36, fontStyle: 'bold' },
      1: { cellWidth: 50 },
      2: { cellWidth: 34 },
      3: { cellWidth: 26 },
      4: { cellWidth: 38 },
      5: { cellWidth: 28 },
      6: { cellWidth: 61 },
    },
  });

  const countLabel = contacts.length > 1 ? 'contacts' : 'contact';
  finalizePdfFooterAndPages(
    doc,
    `Nombre total de contacts : ${contacts.length} ${countLabel}`,
    displayDate,
    displayTime
  );

  return {
    doc,
    filename: `MVI-Contacts-${fileDate}.pdf`,
  };
}
