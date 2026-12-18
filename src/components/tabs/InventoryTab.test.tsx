import { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { InventoryTab } from "./InventoryTab";
import { InventoryGroup } from "../../types";
import { dressService } from "../../services/dressService.ts";
import { seriesService } from "../../services/seriesService.ts";
import { LanguageProvider } from "../../i18n/LanguageContext";

vi.mock("../../services/dressService.ts", () => ({
    dressService: {
        getDressesBySeriesCode: vi.fn(),
        deleteDress: vi.fn(),
    },
}));

vi.mock("../../services/seriesService.ts", () => ({
    seriesService: {
        updateSeries: vi.fn(),
        deleteSeriesCompletely: vi.fn(),
    },
}));

vi.mock("../../utils/colors.ts", () => ({
    getColorStyle: vi.fn(() => ({ bg: "#ff0000", text: "#ffffff" })),
    getColorLabel: vi.fn((c: string) => c),
}));

vi.mock("../../utils/formatters.ts", () => ({
    formatDateUk: vi.fn((date: string) => `uk:${date}`),
}));

const initialGroups: InventoryGroup[] = [
    {
        series_id: 1,
        code: "101",
        title: "Вечірня",
        price: 50,
        first_added: "2026-12-01",
        total_count: 3,
    },
    {
        series_id: 2,
        code: "202",
        title: "Коктейльна",
        price: 70,
        first_added: "2026-12-05",
        total_count: 0,
    },
];

function TestWrapper({
                         groups = initialGroups,
                         isEditMode = false,
                         onRefreshAll = vi.fn().mockResolvedValue(undefined),
                     }: {
    groups?: InventoryGroup[];
    isEditMode?: boolean;
    onRefreshAll?: () => Promise<void>;
})
{
    const [inventoryGroups, setInventoryGroups] = useState<InventoryGroup[]>(groups);
    return (
        <LanguageProvider>
            <InventoryTab
                inventoryGroups={inventoryGroups}
                setInventoryGroups={setInventoryGroups}
                isEditMode={isEditMode}
                onRefreshAll={onRefreshAll}
            />
        </LanguageProvider>
    );
}

describe("InventoryTab", () =>
{
    beforeEach(() =>
    {
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(window, "confirm").mockReturnValue(true);
    });

    it("renders empty state when inventoryGroups is empty", () =>
    {
        render(<TestWrapper groups={[]} />);
        expect(screen.getByText("Склад порожній. Немає товарів у наявності.")).toBeInTheDocument();
    });

    it("filters by code and date, updates analytics, and clears filters", () =>
    {
        const { container } = render(<TestWrapper />);

        expect(screen.getByText("3")).toBeInTheDocument();

        const codeInput = screen.getByPlaceholderText("🔍 Пошук за кодом серії");
        fireEvent.change(codeInput, { target: { value: "ab101cd" } });
        expect(codeInput).toHaveValue("101");
        expect(screen.getByText("(з 3)")).toBeInTheDocument();
        expect(screen.queryByText(/Серія 202/)).not.toBeInTheDocument();

        const dateInput = container.querySelector('input[type="date"]') as HTMLInputElement;
        fireEvent.change(dateInput, { target: { value: "2026-12-05" } });
        expect(screen.queryByText(/Серія 101/)).not.toBeInTheDocument();

        fireEvent.click(screen.getByText("❌"));
        expect(codeInput).toHaveValue("");
        expect(dateInput).toHaveValue("");
        expect(screen.getByText(/Серія 101/)).toBeInTheDocument();
        expect(screen.getByText(/Серія 202/)).toBeInTheDocument();
    });

    it("expands folder, groups dresses by color, collapses folder, and handles empty/error states", async () =>
    {
        vi.mocked(dressService.getDressesBySeriesCode)
            .mockResolvedValueOnce([
                { id: 10, color: "червоний", size: "S" },
                { id: 11, color: "червоний", size: "M" },
                { id: 12, color: "синій", size: "L" },
            ])
            .mockResolvedValueOnce([])
            .mockRejectedValueOnce(new Error("Load failed"));

        render(<TestWrapper isEditMode={false} />);

        const folder101 = screen.getByText(/Серія 101/).closest("button") as HTMLButtonElement;
        fireEvent.click(folder101);

        await waitFor(() =>
        {
            expect(screen.getByText("червоний")).toBeInTheDocument();
            expect(screen.getByText("синій")).toBeInTheDocument();
            expect(screen.getByText("S")).toBeInTheDocument();
            expect(screen.getByText("M")).toBeInTheDocument();
            expect(screen.getByText("L")).toBeInTheDocument();
        });

        fireEvent.click(folder101);
        expect(screen.queryByText("червоний")).not.toBeInTheDocument();

        const folder202 = screen.getByText(/Серія 202/).closest("button") as HTMLButtonElement;
        fireEvent.click(folder202);

        await waitFor(() =>
        {
            expect(screen.getByText("Усі сукні цієї серії продано")).toBeInTheDocument();
        });

        fireEvent.click(folder101);
        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalled();
        });
    });

    it("handles inline series editing: validation, cancel, save success, and save error", async () =>
    {
        const mockRefresh = vi.fn().mockResolvedValue(undefined);
        vi.mocked(seriesService.updateSeries)
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("Update failed"));

        render(<TestWrapper isEditMode={true} onRefreshAll={mockRefresh} />);

        const editButtons = screen.getAllByText("✏️ Редагувати");
        fireEvent.click(editButtons[0]);

        fireEvent.click(screen.getByText("Скасувати"));
        expect(screen.queryByPlaceholderText("Код")).not.toBeInTheDocument();

        fireEvent.click(screen.getAllByText("✏️ Редагувати")[0]);

        const codeInput = screen.getByPlaceholderText("Код");
        const titleInput = screen.getByPlaceholderText("Модель/Нотатка");
        const priceInput = screen.getByPlaceholderText("Ціна пачки $");

        fireEvent.change(codeInput, { target: { value: "   " } });
        fireEvent.click(screen.getByText("💾 Зберегти"));
        expect(seriesService.updateSeries).not.toHaveBeenCalled();

        fireEvent.change(codeInput, { target: { value: "105" } });
        fireEvent.change(titleInput, { target: { value: "Оновлена" } });
        fireEvent.change(priceInput, { target: { value: "0" } });
        fireEvent.click(screen.getByText("💾 Зберегти"));
        expect(seriesService.updateSeries).not.toHaveBeenCalled();

        fireEvent.change(priceInput, { target: { value: "65.5" } });
        fireEvent.click(screen.getByText("💾 Зберегти"));

        await waitFor(() =>
        {
            expect(seriesService.updateSeries).toHaveBeenCalledWith(1, "105", "Оновлена", 65.5);
            expect(mockRefresh).toHaveBeenCalledTimes(1);
        });

        fireEvent.click(screen.getAllByText("✏️ Редагувати")[0]);
        fireEvent.click(screen.getByText("💾 Зберегти"));

        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка редагування серії:", expect.any(Error));
        });
    });

    it("handles series deletion: cancelled confirm, success, and error", async () =>
    {
        const mockRefresh = vi.fn().mockResolvedValue(undefined);
        vi.mocked(seriesService.deleteSeriesCompletely)
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("Delete series failed"));

        render(<TestWrapper isEditMode={true} onRefreshAll={mockRefresh} />);

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(screen.getAllByText("🗑️ Видалити серію")[0]);
        expect(seriesService.deleteSeriesCompletely).not.toHaveBeenCalled();

        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(screen.getAllByText("🗑️ Видалити серію")[0]);

        await waitFor(() =>
        {
            expect(seriesService.deleteSeriesCompletely).toHaveBeenCalledWith(1);
            expect(mockRefresh).toHaveBeenCalledTimes(1);
        });

        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(screen.getAllByText("🗑️ Видалити серію")[0]);

        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка видалення серії:", expect.any(Error));
        });
    });

    it("handles single dress deletion in edit mode: cancelled confirm, success, and error", async () =>
    {
        const mockRefresh = vi.fn().mockResolvedValue(undefined);
        vi.mocked(dressService.getDressesBySeriesCode)
            .mockResolvedValueOnce([{ id: 10, color: "червоний", size: "M" }])
            .mockResolvedValueOnce([]);
        vi.mocked(dressService.deleteDress)
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("Delete dress failed"));

        render(<TestWrapper isEditMode={true} onRefreshAll={mockRefresh} />);

        const folder101 = screen.getByText(/Серія 101/).closest("button") as HTMLButtonElement;
        fireEvent.click(folder101);

        const dressBtn = await screen.findByTitle("Натисніть, щоб видалити цю сукню зі складу");

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(dressBtn);
        expect(dressService.deleteDress).not.toHaveBeenCalled();

        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(dressBtn);

        await waitFor(() =>
        {
            expect(dressService.deleteDress).toHaveBeenCalledWith(10);
            expect(mockRefresh).toHaveBeenCalledTimes(1);
            expect(screen.getByText("Усі сукні цієї серії продано")).toBeInTheDocument();
        });

        vi.mocked(dressService.getDressesBySeriesCode).mockResolvedValueOnce([
            { id: 20, color: "білий", size: "S" },
        ]);
        const folder202 = screen.getByText(/Серія 202/).closest("button") as HTMLButtonElement;
        fireEvent.click(folder202);

        const dressBtn2 = await screen.findByTitle("Натисніть, щоб видалити цю сукню зі складу");
        vi.mocked(window.confirm).mockReturnValueOnce(true);
        fireEvent.click(dressBtn2);

        await waitFor(() =>
        {
            expect(console.error).toHaveBeenCalledWith("Помилка видалення сукні:", expect.any(Error));
        });
    });
});