import { Language } from "../i18n/translations";

export function formatDateUk(dateStr?: string | null, lang: Language = "uk"): string
{
    if (!dateStr) return "";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;

    const locale = lang === "en" ? "en-US" : "uk-UA";
    return date.toLocaleDateString(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

export function formatCurrencyUah(amount: number, lang: Language = "uk"): string
{
    const locale = lang === "en" ? "en-US" : "uk-UA";
    const suffix = lang === "en" ? "UAH" : "грн";
    return `${Math.round(amount).toLocaleString(locale)} ${suffix}`;
}

export function formatCurrencyUsd(amount: number, lang: Language = "uk"): string
{
    const locale = lang === "en" ? "en-US" : "uk-UA";
    return `$${amount.toLocaleString(locale, { maximumFractionDigits: 1 })}`;
}