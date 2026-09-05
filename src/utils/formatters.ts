// src/utils/formatters.ts

/**
 * Форматує дату у зручний формат: "5 вересня 2026 р."
 */
export function formatDateUk(dateStr?: string | null): string {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString("uk-UA", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

/**
 * Форматує суму в гривнях: 12500 -> "12 500 грн"
 */
export function formatCurrencyUah(amount: number): string {
    return `${Math.round(amount).toLocaleString("uk-UA")} грн`;
}

/**
 * Форматує суму в доларах: 300.5 -> "$300.5"
 */
export function formatCurrencyUsd(amount: number): string {
    return `$${amount.toLocaleString(undefined, { maximumFractionDigits: 1 })}`;
}