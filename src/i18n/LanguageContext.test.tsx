import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LanguageProvider, useLanguage } from "./LanguageContext";
import { interpolate } from "./translations";

function TestConsumer()
{
    const { language, setLanguage, t } = useLanguage();
    return (
        <div>
            <span data-testid="lang">{language}</span>
            <span data-testid="label">{t.nav.inventory}</span>
            <button onClick={() => setLanguage("en")}>EN</button>
            <button onClick={() => setLanguage("uk")}>UK</button>
        </div>
    );
}

describe("i18n", () =>
{
    beforeEach(() =>
    {
        localStorage.clear();
        document.documentElement.lang = "";
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("interpolates placeholders and preserves missing keys", () =>
    {
        expect(interpolate("Серія {code} ({count} шт.)", { code: "4512", count: 3 }))
            .toBe("Серія 4512 (3 шт.)");
        expect(interpolate("Hello {missing}", {}))
            .toBe("Hello {missing}");
    });

    it("defaults to uk, switches language, and persists to localStorage", () =>
    {
        render(
            <LanguageProvider>
                <TestConsumer />
            </LanguageProvider>
        );

        expect(screen.getByTestId("lang")).toHaveTextContent("uk");
        expect(screen.getByTestId("label")).toHaveTextContent("📦 Склад");
        expect(document.documentElement.lang).toBe("uk");

        fireEvent.click(screen.getByText("EN"));

        expect(screen.getByTestId("lang")).toHaveTextContent("en");
        expect(screen.getByTestId("label")).toHaveTextContent("📦 Inventory");
        expect(localStorage.getItem("language")).toBe("en");
        expect(document.documentElement.lang).toBe("en");
    });

    it("restores saved language from localStorage", () =>
    {
        localStorage.setItem("language", "en");

        render(
            <LanguageProvider>
                <TestConsumer />
            </LanguageProvider>
        );

        expect(screen.getByTestId("lang")).toHaveTextContent("en");
        expect(screen.getByTestId("label")).toHaveTextContent("📦 Inventory");
    });

    it("throws when useLanguage is called outside LanguageProvider", () =>
    {
        expect(() => render(<TestConsumer />))
            .toThrow("useLanguage must be used within a LanguageProvider");
    });
});