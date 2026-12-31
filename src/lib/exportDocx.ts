import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { formatCurrency } from "@/lib/formatCurrency";
import type { Item } from "@/store/useInvoiceStore";

export interface ExportDocxData {
  activeLayout: "A" | "B" | "C";
  layoutOrder: string[];
  layoutC_active: string[];
  layoutB_zones: {
    topLeft: string[];
    topRight: string[];
    main: string[];
    bottomLeft: string[];
    bottomRight: string[];
  };
  currency: string;
  headerDesc: string;
  headerQty: string;
  headerPrice: string;
  headerTotal: string;
  companyName: string;
  companyAddress: string;
  clientName: string;
  clientAddress: string;
  invoiceNumber: string;
  invoiceDate: string;
  notes: string;
  showBankDetails: boolean;
  bankAccountNumber: string;
  bankAccountName: string;
  bankName: string;
  bankBranchName: string;
  bankBranchAddress: string;
  bankRoutingNo: string;
  logoUrl: string | null;
  items: Item[];
}

const NONE_BORDER = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_BORDERS = {
  top: NONE_BORDER,
  bottom: NONE_BORDER,
  left: NONE_BORDER,
  right: NONE_BORDER,
};

const FONT = "Segoe UI";

async function loadLogoForDocx(
  dataUrl: string
): Promise<{ data: Uint8Array; type: "png" | "jpg" | "gif" | "bmp"; width: number; height: number } | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to load logo image"));
      el.src = dataUrl;
    });

    const maxWidth = 120;
    const maxHeight = 56;
    const ratio = Math.min(maxWidth / (img.naturalWidth || 1), maxHeight / (img.naturalHeight || 1), 1);
    const width = Math.max(1, Math.round((img.naturalWidth || maxWidth) * ratio));
    const height = Math.max(1, Math.round((img.naturalHeight || maxHeight) * ratio));

    const match = /^data:image\/(png|jpeg|jpg|gif|bmp);base64,(.+)$/i.exec(dataUrl);
    if (match) {
      const rawType = match[1].toLowerCase();
      const type: "png" | "jpg" | "gif" | "bmp" = rawType === "jpeg" ? "jpg" : (rawType as "png" | "jpg" | "gif" | "bmp");
      const binary = atob(match[2]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return { data: bytes, type, width, height };
    }

    // Fallback: rasterize webp/svg/other image formats to PNG via canvas
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || width;
    canvas.height = img.naturalHeight || height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return null;
    const buffer = await blob.arrayBuffer();
    return { data: new Uint8Array(buffer), type: "png", width, height };
  } catch {
    return null;
  }
}

function multilineRuns(text: string, options: { size: number; color: string; bold?: boolean }): TextRun[] {
  const lines = (text || "").split(/\r?\n/);
  const runs: TextRun[] = [];
  lines.forEach((line, idx) => {
    runs.push(
      new TextRun({
        text: line,
        font: FONT,
        size: options.size,
        color: options.color,
        bold: options.bold,
        break: idx > 0 ? 1 : 0,
      })
    );
  });
  return runs;
}

function spacer(after = 200): Paragraph {
  return new Paragraph({ spacing: { before: 0, after }, children: [] });
}

