import { describe, it, expect } from "vitest";
import { formatDateUk, formatCurrencyUah, formatCurrencyUsd } from "./formatters";

describe("formatters", () =>
{
    describe("formatDateUk", () =>
    {
        it("returns empty string for null, undefined, or empty input", () =>
        {
            expect(formatDateUk()).toBe("");
            expect(formatDateUk(null)).toBe("");
            expect(formatDateUk("")).toBe("");
        });

        it("returns original string for invalid date", () =>
        {
            expect(formatDateUk("invalid-date")).toBe("invalid-date");
        });

        it("formats valid date in uk-UA and en-US locales", () =>
        {
            const expectedUk = new Date("2026-09-05").toLocaleDateString("uk-UA", {
                day: "numeric",
                month: "long",
                year: "numeric",
            });
            const expectedEn = new Date("2026-09-05").toLocaleDateString("en-US", {
                day: "numeric",
                month: "long",
                year: "numeric",
            });

            expect(formatDateUk("2026-09-05")).toBe(expectedUk);
            expect(formatDateUk("2026-09-05", "en")).toBe(expectedEn);
        });
    });

    describe("formatCurrencyUah", () =>
    {
        it("rounds amount and formats for uk and en", () =>
        {
            const expectedUk = `${Math.round(12500.6).toLocaleString("uk-UA")} грн`;
            const expectedEn = `${Math.round(12500.6).toLocaleString("en-US")} UAH`;

            expect(formatCurrencyUah(12500.6)).toBe(expectedUk);
            expect(formatCurrencyUah(12500.6, "en")).toBe(expectedEn);
            expect(formatCurrencyUah(0)).toBe("0 грн");
        });
    });

    describe("formatCurrencyUsd", () =>
    {
        it("formats USD amount with maximum 1 fraction digit for uk and en", () =>
        {
            const expectedUk = `$${(300.56).toLocaleString("uk-UA", { maximumFractionDigits: 1 })}`;
            const expectedEn = `$${(300.56).toLocaleString("en-US", { maximumFractionDigits: 1 })}`;

            expect(formatCurrencyUsd(300.56)).toBe(expectedUk);
            expect(formatCurrencyUsd(300.56, "en")).toBe(expectedEn);
            expect(formatCurrencyUsd(100)).toBe("$100");
        });
    });
});