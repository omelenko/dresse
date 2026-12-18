import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SearchTab } from "./SearchTab";
import { Dress } from "../../types";
import { dressService } from "../../services/dressService.ts";
import { seriesService } from "../../services/seriesService.ts";
import {LanguageProvider} from "../../i18n/LanguageContext.tsx";

vi.mock("../../services/dressService.ts", () => ({
    dressService: {
        updateDressSaleStatus: vi.fn(),
        findNextAvailableDress: vi.fn(),
        executeBulkSale: vi.fn(),
    },
}));

vi.mock("../../services/seriesService.ts", () => ({
    seriesService: {
        getColorsBySeries: vi.fn(),
        getSizesBySeriesAndColor: vi.fn(),
        findDress: vi.fn(),
    },
}));

vi.mock("../../utils/colors.ts", () => ({
    getColorStyle: vi.fn(() => ({ bg: "#ff0000", text: "#ffffff" })),
    getColorLabel: vi.fn((c: string) => c),
}));

vi.mock("../../utils/formatters.ts", () => ({
    formatDateUk: vi.fn((date: string) => `uk:${date}`),
    formatCurrencyUah: vi.fn((val: number) => `${val} грн`),
    formatCurrencyUsd: vi.fn((val: number) => `$${val.toFixed(2)}`),
}));

const baseDress: Dress = {
    id: 1,
    series_id: 10,
    code: "4321",
    title: "Вечірня",
    price: 50,
    color: "червоний",
    size: "M",
    is_sold: 0,
    total_count: 2,
};

