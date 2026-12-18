import { Language } from "../i18n/translations";

export interface ColorStyle
{
    bg: string;
    text: string;
}

export const SUPPORTED_COLORS: string[] = [
    "білий",
    "чорний",
    "червоний",
    "пудра",
    "смарагдовий",
    "синій",
    "бежевий",
    "молочний",
    "айворі",
    "капучино",
    "бордовий",
    "лавандовий",
    "сірий",
    "рожевий",
    "зелений"
];

const COLOR_MAP: Record<string, ColorStyle> = {
    "білий": { bg: "#ffffff", text: "#0f172a" },
    "чорний": { bg: "#0f172a", text: "#ffffff" },
    "червоний": { bg: "#ef4444", text: "#ffffff" },
    "пудра": { bg: "#fbcfe8", text: "#831843" },
    "смарагдовий": { bg: "#047857", text: "#ffffff" },
    "синій": { bg: "#2563eb", text: "#ffffff" },
    "бежевий": { bg: "#f5f5dc", text: "#451a03" },
    "молочний": { bg: "#fffdf0", text: "#1e293b" },
    "айворі": { bg: "#fffff0", text: "#1e293b" },
    "капучино": { bg: "#4b382a", text: "#ffffff" },
    "бордовий": { bg: "#800020", text: "#ffffff" },
    "лавандовий": { bg: "#e6e6fa", text: "#3b0764" },
    "сірий": { bg: "#64748b", text: "#ffffff" },
    "рожевий": { bg: "#f472b6", text: "#ffffff" },
    "зелений": { bg: "#16a34a", text: "#ffffff" }
};

const COLOR_LABELS_EN: Record<string, string> = {
    "білий": "white",
    "чорний": "black",
    "червоний": "red",
    "пудра": "powder",
    "смарагдовий": "emerald",
    "синій": "blue",
    "бежевий": "beige",
    "молочний": "milk",
    "айворі": "ivory",
    "капучино": "cappuccino",
    "бордовий": "burgundy",
    "лавандовий": "lavender",
    "сірий": "gray",
    "рожевий": "pink",
    "зелений": "green"
};

export function getColorStyle(colorName: string): ColorStyle
{
    const normalized = colorName.trim().toLowerCase();
    return (
        COLOR_MAP[normalized] || {
            bg: "#f1f5f9",
            text: "#334155"
        }
    );
}

export function getColorLabel(colorName: string, lang: Language = "uk"): string
{
    const normalized = colorName.trim().toLowerCase();
    if (lang === "en")
    {
        return COLOR_LABELS_EN[normalized] || colorName;
    }
    return colorName;
}