"""Application-wide currency and formatting configuration for INR (₹)."""

from __future__ import annotations

import math

CURRENCY_SYMBOL = "₹"
CURRENCY_CODE = "INR"


def format_inr(
    amount: float | int | None,
    decimals: int = 2,
    show_sign: bool = False,
    symbol: str | None = None,
) -> str:
    """Format a numeric amount using Indian digit grouping (lakh/crore style).

    Examples:
        >>> format_inr(125000.5)
        '₹1,25,000.50'
        >>> format_inr(12345678.9)
        '₹1,23,45,678.90'
        >>> format_inr(-450)
        '-₹450.00'
        >>> format_inr(5000, decimals=0)
        '₹5,000'
    """
    prefix = CURRENCY_SYMBOL if symbol is None else symbol
    if amount is None:
        numeric = 0.0
    else:
        try:
            numeric = float(amount)
        except (TypeError, ValueError):
            numeric = 0.0
        if not math.isfinite(numeric):
            numeric = 0.0

    sign = ""
    if numeric < 0:
        sign = "-"
    elif show_sign and numeric > 0:
        sign = "+"

    abs_val = abs(numeric)
    if decimals > 0:
        formatted = f"{abs_val:.{decimals}f}"
        int_part, frac_part = formatted.split(".")
        frac_suffix = f".{frac_part}"
    else:
        int_part = f"{round(abs_val):d}"
        frac_suffix = ""

    # Apply Indian grouping: last 3 digits, then pairs of 2 digits
    if len(int_part) > 3:
        last_three = int_part[-3:]
        rest = int_part[:-3]
        groups: list[str] = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        grouped_int = ",".join(reversed(groups)) + "," + last_three
    else:
        grouped_int = int_part

    return f"{sign}{prefix}{grouped_int}{frac_suffix}"


def format_inr_compact(amount: float | int | None, symbol: str | None = None) -> str:
    """Format an amount compactly for tight chart axes (e.g. ₹65k, ₹1.2L, ₹850)."""
    prefix = CURRENCY_SYMBOL if symbol is None else symbol
    try:
        numeric = float(amount or 0.0)
    except (TypeError, ValueError):
        numeric = 0.0
    if not math.isfinite(numeric):
        numeric = 0.0

    sign = "-" if numeric < 0 else ""
    abs_val = abs(numeric)
    if abs_val >= 10_000_000:
        return f"{sign}{prefix}{abs_val / 10_000_000:.2f}Cr"
    if abs_val >= 100_000:
        return f"{sign}{prefix}{abs_val / 100_000:.2f}L"
    if abs_val >= 1_000:
        val = abs_val / 1_000
        return f"{sign}{prefix}{val:.0f}k" if val.is_integer() else f"{sign}{prefix}{val:.1f}k"
    return f"{sign}{prefix}{abs_val:.0f}"
