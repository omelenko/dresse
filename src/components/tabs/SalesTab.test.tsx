import { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SalesTab } from "./SalesTab";
import { SalesDaySummary } from "../../types";
import { dressService } from "../../services/dressService.ts";
import { LanguageProvider } from "../../i18n/LanguageContext";

vi.mock("../../services/dressService.ts", () => ({
    dressService: {
        getSoldDressesByDate: vi.fn(),
        updateSoldDressPrice: vi.fn(),
        updateDressSaleStatus: vi.fn(),
    },
}));

vi.mock("../../utils/formatters.ts", () => ({
    formatDateUk: vi.fn((date: string) => `uk:${date}`),
    formatCurrencyUah: vi.fn((val: number) => `${val} грн`),
    formatCurrencyUsd: vi.fn((val: number) => `$${val.toFixed(2)}`),
}));

const initialDays: SalesDaySummary[] = [
    {
        sale_date: "2026-12-10",
        total_count: 2,
        total_day_price: 4000,
    },
    {
        sale_date: "2026-12-15",
        total_count: 0,
        total_day_price: 0,
    },
];

function TestWrapper({
                         days = initialDays,
                         usdRate = 40,
                         isEditMode = false,
                         onRefreshAll = vi.fn().mockResolvedValue(undefined),
                     }: {
    days?: SalesDaySummary[];
    usdRate?: number;
    isEditMode?: boolean;
    onRefreshAll?: () => Promise<void>;
})
{
    const [salesDays, setSalesDays] = useState<SalesDaySummary[]>(days);
    return (
        <LanguageProvider>
            <SalesTab
                salesDays={salesDays}
                setSalesDays={setSalesDays}
                usdRate={usdRate}
                isEditMode={isEditMode}
                onRefreshAll={onRefreshAll}
            />
        </LanguageProvider>
    );
}

