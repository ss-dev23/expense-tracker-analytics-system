"""CSV and ReportLab PDF export utilities for the Expense Tracker & Analytics System.

Uses Indian Rupees (INR / ₹) throughout. Registers a Unicode TrueType font
(DejaVuSans or Noto Sans) via pdfmetrics.registerFont so the ₹ symbol renders
crisply in PDF output; falls back to 'Rs. ' if no compatible TTF font is found.
"""

from __future__ import annotations

import io
from datetime import datetime
from pathlib import Path
from typing import Any, Mapping, Sequence
from xml.sax.saxutils import escape

import pandas as pd
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from config import CURRENCY_CODE, CURRENCY_SYMBOL, format_inr

INK = colors.HexColor("#0F172A")
SLATE = colors.HexColor("#475569")
BORDER = colors.HexColor("#CBD5E1")
SURFACE = colors.HexColor("#F8FAFC")
ACCENT_GREEN = colors.HexColor("#0F766E")
ACCENT_RED = colors.HexColor("#DC2626")

_FONT_CACHE: tuple[str, str, str] | None = None


def _candidate_font_pairs() -> list[tuple[Path, Path]]:
    """Return candidate (regular_ttf, bold_ttf) paths that support the ₹ glyph."""
    pairs: list[tuple[Path, Path]] = [
        # Linux system fonts
        (
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        ),
        (
            Path("/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"),
            Path("/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"),
        ),
        # macOS fonts
        (
            Path("/Library/Fonts/DejaVuSans.ttf"),
            Path("/Library/Fonts/DejaVuSans-Bold.ttf"),
        ),
        (
            Path("/System/Library/Fonts/Supplemental/Arial Unicode.ttf"),
            Path("/System/Library/Fonts/Supplemental/Arial Unicode.ttf"),
        ),
        # Windows fonts
        (
            Path("C:/Windows/Fonts/DejaVuSans.ttf"),
            Path("C:/Windows/Fonts/DejaVuSans-Bold.ttf"),
        ),
        (
            Path("C:/Windows/Fonts/Nirmala.ttf"),
            Path("C:/Windows/Fonts/NirmalaB.ttf"),
        ),
    ]

    # Matplotlib bundles DejaVuSans.ttf across all platforms
    try:
        import matplotlib

        mpl_ttf_dir = Path(matplotlib.get_data_path()) / "fonts" / "ttf"
        pairs.insert(
            0,
            (mpl_ttf_dir / "DejaVuSans.ttf", mpl_ttf_dir / "DejaVuSans-Bold.ttf"),
        )
    except Exception:
        pass

    return pairs


def _ensure_pdf_fonts() -> tuple[str, str, str]:
    """Register a Unicode TTF font with ReportLab if available.

    Returns:
        Tuple of (regular_font_name, bold_font_name, currency_prefix).
    """
    global _FONT_CACHE
    if _FONT_CACHE is not None:
        return _FONT_CACHE

    for regular_path, bold_path in _candidate_font_pairs():
        if regular_path.exists():
            try:
                if "INRSans" not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont("INRSans", str(regular_path)))
                if bold_path.exists() and "INRSans-Bold" not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont("INRSans-Bold", str(bold_path)))
                    bold_name = "INRSans-Bold"
                elif "INRSans-Bold" in pdfmetrics.getRegisteredFontNames():
                    bold_name = "INRSans-Bold"
                else:
                    bold_name = "INRSans"
                _FONT_CACHE = ("INRSans", bold_name, CURRENCY_SYMBOL)
                return _FONT_CACHE
            except Exception:
                continue

    # Safe ASCII fallback if no Unicode TTF font is available on this system
    _FONT_CACHE = ("Helvetica", "Helvetica-Bold", "Rs. ")
    return _FONT_CACHE