function buildHeaderSection(
  data: ExportDocxData,
  logo: { data: Uint8Array; type: "png" | "jpg" | "gif" | "bmp"; width: number; height: number } | null
): Table {
  const companyParagraphs: Paragraph[] = [];
  if (logo) {
    companyParagraphs.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new ImageRun({
            data: logo.data,
            type: logo.type,
            transformation: { width: logo.width, height: logo.height },
          }),
        ],
      })
    );
  }
  companyParagraphs.push(
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: data.companyName || "",
          font: FONT,
          size: 36,
          bold: true,
          color: "111827",
        }),
      ],
    })
  );
  if (data.companyAddress?.trim()) {
    companyParagraphs.push(
      new Paragraph({
        spacing: { after: 0 },
        children: multilineRuns(data.companyAddress, { size: 18, color: "4B5563" }),
      })
    );
  }

  const formattedDate = data.invoiceDate
    ? new Date(data.invoiceDate).toLocaleDateString()
    : "";

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 62, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: companyParagraphs,
          }),
          new TableCell({
            width: { size: 38, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: "INVOICE",
                    font: FONT,
                    size: 44,
                    bold: true,
                    color: "E5E7EB",
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 40 },
                children: [
                  new TextRun({
                    text: `No: ${data.invoiceNumber}`,
                    font: FONT,
                    size: 19,
                    bold: true,
                    color: "1F2937",
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `Date: ${formattedDate}`,
                    font: FONT,
                    size: 18,
                    color: "4B5563",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildBillToSection(data: ExportDocxData): Table {
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: "BILL TO:",
          font: FONT,
          size: 18,
          bold: true,
          color: "3B82F6",
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: data.clientName || "",
          font: FONT,
          size: 24,
          bold: true,
          color: "111827",
        }),
      ],
    }),
  ];

  if (data.clientAddress?.trim()) {
    children.push(
      new Paragraph({
        children: multilineRuns(data.clientAddress, { size: 18, color: "4B5563" }),
      })
    );
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: NONE_BORDER,
              right: NONE_BORDER,
              bottom: NONE_BORDER,
              left: { style: BorderStyle.SINGLE, size: 24, color: "3B82F6" },
            },
            margins: { left: 180, top: 40, bottom: 40, right: 0 },
            children,
          }),
        ],
      }),
    ],
  });
}

function buildItemsTable(data: ExportDocxData): Table {
  const currencyLabel = data.currency ? ` (${data.currency})` : "";
  const headerBorder = {
    top: { style: BorderStyle.SINGLE, size: 8, color: "E5E7EB" },
    bottom: { style: BorderStyle.SINGLE, size: 8, color: "E5E7EB" },
    left: NONE_BORDER,
    right: NONE_BORDER,
  };
  const headerShading = { fill: "F9FAFB", type: ShadingType.CLEAR, color: "auto" };

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        width: { size: 48, type: WidthType.PERCENTAGE },
        borders: headerBorder,
        shading: headerShading,
        margins: { top: 140, bottom: 140, left: 120, right: 120 },
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: data.headerDesc.toUpperCase(), font: FONT, size: 16, bold: true, color: "6B7280" }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 12, type: WidthType.PERCENTAGE },
        borders: headerBorder,
        shading: headerShading,
        margins: { top: 140, bottom: 140, left: 100, right: 100 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: data.headerQty.toUpperCase(), font: FONT, size: 16, bold: true, color: "6B7280" }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 19, type: WidthType.PERCENTAGE },
        borders: headerBorder,
        shading: headerShading,
        margins: { top: 140, bottom: 140, left: 100, right: 120 },
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `${data.headerPrice}${currencyLabel}`.toUpperCase(),
                font: FONT,
                size: 16,
                bold: true,
                color: "6B7280",
              }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 21, type: WidthType.PERCENTAGE },
        borders: headerBorder,
        shading: headerShading,
        margins: { top: 140, bottom: 140, left: 100, right: 120 },
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `${data.headerTotal}${currencyLabel}`.toUpperCase(),
                font: FONT,
                size: 16,
                bold: true,
                color: "6B7280",
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const itemRows = data.items.map((it, idx) => {
    const isLast = idx === data.items.length - 1;
    const rowBorder = {
      top: NONE_BORDER,
      left: NONE_BORDER,
      right: NONE_BORDER,
      bottom: {
        style: BorderStyle.SINGLE,
        size: isLast ? 8 : 4,
        color: isLast ? "E5E7EB" : "F3F4F6",
      },
    };
    const currPrefix = data.currency ? `${data.currency} ` : "";

    return new TableRow({
      children: [
        new TableCell({
          width: { size: 48, type: WidthType.PERCENTAGE },
          borders: rowBorder,
          margins: { top: 110, bottom: 110, left: 120, right: 120 },
          children: [
            new Paragraph({
              children: multilineRuns(it.description, { size: 18, color: "1F2937", bold: true }),
            }),
          ],
        }),
        new TableCell({
          width: { size: 12, type: WidthType.PERCENTAGE },
          borders: rowBorder,
          margins: { top: 110, bottom: 110, left: 100, right: 100 },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ text: String(it.qty ?? 0), font: FONT, size: 18, color: "4B5563" })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 19, type: WidthType.PERCENTAGE },
          borders: rowBorder,
          margins: { top: 110, bottom: 110, left: 100, right: 120 },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ text: `${currPrefix}${formatCurrency(it.price)}`, font: FONT, size: 18, color: "4B5563" }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 21, type: WidthType.PERCENTAGE },
          borders: rowBorder,
          margins: { top: 110, bottom: 110, left: 100, right: 120 },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: `${currPrefix}${formatCurrency((it.qty || 0) * (it.price || 0))}`,
                  font: FONT,
                  size: 18,
                  bold: true,
                  color: "111827",
                }),
              ],
            }),
          ],
        }),
      ],
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [headerRow, ...itemRows],
  });
}