describe("SearchTab", () =>
{
    const mockSetSearchStatus = vi.fn();
    const mockOnRefreshAll = vi.fn();
    const mockSetMessage = vi.fn();

    beforeEach(() =>
    {
        vi.resetAllMocks();
        mockOnRefreshAll.mockResolvedValue(undefined);
        vi.mocked(seriesService.getColorsBySeries).mockResolvedValue([]);
        vi.mocked(seriesService.getSizesBySeriesAndColor).mockResolvedValue([]);
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(window, "alert").mockImplementation(() => {});
        vi.spyOn(window, "confirm").mockReturnValue(true);
    });

    it("switches search status and renders empty placeholders for both statuses", () =>
    {
        const { rerender } = render(
            <LanguageProvider>
                <SearchTab
                    searchStatus={0}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321"]}
                    usdRate={40}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        expect(screen.getByText("📁 Оберіть серію суконь, які зараз є в наявності")).toBeInTheDocument();

        fireEvent.click(screen.getByText("🔴 Продані"));
        expect(mockSetSearchStatus).toHaveBeenCalledWith(1);

        rerender(
            <LanguageProvider>
                <SearchTab
                    searchStatus={1}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321"]}
                    usdRate={40}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        expect(screen.getByText("📁 Оберіть серію, в якій є продані позиції")).toBeInTheDocument();

        fireEvent.click(screen.getByText("🟢 В наявності"));
        expect(mockSetSearchStatus).toHaveBeenCalledWith(0);
    });

    it("handles series search, suggestions, clearing, empty lists, and service errors", async () =>
    {
        vi.mocked(seriesService.getColorsBySeries)
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce(["червоний", ""])
            .mockRejectedValueOnce(new Error("Colors error"));
        vi.mocked(seriesService.getSizesBySeriesAndColor)
            .mockResolvedValueOnce([])
            .mockRejectedValueOnce(new Error("Sizes error"));

        render(
            <LanguageProvider>
                <SearchTab
                    searchStatus={0}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321", "4399"]}
                    usdRate={40}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        const seriesInput = screen.getByPlaceholderText("Наприклад: 4321");

        fireEvent.change(seriesInput, { target: { value: "999" } });
        expect(screen.getByText("Серію не знайдено...")).toBeInTheDocument();
        await waitFor(() =>
        {
            expect(screen.getByText("Немає доступних кольорів")).toBeInTheDocument();
        });

        fireEvent.change(seriesInput, { target: { value: "" } });
        expect(screen.getByText("Спочатку оберіть серію...")).toBeInTheDocument();

        fireEvent.change(seriesInput, { target: { value: "ab43" } });
        expect(seriesInput).toHaveValue("43");

        const suggestionBtn = screen.getByText("4321").closest("button") as HTMLButtonElement;
        fireEvent.click(suggestionBtn);

        const colorBtn = await screen.findByText("Червоний");
        fireEvent.click(colorBtn);

        await waitFor(() =>
        {
            expect(screen.getByText("Немає доступних розмірів")).toBeInTheDocument();
        });

        fireEvent.click(colorBtn);
        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка вибору кольору:", expect.any(Error));
        });

        const emptyColorBtn = colorBtn.closest("button")?.parentElement?.querySelectorAll("button")[1] as HTMLButtonElement;
        fireEvent.click(emptyColorBtn);
        expect(screen.getByText("Спочатку оберіть колір...")).toBeInTheDocument();

        fireEvent.change(seriesInput, { target: { value: "4399" } });
        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith(expect.any(Error));
        });
    });

    it("handles retail sale in UAH and USD, validation, all post-sale refresh branches, and errors", async () =>
    {
        vi.mocked(seriesService.getColorsBySeries)
            .mockResolvedValueOnce(["червоний"])
            .mockResolvedValueOnce(["червоний"])
            .mockResolvedValueOnce(["червоний"])
            .mockResolvedValueOnce([]);
        vi.mocked(seriesService.getSizesBySeriesAndColor)
            .mockResolvedValueOnce(["M"])
            .mockResolvedValueOnce(["M"])
            .mockResolvedValueOnce([]);
        vi.mocked(seriesService.findDress)
            .mockResolvedValueOnce(baseDress)
            .mockResolvedValueOnce({ ...baseDress, id: 2, total_count: 1 })
            .mockRejectedValueOnce(new Error("Find dress error"));
        vi.mocked(dressService.updateDressSaleStatus)
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("DB update error"));

        render(
            <LanguageProvider>
                <SearchTab
                    searchStatus={0}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321"]}
                    usdRate={40}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        fireEvent.change(screen.getByPlaceholderText("Наприклад: 4321"), { target: { value: "4321" } });
        fireEvent.click(await screen.findByText("Червоний"));
        fireEvent.click(await screen.findByText("M"));

        await waitFor(() =>
        {
            expect(screen.getByText("📦 Доступно: 2 шт.")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText("🤝 Продати в роздріб (1 шт.)"));
        expect(mockSetMessage).toHaveBeenCalledWith({
            text: "Будь ласка, вкажіть реальну ціну продажу сукні!",
            type: "error",
        });

        const priceInput = screen.getByPlaceholderText("Введіть суму");
        fireEvent.change(priceInput, { target: { value: "2000" } });
        expect(screen.getByText(/\$50\.00 USD/)).toBeInTheDocument();

        fireEvent.click(screen.getByText("USD ($)"));
        fireEvent.change(priceInput, { target: { value: "50" } });
        expect(screen.getByText(/по курсу 40/)).toBeInTheDocument();

        fireEvent.click(screen.getByText("🤝 Продати в роздріб (1 шт.)"));

        await waitFor(() =>
        {
            expect(dressService.updateDressSaleStatus).toHaveBeenCalledWith(1, 1, 2000, expect.any(String));
            expect(mockOnRefreshAll).toHaveBeenCalledTimes(1);
        });

        fireEvent.click(screen.getByText("UAH (грн)"));
        fireEvent.change(screen.getByPlaceholderText("Введіть суму"), { target: { value: "1800" } });
        fireEvent.click(screen.getByText("🤝 Продати в роздріб (1 шт.)"));

        await waitFor(() =>
        {
            expect(dressService.updateDressSaleStatus).toHaveBeenCalledWith(2, 1, 1800, expect.any(String));
            expect(screen.queryByText("🤝 Продати в роздріб (1 шт.)")).not.toBeInTheDocument();
        });

        vi.mocked(seriesService.getSizesBySeriesAndColor).mockResolvedValueOnce(["M"]);
        fireEvent.click(screen.getByText("Червоний"));
        fireEvent.click(await screen.findByText("M"));

        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка пошуку сукні:", expect.any(Error));
        });

        vi.mocked(seriesService.findDress).mockResolvedValueOnce({ ...baseDress, id: 3, total_count: 1 });
        fireEvent.click(screen.getByText("M"));
        await screen.findByText("🤝 Продати в роздріб (1 шт.)");

        fireEvent.change(screen.getByPlaceholderText("Введіть суму"), { target: { value: "1500" } });
        fireEvent.click(screen.getByText("🤝 Продати в роздріб (1 шт.)"));

        await waitFor(() =>
        {
            expect(mockSetMessage).toHaveBeenCalledWith({
                text: "Помилка бази даних: Error: DB update error",
                type: "error",
            });
        });

        vi.mocked(dressService.updateDressSaleStatus).mockResolvedValueOnce(undefined);
        vi.mocked(seriesService.getColorsBySeries).mockResolvedValueOnce([]);
        fireEvent.click(screen.getByText("🤝 Продати в роздріб (1 шт.)"));

        await waitFor(() =>
        {
            expect(screen.getByText("Спочатку оберіть колір...")).toBeInTheDocument();
        });
    });

    it("handles sold dress view and returning dress to stock", async () =>
    {
        const soldDress: Dress = {
            ...baseDress,
            id: 5,
            is_sold: 1,
            sold_price: 2500,
            sale_date: "2026-12-18",
            total_count: 1,
        };

        vi.mocked(seriesService.getColorsBySeries)
            .mockResolvedValueOnce(["червоний"])
            .mockResolvedValueOnce([]);
        vi.mocked(seriesService.getSizesBySeriesAndColor).mockResolvedValueOnce(["M"]);
        vi.mocked(seriesService.findDress).mockResolvedValueOnce(soldDress);
        vi.mocked(dressService.updateDressSaleStatus).mockResolvedValueOnce(undefined);

        render(
            <LanguageProvider>
                <SearchTab
                    searchStatus={1}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321"]}
                    usdRate={0}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        fireEvent.change(screen.getByPlaceholderText("Наприклад: 4321"), { target: { value: "4321" } });
        fireEvent.click(await screen.findByText("Червоний"));
        fireEvent.click(await screen.findByText("M"));

        await waitFor(() =>
        {
            expect(screen.getByText("🔴 ПРОДАНО")).toBeInTheDocument();
            expect(screen.getByText("uk:2026-12-18")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText("↩️ Повернути в продаж"));

        await waitFor(() =>
        {
            expect(dressService.updateDressSaleStatus).toHaveBeenCalledWith(5, 0, null, null);
            expect(mockOnRefreshAll).toHaveBeenCalledTimes(1);
        });
    });

    it("handles bulk cart addition, limit, currency conversion, item removal, clearing, execution, and errors", async () =>
    {
        vi.mocked(seriesService.getColorsBySeries).mockResolvedValue(["червоний"]);
        vi.mocked(seriesService.getSizesBySeriesAndColor).mockResolvedValue(["M"]);
        vi.mocked(seriesService.findDress).mockResolvedValue({ ...baseDress, total_count: 2 });
        vi.mocked(dressService.findNextAvailableDress)
            .mockResolvedValueOnce(101)
            .mockResolvedValueOnce(null)
            .mockRejectedValueOnce(new Error("Next id failed"))
            .mockResolvedValueOnce(102);
        vi.mocked(dressService.executeBulkSale)
            .mockRejectedValueOnce(new Error("Bulk failed"))
            .mockResolvedValueOnce(undefined);

        render(
            <LanguageProvider>
                <SearchTab
                    searchStatus={0}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321"]}
                    usdRate={40}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        fireEvent.change(screen.getByPlaceholderText("Наприклад: 4321"), { target: { value: "4321" } });
        fireEvent.click(await screen.findByText("Червоний"));
        fireEvent.click(await screen.findByText("M"));

        const addToBulkBtn = await screen.findByText("🛒 Додати до оптового списку");
        fireEvent.click(addToBulkBtn);

        await waitFor(() =>
        {
            expect(screen.getByText("📦 Формування оптового чека")).toBeInTheDocument();
            expect(screen.getByText("🛒 Додати ще одну (у списку: 1)")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText("🛒 Додати ще одну (у списку: 1)"));
        await waitFor(() =>
        {
            expect(window.alert).toHaveBeenCalledWith("Всі доступні сукні цього розміру вже додані до кошика!");
        });

        fireEvent.click(screen.getByText("🛒 Додати ще одну (у списку: 1)"));
        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка пошуку наступного ID сукні:", expect.any(Error));
        });

        fireEvent.click(screen.getByText("🛒 Додати ще одну (у списку: 1)"));
        await waitFor(() =>
        {
            expect(screen.getByText("✓ Всі доступні додано (2 шт.)")).toBeDisabled();
        });

        fireEvent.click(screen.getByText("🚀 Провести оптовий продаж (2 шт.)"));
        expect(window.alert).toHaveBeenCalledWith("Будь ласка, вкажіть коректну ціну продажу для кожної серії у списку!");

        const bulkPriceInput = screen.getByPlaceholderText("Ціна UAH");
        fireEvent.change(bulkPriceInput, { target: { value: "2000" } });
        expect(screen.getByText("(= $50.0)")).toBeInTheDocument();

        fireEvent.click(screen.getByText("USD"));
        fireEvent.change(screen.getByPlaceholderText("Ціна USD"), { target: { value: "50" } });
        expect(screen.getByText("(= 2000 грн)")).toBeInTheDocument();

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(screen.getByText("🚀 Провести оптовий продаж (2 шт.)"));
        expect(dressService.executeBulkSale).not.toHaveBeenCalled();

        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(screen.getByText("🚀 Провести оптовий продаж (2 шт.)"));
        await waitFor(() =>
        {
            expect(window.alert).toHaveBeenCalledWith("Не вдалося провести оптовий продаж");
        });

        const removeItemBtns = screen.getAllByText("×");
        fireEvent.click(removeItemBtns[0]);
        expect(screen.getByText("Суконь у чеку: 1 шт.")).toBeInTheDocument();

        fireEvent.click(screen.getByText("UAH"));
        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(screen.getByText("🚀 Провести оптовий продаж (1 шт.)"));

        await waitFor(() =>
        {
            expect(dressService.executeBulkSale).toHaveBeenCalledWith(
                [{ id: 102, finalPriceInUah: 50 }],
                expect.any(String)
            );
            expect(window.alert).toHaveBeenCalledWith("Оптовий чек успішно проведено!");
        });

        vi.mocked(dressService.findNextAvailableDress).mockResolvedValueOnce(103);
        fireEvent.click(screen.getByText("M"));
        fireEvent.click(await screen.findByText("🛒 Додати до оптового списку"));
        await screen.findByText("Очистити список");

        fireEvent.click(screen.getByText("Очистити список"));
        expect(screen.queryByText("📦 Формування оптового чека")).not.toBeInTheDocument();
    });

    it("handles usdRate equal to 0 in retail and bulk conversion hints", async () =>
    {
        vi.mocked(seriesService.getColorsBySeries).mockResolvedValueOnce(["червоний"]);
        vi.mocked(seriesService.getSizesBySeriesAndColor).mockResolvedValueOnce(["M"]);
        vi.mocked(seriesService.findDress).mockResolvedValueOnce({ ...baseDress, total_count: undefined });
        vi.mocked(dressService.findNextAvailableDress).mockResolvedValueOnce(201);

        render(
            <LanguageProvider>
                <SearchTab
                    searchStatus={0}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321"]}
                    usdRate={0}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        fireEvent.change(screen.getByPlaceholderText("Наприклад: 4321"), { target: { value: "4321" } });
        fireEvent.click(await screen.findByText("Червоний"));
        fireEvent.click(await screen.findByText("M"));

        const retailInput = await screen.findByPlaceholderText("Введіть суму");
        fireEvent.change(retailInput, { target: { value: "100" } });
        expect(screen.getByText(/\$100\.00 USD/)).toBeInTheDocument();

        fireEvent.click(screen.getByText("🛒 Додати до оптового списку"));
        const bulkInput = await screen.findByPlaceholderText("Ціна UAH");
        fireEvent.change(bulkInput, { target: { value: "100" } });
        expect(screen.getByText("(= $0.0)")).toBeInTheDocument();
        expect(screen.getByText("($0.00)")).toBeInTheDocument();
    });

    it("handles sold dress without sold_price and sale_date", async () =>
    {
        vi.mocked(seriesService.getColorsBySeries).mockResolvedValueOnce(["червоний"]);
        vi.mocked(seriesService.getSizesBySeriesAndColor).mockResolvedValueOnce(["M"]);
        vi.mocked(seriesService.findDress).mockResolvedValueOnce({
            ...baseDress,
            id: 6,
            is_sold: 1,
            sold_price: undefined,
            sale_date: undefined,
            total_count: 1,
        });

        render(
            <LanguageProvider>
                <SearchTab
                    searchStatus={1}
                    setSearchStatus={mockSetSearchStatus}
                    availableSeries={["4321"]}
                    usdRate={40}
                    onRefreshAll={mockOnRefreshAll}
                    setMessage={mockSetMessage}
                />
            </LanguageProvider>
        );

        fireEvent.change(screen.getByPlaceholderText("Наприклад: 4321"), { target: { value: "4321" } });
        fireEvent.click(await screen.findByText("Червоний"));
        fireEvent.click(await screen.findByText("M"));

        await waitFor(() =>
        {
            expect(screen.getByText("0 грн")).toBeInTheDocument();
            expect(screen.queryByText(/Дата продажу:/)).not.toBeInTheDocument();
        });
    });
});