def export_csv(df: pd.DataFrame) -> bytes:
    """Return a transaction DataFrame encoded as UTF-8 CSV bytes with INR headers."""
    if df is None or df.empty:
        return f"ID,Date,Type,Category,Amount ({CURRENCY_CODE}),Description\n".encode("utf-8")

    export_df = df.copy()
    if "date" in export_df.columns and pd.api.types.is_datetime64_any_dtype(export_df["date"]):
        export_df["date"] = export_df["date"].dt.strftime("%Y-%m-%d")
    if "amount" in export_df.columns:
        export_df["amount"] = pd.to_numeric(export_df["amount"], errors="coerce").map(
            lambda v: f"{float(v):.2f}" if pd.notna(v) else ""
        )

    rename_map = {
        "id": "ID",
        "date": "Date",
        "type": "Type",
        "category": "Category",
        "amount": f"Amount ({CURRENCY_CODE})",
        "description": "Description",
    }
    export_df = export_df.rename(columns=rename_map)
    return export_df.to_csv(index=False).encode("utf-8")


def export_transactions_csv(df: pd.DataFrame) -> bytes:
    """Alias for export_csv() retained for backwards compatibility."""
    return export_csv(df)


def export_category_summary_csv(category_df: pd.DataFrame) -> bytes:
    """Export category breakdown summary DataFrame to UTF-8 CSV bytes with INR headers."""
    if category_df is None or category_df.empty:
        return (
            f"Category,Transactions,Total ({CURRENCY_CODE}),Average ({CURRENCY_CODE}),Share (%)\n"
        ).encode("utf-8")

    export_df = category_df.rename(
        columns={
            "category": "Category",
            "count": "Transactions",
            "total": f"Total ({CURRENCY_CODE})",
            "average": f"Average ({CURRENCY_CODE})",
            "share_pct": "Share (%)",
        }
    )
    return export_df.to_csv(index=False).encode("utf-8")


def _draw_footer(canvas: Any, doc: Any) -> None:
    """Draw a subtle footer with report title and page number using the registered font."""
    font_regular, _, _ = _ensure_pdf_fonts()
    canvas.saveState()
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(0.6 * inch, 0.55 * inch, letter[0] - 0.6 * inch, 0.55 * inch)
    canvas.setFont(font_regular, 8)
    canvas.setFillColor(SLATE)
    canvas.drawString(
        0.6 * inch,
        0.38 * inch,
        f"Expense Tracker & Analytics System ({CURRENCY_CODE})",
    )
    canvas.drawRightString(letter[0] - 0.6 * inch, 0.38 * inch, f"Page {doc.page}")
    canvas.restoreState()


def _coerce_image_buffer(img_source: bytes | bytearray | io.BytesIO | str | Path) -> io.BytesIO:
    """Normalize chart image inputs (bytes, BytesIO, or file path) into BytesIO."""
    if isinstance(img_source, io.BytesIO):
        buf = io.BytesIO(img_source.getvalue())
    elif isinstance(img_source, (bytes, bytearray)):
        buf = io.BytesIO(bytes(img_source))
    elif isinstance(img_source, (str, Path)):
        buf = io.BytesIO(Path(img_source).read_bytes())
    else:
        raise TypeError(f"Unsupported chart image type: {type(img_source).__name__}")
    buf.seek(0)
    return buf


def _normalize_chart_images(
    chart_images: Mapping[str, Any] | Sequence[Any] | None,
) -> list[tuple[str, io.BytesIO]]:
    """Accept chart_images as either a {title: img} mapping or a list of images."""
    if not chart_images:
        return []
    items: list[tuple[str, io.BytesIO]] = []
    if isinstance(chart_images, Mapping):
        for title, source in chart_images.items():
            if source is not None:
                items.append((str(title), _coerce_image_buffer(source)))
    else:
        for idx, source in enumerate(chart_images, start=1):
            if source is not None:
                items.append((f"Chart {idx}", _coerce_image_buffer(source)))
    return items