function buildTotalsSection(data: ExportDocxData): Table {
  const subtotal = data.items.reduce((sum, it) => sum + (it.qty || 0) * (it.price || 0), 0);
  const currSuffix = data.currency ? ` ${data.currency}` : "";
  const formattedTotal = `${formatCurrency(subtotal)}${currSuffix}`;
  const cardShading = { fill: "F9FAFB", type: ShadingType.CLEAR, color: "auto" };

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 56, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            borders: {
              top: NONE_BORDER,
              left: NONE_BORDER,
              right: NONE_BORDER,
              bottom: { style: BorderStyle.SINGLE, size: 8, color: "E5E7EB" },
            },
            shading: cardShading,
            margins: { top: 120, bottom: 90, left: 160, right: 60 },
            children: [
              new Paragraph({
                children: [new TextRun({ text: "Subtotal", font: FONT, size: 18, color: "4B5563" })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            borders: {
              top: NONE_BORDER,
              left: NONE_BORDER,
              right: NONE_BORDER,
              bottom: { style: BorderStyle.SINGLE, size: 8, color: "E5E7EB" },
            },
            shading: cardShading,
            margins: { top: 120, bottom: 90, left: 60, right: 160 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: formattedTotal, font: FONT, size: 18, bold: true, color: "111827" })],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 56, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            shading: cardShading,
            margins: { top: 110, bottom: 130, left: 160, right: 60 },
            children: [
              new Paragraph({
                children: [new TextRun({ text: "GRAND TOTAL", font: FONT, size: 22, bold: true, color: "111827" })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            shading: cardShading,
            margins: { top: 110, bottom: 130, left: 60, right: 160 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: formattedTotal, font: FONT, size: 24, bold: true, color: "2563EB" })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildBankDetailsSection(data: ExportDocxData): Table | null {
  if (!data.showBankDetails) return null;

  const rows = [
    { label: "Account Number", value: data.bankAccountNumber },
    { label: "Account Name", value: data.bankAccountName },
    { label: "Bank Name", value: data.bankName },
    { label: "Branch Name", value: data.bankBranchName },
    { label: "Branch Address", value: data.bankBranchAddress },
    { label: "Routing No", value: data.bankRoutingNo },
  ].filter((r) => r.value.trim().length > 0);

  if (rows.length === 0) return null;

  const shading = { fill: "F9FAFB", type: ShadingType.CLEAR, color: "auto" };
  const outerSide = { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" };

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading,
            borders: {
              top: outerSide,
              left: outerSide,
              right: outerSide,
              bottom: { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" },
            },
            margins: { top: 120, bottom: 90, left: 160, right: 160 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: "BANKING INFORMATION",
                    font: FONT,
                    size: 16,
                    bold: true,
                    color: "1F2937",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      ...rows.map((row, idx) => {
        const isLast = idx === rows.length - 1;
        return new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              shading,
              borders: {
                top: NONE_BORDER,
                left: outerSide,
                right: NONE_BORDER,
                bottom: isLast ? outerSide : NONE_BORDER,
              },
              margins: { top: idx === 0 ? 100 : 40, bottom: isLast ? 120 : 40, left: 160, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: row.label, font: FONT, size: 18, bold: true, color: "4B5563" }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 72, type: WidthType.PERCENTAGE },
              shading,
              borders: {
                top: NONE_BORDER,
                left: NONE_BORDER,
                right: outerSide,
                bottom: isLast ? outerSide : NONE_BORDER,
              },
              margins: { top: idx === 0 ? 100 : 40, bottom: isLast ? 120 : 40, left: 80, right: 160 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: row.value, font: FONT, size: 18, color: "111827" })],
                }),
              ],
            }),
          ],
        });
      }),
    ],
  });
}