describe("SalesTab", () =>
{
    beforeEach(() =>
    {
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(window, "alert").mockImplementation(() => {});
        vi.spyOn(window, "confirm").mockReturnValue(true);
    });

    it("renders empty state when salesDays is empty", () =>
    {
        render(<TestWrapper days={[]} />);
        expect(screen.getByText("Поки що немає жодної проданої сукні.")).toBeInTheDocument();
    });

    it("filters by date range, single date, resets filter, and closes dropdown via backdrop", () =>
    {
        const { container } = render(<TestWrapper />);

        const dropdownBtn = screen.getByText("Фільтр та аналітика за період").closest("button") as HTMLButtonElement;
        fireEvent.click(dropdownBtn);

        expect(screen.getByText("📈 Підсумок за весь час:")).toBeInTheDocument();
        expect(screen.getByText("2 шт.")).toBeInTheDocument();

        const dateInputs = container.querySelectorAll('input[type="date"]');
        const startInput = dateInputs[0] as HTMLInputElement;
        const endInput = dateInputs[1] as HTMLInputElement;
        const singleDateInput = dateInputs[2] as HTMLInputElement;

        fireEvent.change(endInput, { target: { value: "2026-12-14" } });
        expect(screen.getByText("Період: ... — 2026-12-14")).toBeInTheDocument();
        expect(screen.getByText("📈 Підсумок за обраний період:")).toBeInTheDocument();
        expect(screen.queryByText("uk:2026-12-14")).not.toBeInTheDocument();
        expect(screen.getByText("uk:2026-12-10")).toBeInTheDocument();

        fireEvent.click(screen.getByText("Скинути фільтр ❌"));
        expect(screen.getByText("Фільтр та аналітика за період")).toBeInTheDocument();

        fireEvent.change(startInput, { target: { value: "2026-12-12" } });
        expect(screen.getByText("Період: 2026-12-12 — ...")).toBeInTheDocument();
        expect(screen.getByText("📈 Підсумок за обраний період:")).toBeInTheDocument();
        expect(screen.queryByText("uk:2026-12-10")).not.toBeInTheDocument();
        expect(screen.getByText("uk:2026-12-15")).toBeInTheDocument();

        fireEvent.change(endInput, { target: { value: "2026-12-14" } });
        expect(screen.getByText("Період: 2026-12-12 — 2026-12-14")).toBeInTheDocument();
        expect(screen.getByText("🔍 За вказаний період чи дату продажів не знайдено.")).toBeInTheDocument();

        fireEvent.change(singleDateInput, { target: { value: "2026-12-10" } });
        expect(screen.getByText("Дата: 2026-12-10")).toBeInTheDocument();
        expect(screen.getByText("📈 Підсумок за обрану дату:")).toBeInTheDocument();
        expect(screen.getByText("uk:2026-12-10")).toBeInTheDocument();

        const backdrop = container.querySelector(".fixed.inset-0.z-20") as HTMLElement;
        fireEvent.click(backdrop);
        expect(container.querySelector(".fixed.inset-0.z-20")).not.toBeInTheDocument();
    });

    it("handles usdRate equal to 0 and empty sale_date normalization", async () =>
    {
        vi.mocked(dressService.getSoldDressesByDate).mockResolvedValueOnce([
            {
                id: 1,
                series_id: 1,
                code: "101",
                title: "Вечірня",
                color: "білий",
                size: "M",
                is_sold: 1,
                sold_price: null,
                sale_date: "",
            } as any,
        ]);

        render(
            <TestWrapper
                days={[{ sale_date: "", total_count: 1, total_day_price: 1000 }]}
                usdRate={0}
            />
        );

        const dayBtn = screen.getByText("uk:").closest("button") as HTMLButtonElement;
        fireEvent.click(dayBtn);

        await waitFor(() =>
        {
            expect(screen.getByText("($0.0)")).toBeInTheDocument();
            expect(screen.getByText("($0.00)")).toBeInTheDocument();
        });
    });

    it("expands day folder, collapses it, and handles fetch error", async () =>
    {
        vi.mocked(dressService.getSoldDressesByDate)
            .mockResolvedValueOnce([
                {
                    id: 10,
                    series_id: 1,
                    code: "101",
                    title: "Вечірня",
                    color: "червоний",
                    size: "S",
                    is_sold: 1,
                    sold_price: 2000,
                    sale_date: "2026-12-10",
                } as any,
            ])
            .mockRejectedValueOnce(new Error("Fetch error"));

        render(<TestWrapper isEditMode={false} />);

        const dayBtn = screen.getByText("uk:2026-12-10").closest("button") as HTMLButtonElement;
        fireEvent.click(dayBtn);

        await waitFor(() =>
        {
            expect(screen.getByText("#10")).toBeInTheDocument();
            expect(screen.getByText("($50.0)")).toBeInTheDocument();
        });

        fireEvent.click(dayBtn);
        expect(screen.queryByText("#10")).not.toBeInTheDocument();

        const day2Btn = screen.getByText("uk:2026-12-15").closest("button") as HTMLButtonElement;
        fireEvent.click(day2Btn);

        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка завантаження суконь за день:", expect.any(Error));
        });
    });

    it("edits sold dress price in UAH and USD, validates input, cancels edit, and handles error", async () =>
    {
        const mockRefresh = vi.fn().mockResolvedValue(undefined);
        const soldDresses = [
            {
                id: 10,
                series_id: 1,
                code: "101",
                title: "Вечірня",
                color: "червоний",
                size: "S",
                is_sold: 1,
                sold_price: 2000,
                sale_date: "2026-12-10",
            } as any,
            {
                id: 11,
                series_id: 1,
                code: "101",
                title: "Вечірня",
                color: "синій",
                size: "M",
                is_sold: 1,
                sold_price: null,
                sale_date: "2026-12-10",
            } as any,
        ];

        vi.mocked(dressService.getSoldDressesByDate).mockResolvedValue(soldDresses);
        vi.mocked(dressService.updateSoldDressPrice)
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("Save failed"));

        render(<TestWrapper isEditMode={true} usdRate={40} onRefreshAll={mockRefresh} />);

        const dayBtn = screen.getByText("uk:2026-12-10").closest("button") as HTMLButtonElement;
        fireEvent.click(dayBtn);

        const editBtns = await screen.findAllByTitle("Редагувати ціну продажу");
        fireEvent.click(editBtns[1]);
        expect(screen.getByDisplayValue("0")).toBeInTheDocument();
        fireEvent.click(screen.getByText("Скасувати"));
        expect(screen.queryByText("💾 Ок")).not.toBeInTheDocument();

        fireEvent.click(screen.getAllByTitle("Редагувати ціну продажу")[0]);
        const priceInput = screen.getByDisplayValue("2000");

        fireEvent.change(priceInput, { target: { value: "-5" } });
        fireEvent.click(screen.getByText("💾 Ок"));
        expect(window.alert).toHaveBeenCalledWith("Будь ласка, введіть коректну ціну");

        fireEvent.change(priceInput, { target: { value: "2500" } });
        fireEvent.click(screen.getByText("UAH"));
        fireEvent.click(screen.getByText("💾 Ок"));

        await waitFor(() =>
        {
            expect(dressService.updateSoldDressPrice).toHaveBeenCalledWith(10, 2500);
            expect(mockRefresh).toHaveBeenCalledTimes(1);
        });

        fireEvent.click(dayBtn);
        const editBtns2 = await screen.findAllByTitle("Редагувати ціну продажу");
        fireEvent.click(editBtns2[0]);

        fireEvent.click(screen.getByText("USD"));
        fireEvent.change(screen.getByDisplayValue("2000"), { target: { value: "50.5" } });
        fireEvent.click(screen.getByText("💾 Ок"));

        await waitFor(() =>
        {
            expect(dressService.updateSoldDressPrice).toHaveBeenCalledWith(10, 2020);
            expect(mockRefresh).toHaveBeenCalledTimes(2);
        });

        fireEvent.click(dayBtn);
        const editBtns3 = await screen.findAllByTitle("Редагувати ціну продажу");
        fireEvent.click(editBtns3[0]);
        fireEvent.click(screen.getByText("💾 Ок"));

        await waitFor(() =>
        {
            expect(window.alert).toHaveBeenCalledWith("Не вдалося зберегти зміни в базі даних");
        });
    });

    it("cancels dress sale: aborted confirm, success, and error", async () =>
    {
        const mockRefresh = vi.fn().mockResolvedValue(undefined);
        vi.mocked(dressService.getSoldDressesByDate).mockResolvedValue([
            {
                id: 10,
                series_id: 1,
                code: "101",
                title: "Вечірня",
                color: "червоний",
                size: "S",
                is_sold: 1,
                sold_price: 2000,
                sale_date: "2026-12-10",
            } as any,
        ]);
        vi.mocked(dressService.updateDressSaleStatus)
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("Cancel failed"));

        render(<TestWrapper isEditMode={true} onRefreshAll={mockRefresh} />);

        const dayBtn = screen.getByText("uk:2026-12-10").closest("button") as HTMLButtonElement;
        fireEvent.click(dayBtn);

        const cancelBtn = await screen.findByTitle("Скасувати продаж (повернути на склад)");

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(cancelBtn);
        expect(dressService.updateDressSaleStatus).not.toHaveBeenCalled();

        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(cancelBtn);

        await waitFor(() =>
        {
            expect(dressService.updateDressSaleStatus).toHaveBeenCalledWith(10, 0, null, null);
            expect(mockRefresh).toHaveBeenCalledTimes(1);
        });

        fireEvent.click(dayBtn);
        const cancelBtn2 = await screen.findByTitle("Скасувати продаж (повернути на склад)");
        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(cancelBtn2);

        await waitFor(() =>
        {
            expect(window.alert).toHaveBeenCalledWith("Не вдалося повернути товар в продаж");
        });
    });

});