def generate_pdf_report(
    kpis: Mapping[str, Any],
    monthly_df: pd.DataFrame,
    category_df: pd.DataFrame,
    chart_images: Mapping[str, Any] | Sequence[Any] | None = None,
    period_label: str = "All Recorded Dates",
) -> bytes:
    """Generate a formatted INR PDF analytics report with ReportLab and return PDF bytes.

    Includes:
      - Report title and generated date
      - KPI summary table (formatted in Indian Rupees)
      - Monthly summary table
      - Category breakdown table
      - Embedded Matplotlib charts as images
    """
    font_regular, font_bold, pdf_symbol = _ensure_pdf_fonts()

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.72 * inch,
        title="Expense Tracker & Analytics Report (INR)",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontName=font_bold,
        fontSize=18,
        leading=22,
        textColor=INK,
        spaceAfter=4,
    )
    meta_style = ParagraphStyle(
        "ReportMeta",
        parent=styles["Normal"],
        fontName=font_regular,
        fontSize=8.8,
        leading=12,
        textColor=SLATE,
        spaceAfter=14,
    )
    section_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontName=font_bold,
        fontSize=11.5,
        leading=15,
        textColor=INK,
        spaceBefore=12,
        spaceAfter=6,
    )
    caption_style = ParagraphStyle(
        "ChartCaption",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=9,
        leading=12,
        textColor=SLATE,
        spaceBefore=6,
        spaceAfter=4,
    )

    def _fmt(val: Any) -> str:
        return format_inr(val, decimals=2, symbol=pdf_symbol)

    story: list[Any] = []

    # 1. Title & Generated Date
    generated_at = datetime.now().strftime("%Y-%m-%d %H:%M")
    story.append(Paragraph("Expense Tracker &amp; Analytics Report", title_style))
    story.append(
        Paragraph(
            f"Generated: {generated_at}  &nbsp;|&nbsp;  Period: {escape(str(period_label))}"
            f"  &nbsp;|&nbsp;  Currency: {CURRENCY_CODE}",
            meta_style,
        )
    )

    # 2. KPI Summary Table
    story.append(Paragraph("Key Performance Indicators", section_style))
    total_income = float(kpis.get("total_income", 0.0))
    total_expense = float(kpis.get("total_expense", 0.0))
    net_savings = float(kpis.get("net_savings", kpis.get("net_balance", 0.0)))
    savings_rate = float(kpis.get("savings_rate_pct", kpis.get("savings_rate", 0.0)))
    avg_monthly = float(kpis.get("avg_monthly_expense", 0.0))
    top_cat = str(kpis.get("top_spending_category", kpis.get("top_category", "None")))

    kpi_rows = [
        ["TOTAL INCOME", "TOTAL EXPENSE", "NET SAVINGS"],
        [_fmt(total_income), _fmt(total_expense), _fmt(net_savings)],
        ["SAVINGS RATE", "AVG MONTHLY EXPENSE", "TOP SPENDING CATEGORY"],
        [f"{savings_rate:.1f}%", _fmt(avg_monthly), top_cat],
    ]
    kpi_table = Table(kpi_rows, colWidths=[2.42 * inch] * 3)
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SURFACE),
                ("BOX", (0, 0), (-1, -1), 0.75, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("FONTNAME", (0, 0), (-1, 0), font_bold),
                ("FONTNAME", (0, 2), (-1, 2), font_bold),
                ("FONTSIZE", (0, 0), (-1, 0), 7.2),
                ("FONTSIZE", (0, 2), (-1, 2), 7.2),
                ("TEXTCOLOR", (0, 0), (-1, 0), SLATE),
                ("TEXTCOLOR", (0, 2), (-1, 2), SLATE),
                ("FONTNAME", (0, 1), (-1, 1), font_bold),
                ("FONTNAME", (0, 3), (-1, 3), font_bold),
                ("FONTSIZE", (0, 1), (-1, 1), 12),
                ("FONTSIZE", (0, 3), (-1, 3), 11.5),
                ("TEXTCOLOR", (0, 1), (0, 1), ACCENT_GREEN),
                ("TEXTCOLOR", (1, 1), (1, 1), ACCENT_RED),
                ("TEXTCOLOR", (2, 1), (2, 1), INK),
                ("TEXTCOLOR", (0, 3), (-1, 3), INK),
                ("TOPPADDING", (0, 0), (-1, 0), 7),
                ("TOPPADDING", (0, 2), (-1, 2), 7),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
                ("BOTTOMPADDING", (0, 2), (-1, 2), 2),
                ("TOPPADDING", (0, 1), (-1, 1), 2),
                ("TOPPADDING", (0, 3), (-1, 3), 2),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 8),
                ("BOTTOMPADDING", (0, 3), (-1, 3), 9),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(kpi_table)
    story.append(Spacer(1, 10))

    # 3. Monthly Summary Table
    story.append(Paragraph("Monthly Summary", section_style))
    if monthly_df is None or monthly_df.empty:
        story.append(Paragraph("No monthly summary rows in the selected range.", meta_style))
    else:
        m_rows: list[list[str]] = [
            ["Month", f"Income ({CURRENCY_CODE})", f"Expense ({CURRENCY_CODE})", "Net Savings", "Savings Rate"]
        ]
        for _, row in monthly_df.iterrows():
            m_rows.append(
                [
                    str(row.get("month", "")),
                    _fmt(row.get("Income", row.get("income", 0.0))),
                    _fmt(row.get("Expense", row.get("expense", 0.0))),
                    _fmt(row.get("Net", row.get("net", 0.0))),
                    f"{float(row.get('Savings Rate %', row.get('savings_rate', 0.0))):.1f}%",
                ]
            )
        m_table = Table(
            m_rows,
            colWidths=[1.22 * inch, 1.56 * inch, 1.56 * inch, 1.62 * inch, 1.3 * inch],
            repeatRows=1,
        )
        m_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), INK),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), font_bold),
                    ("FONTSIZE", (0, 0), (-1, 0), 8.2),
                    ("FONTNAME", (0, 1), (-1, -1), font_regular),
                    ("FONTSIZE", (0, 1), (-1, -1), 8.2),
                    ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SURFACE]),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ]
            )
        )
        story.append(m_table)
        story.append(Spacer(1, 10))

    # 4. Category Breakdown Table
    story.append(Paragraph("Category Spending Breakdown", section_style))
    if category_df is None or category_df.empty:
        story.append(Paragraph("No category breakdown rows in the selected range.", meta_style))
    else:
        c_rows: list[list[str]] = [
            ["Category", "Entries", f"Total Spent ({CURRENCY_CODE})", f"Average ({CURRENCY_CODE})", "Share"]
        ]
        for _, row in category_df.iterrows():
            c_rows.append(
                [
                    str(row.get("category", "")),
                    str(int(row.get("count", row.get("transaction_count", 0)))),
                    _fmt(row.get("total", row.get("total_amount", 0.0))),
                    _fmt(row.get("average", row.get("avg_amount", 0.0))),
                    f"{float(row.get('share_pct', 0.0)):.1f}%",
                ]
            )
        c_table = Table(
            c_rows,
            colWidths=[2.02 * inch, 0.85 * inch, 1.68 * inch, 1.61 * inch, 1.1 * inch],
            repeatRows=1,
        )
        c_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), INK),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), font_bold),
                    ("FONTSIZE", (0, 0), (-1, 0), 8.2),
                    ("FONTNAME", (0, 1), (-1, -1), font_regular),
                    ("FONTSIZE", (0, 1), (-1, -1), 8.2),
                    ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SURFACE]),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ]
            )
        )
        story.append(c_table)
        story.append(Spacer(1, 10))

    # 5. Embedded Charts
    normalized_images = _normalize_chart_images(chart_images)
    if normalized_images:
        story.append(Paragraph("Charts &amp; Visual Analysis", section_style))
        for title, img_buf in normalized_images:
            story.append(Paragraph(escape(str(title)), caption_style))
            img = Image(img_buf)
            max_w = 7.05 * inch
            max_h = 3.55 * inch
            aspect = img.drawHeight / img.drawWidth if img.drawWidth else 0.5
            img.drawWidth = max_w
            img.drawHeight = min(max_w * aspect, max_h)
            if max_w * aspect > max_h and aspect > 0:
                img.drawWidth = max_h / aspect
            story.append(img)
            story.append(Spacer(1, 8))

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    buffer.seek(0)
    return buffer.getvalue()