function buildNotesSection(data: ExportDocxData): (Paragraph | Table)[] {
  if (!data.notes?.trim()) return [];
  const yellowBorder = { style: BorderStyle.SINGLE, size: 4, color: "FEF9C3" };

  return [
    new Paragraph({
      spacing: { before: 120, after: 140 },
      border: {
        top: { style: BorderStyle.DASHED, size: 6, color: "E5E7EB", space: 10 },
      },
      children: [
        new TextRun({
          text: "NOTES:",
          font: FONT,
          size: 16,
          bold: true,
          color: "1F2937",
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading: { fill: "FEFCE8", type: ShadingType.CLEAR, color: "auto" },
              borders: {
                top: yellowBorder,
                bottom: yellowBorder,
                left: yellowBorder,
                right: yellowBorder,
              },
              margins: { top: 120, bottom: 120, left: 160, right: 160 },
              children: [
                new Paragraph({
                  children: multilineRuns(data.notes, { size: 18, color: "4B5563" }),
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ];
}

function getOrderedBlockIds(data: ExportDocxData): string[] {
  if (data.activeLayout === "A") return data.layoutOrder;
  if (data.activeLayout === "C") return data.layoutC_active;
  return [
    ...data.layoutB_zones.topLeft,
    ...data.layoutB_zones.topRight,
    ...data.layoutB_zones.main,
    ...data.layoutB_zones.bottomRight,
    ...data.layoutB_zones.bottomLeft,
  ];
}

export async function exportInvoiceDocx(data: ExportDocxData): Promise<void> {
  const logo = data.logoUrl ? await loadLogoForDocx(data.logoUrl) : null;
  const blockIds = getOrderedBlockIds(data);
  const children: (Paragraph | Table)[] = [];

  blockIds.forEach((id) => {
    switch (id) {
      case "header":
        children.push(buildHeaderSection(data, logo));
        children.push(spacer(260));
        break;
      case "billTo":
        children.push(buildBillToSection(data));
        children.push(spacer(240));
        break;
      case "table":
        children.push(buildItemsTable(data));
        children.push(spacer(200));
        break;
      case "totals":
        children.push(buildTotalsSection(data));
        children.push(spacer(200));
        break;
      case "bankDetails": {
        const bankTable = buildBankDetailsSection(data);
        if (bankTable) {
          children.push(bankTable);
          children.push(spacer(200));
        }
        break;
      }
      case "notes": {
        const noteNodes = buildNotesSection(data);
        if (noteNodes.length > 0) {
          children.push(...noteNodes);
          children.push(spacer(140));
        }
        break;
      }
      default:
        break;
    }
  });

  const doc = new Document({
    creator: data.companyName || "InvoiceMaker",
    title: data.invoiceNumber || "Invoice",
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = (data.invoiceNumber || "invoice").replace(/[\\/:*?"<>|]+/g, "_");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeName}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
