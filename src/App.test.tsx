import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import App from "./App";
import { initDatabase } from "./services/database.ts";
import { dressService } from "./services/dressService.ts";
import { seriesService } from "./services/seriesService.ts";
import { useCurrencyRate } from "./hooks/useCurrencyRate.ts";
import { LanguageProvider } from "./i18n/LanguageContext";

const renderApp = () =>
    render(
        <LanguageProvider>
            <App />
        </LanguageProvider>
    );

vi.mock("./services/database.ts", () => ({
    initDatabase: vi.fn(),
}));

vi.mock("./services/dressService.ts", () => ({
    dressService: {
        getInventoryGroups: vi.fn(),
        getSalesDaysSummary: vi.fn(),
    },
}));

vi.mock("./services/seriesService.ts", () => ({
    seriesService: {
        getSeriesCodesByStatus: vi.fn(),
    },
}));

vi.mock("./hooks/useCurrencyRate.ts", () => ({
    useCurrencyRate: vi.fn(),
}));

vi.mock("./components/tabs/InventoryTab.tsx", () => ({
    InventoryTab: () => <div data-testid="inventory-tab">InventoryTab</div>,
}));

vi.mock("./components/tabs/SalesTab.tsx", () => ({
    SalesTab: () => <div data-testid="sales-tab">SalesTab</div>,
}));

vi.mock("./components/tabs/SearchTab.tsx", () => ({
    SearchTab: () => <div data-testid="search-tab">SearchTab</div>,
}));

vi.mock("./components/tabs/AddSupplyTab.tsx", () => ({
    AddSupplyTab: () => <div data-testid="add-tab">AddSupplyTab</div>,
}));

describe("App", () =>
{
    const mockSetUsdRate = vi.fn();

    const mockMatchMedia = (matches: boolean) =>
    {
        Object.defineProperty(window, "matchMedia", {
            writable: true,
            value: vi.fn().mockImplementation((query: string) => ({
                matches,
                media: query,
                onchange: null,
                addListener: vi.fn(),
                removeListener: vi.fn(),
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        });
    };

    beforeEach(() =>
    {
        vi.clearAllMocks();
        localStorage.clear();
        document.documentElement.classList.remove("dark");
        mockMatchMedia(false);

        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(initDatabase).mockResolvedValue(undefined);
        vi.mocked(dressService.getInventoryGroups).mockResolvedValue([]);
        vi.mocked(dressService.getSalesDaysSummary).mockResolvedValue([]);
        vi.mocked(seriesService.getSeriesCodesByStatus).mockResolvedValue([]);
        vi.mocked(useCurrencyRate).mockReturnValue({
            usdRate: 41.5,
            setUsdRate: mockSetUsdRate,
            isRateLoading: false,
            rateError: null,
            refreshRate: vi.fn(),
        });
    });

    it("shows loading screen before database is ready and logs error on initDatabase failure", async () =>
    {
        vi.mocked(initDatabase).mockRejectedValueOnce(new Error("Init failed"));

        renderApp();

        expect(screen.getByText("Завантаження бази даних...")).toBeInTheDocument();

        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка БД:", expect.any(Error));
        });
    });

    it("logs error when refreshAllData fails", async () =>
    {
        vi.mocked(dressService.getInventoryGroups).mockRejectedValueOnce(new Error("Sync failed"));

        renderApp();

        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка синхронізації бази:", expect.any(Error));
        });
    });

    it("initializes theme from localStorage and system preference", async () =>
    {
        localStorage.setItem("theme", "dark");
        const { unmount } = renderApp();
        await screen.findByTestId("search-tab");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        unmount();

        localStorage.clear();
        document.documentElement.classList.remove("dark");
        mockMatchMedia(true);

        renderApp();
        await screen.findByTestId("search-tab");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    it("switches between all navigation tabs", async () =>
    {
        renderApp();

        expect(await screen.findByTestId("search-tab")).toBeInTheDocument();

        fireEvent.click(screen.getByText("📦 Склад"));
        expect(screen.getByTestId("inventory-tab")).toBeInTheDocument();

        fireEvent.click(screen.getByText("💵 Продажі"));
        expect(screen.getByTestId("sales-tab")).toBeInTheDocument();

        fireEvent.click(screen.getByText("📦 Нова поставка"));
        expect(screen.getByTestId("add-tab")).toBeInTheDocument();

        fireEvent.click(screen.getByText("🔍 Каталог та Облік"));
        expect(screen.getByTestId("search-tab")).toBeInTheDocument();
    });

    it("handles settings popover: currency rate, edit mode, theme switching, and backdrop close", async () =>
    {
        const { container } = renderApp();
        await screen.findByTestId("search-tab");

        fireEvent.click(screen.getByText("⚙️ Налаштування"));

        const rateInput = screen.getByDisplayValue("41.5");
        fireEvent.change(rateInput, { target: { value: "42.75" } });
        expect(mockSetUsdRate).toHaveBeenCalledWith(42.75);

        fireEvent.change(rateInput, { target: { value: "" } });
        expect(mockSetUsdRate).toHaveBeenCalledWith(0);

        fireEvent.click(screen.getByText("🛠️ Увімкнути редагування"));
        expect(screen.getByText("🔒 Вимкнути редагування")).toBeInTheDocument();
        expect(screen.getByTitle("Увімкнено режим редагування")).toBeInTheDocument();

        fireEvent.click(screen.getByText("🌙 Темна"));
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        expect(localStorage.getItem("theme")).toBe("dark");

        fireEvent.click(screen.getByText("☀️ Світла"));
        expect(document.documentElement.classList.contains("dark")).toBe(false);
        expect(localStorage.getItem("theme")).toBe("light");

        fireEvent.click(screen.getByText("🇬🇧 Eng"));
        expect(localStorage.getItem("language")).toBe("en");
        expect(screen.getByText("Control Panel")).toBeInTheDocument();

        fireEvent.click(screen.getByText("🇺🇦 Укр"));
        expect(localStorage.getItem("language")).toBe("uk");
        expect(screen.getByText("Панель керування")).toBeInTheDocument();

        const backdrop = container.querySelector(".fixed.inset-0.z-30") as HTMLElement;
        fireEvent.click(backdrop);
        expect(screen.queryByText("Панель керування")).not.toBeInTheDocument();
    });

    it("displays 0 in currency input when rate is loading", async () =>
    {
        vi.mocked(useCurrencyRate).mockReturnValue({
            usdRate: 41.5,
            setUsdRate: mockSetUsdRate,
            isRateLoading: true,
            rateError: null,
            refreshRate: vi.fn(),
        });

        renderApp();
        await screen.findByTestId("search-tab");

        fireEvent.click(screen.getByText("⚙️ Налаштування"));
        expect(screen.getByDisplayValue("0")).toBeInTheDocument();
    });
});