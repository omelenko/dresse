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

        it("formats valid date in uk-UA locale", () =>
        {
            const expected = new Date("2026-09-05").toLocaleDateString("uk-UA", {
                day: "numeric",
                month: "long",
                year: "numeric",
            });
            expect(formatDateUk("2026-09-05")).toBe(expected);
        });
    });

    describe("formatCurrencyUah", () =>
    {
        it("rounds amount and formats with грн suffix", () =>
        {
            const expected = `${Math.round(12500.6).toLocaleString("uk-UA")} грн`;
            expect(formatCurrencyUah(12500.6)).toBe(expected);
            expect(formatCurrencyUah(0)).toBe("0 грн");
        });
    });

    describe("formatCurrencyUsd", () =>
    {
        it("formats USD amount with maximum 1 fraction digit", () =>
        {
            const expected = `$${(300.56).toLocaleString(undefined, { maximumFractionDigits: 1 })}`;
            expect(formatCurrencyUsd(300.56)).toBe(expected);
            expect(formatCurrencyUsd(100)).toBe("$100");
        });
    });
});