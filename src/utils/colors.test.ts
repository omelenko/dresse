import { describe, it, expect } from "vitest";
import { getColorStyle, getColorLabel, SUPPORTED_COLORS } from "./colors";

describe("colors", () =>
{
    it("returns matching style for known colors regardless of case and spaces", () =>
    {
        expect(getColorStyle("  Червоний  ")).toEqual({
            bg: "#ef4444",
            text: "#ffffff",
        });

        expect(getColorStyle("БІЛИЙ")).toEqual({
            bg: "#ffffff",
            text: "#0f172a",
        });
    });

    it("returns default fallback style for unknown color", () =>
    {
        expect(getColorStyle("невідомий")).toEqual({
            bg: "#f1f5f9",
            text: "#334155",
        });
    });

    it("has valid styles and English labels for all SUPPORTED_COLORS", () =>
    {
        expect(SUPPORTED_COLORS.length).toBeGreaterThan(0);
        for (const color of SUPPORTED_COLORS)
        {
            const style = getColorStyle(color);
            expect(style.bg).not.toBe("#f1f5f9");
            expect(getColorLabel(color, "en")).not.toBe(color);
        }
    });

    it("returns original or translated color label based on language", () =>
    {
        expect(getColorLabel("червоний")).toBe("червоний");
        expect(getColorLabel("червоний", "uk")).toBe("червоний");
        expect(getColorLabel("  Червоний  ", "en")).toBe("red");
        expect(getColorLabel("кастомний", "en")).toBe("кастомний");
    });
});