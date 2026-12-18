import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AddSupplyTab } from "./AddSupplyTab";
import { seriesService } from "../../services/seriesService.ts";
import { LanguageProvider } from "../../i18n/LanguageContext";


vi.mock("../../services/seriesService.ts", () => ({
    seriesService: {
        saveBatchSupply: vi.fn(),
    },
}));

vi.mock("../../utils/colors.ts", () => ({
    SUPPORTED_COLORS: ["червоний", "синій", "білий"],
    getColorStyle: vi.fn(() => ({ bg: "#ff0000" })),
    getColorLabel: vi.fn((c: string) => c),
}));

describe("AddSupplyTab", () =>
{
    const mockSetMessage = vi.fn();
    const mockOnRefreshAll = vi.fn();

    beforeEach(() =>
    {
        localStorage.clear()
        vi.clearAllMocks();
        mockOnRefreshAll.mockResolvedValue(undefined);
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("renders success and error message banners", () =>
    {
        const { rerender } = render(
            <LanguageProvider>
                <AddSupplyTab
                    message={{ text: "Збережено!", type: "success" }}
                    setMessage={mockSetMessage}
                    onRefreshAll={mockOnRefreshAll}
                />
            </LanguageProvider>
        );

        const successBanner = screen.getByText("Збережено!");
        expect(successBanner).toBeInTheDocument();
        expect(successBanner.className).toContain("emerald");

        rerender(
            <LanguageProvider>
                <AddSupplyTab
                    message={{ text: "Помилка!", type: "error" }}
                    setMessage={mockSetMessage}
                    onRefreshAll={mockOnRefreshAll}
                />
            </LanguageProvider>
        );

        const errorBanner = screen.getByText("Помилка!");
        expect(errorBanner).toBeInTheDocument();
        expect(errorBanner.className).toContain("rose");
    });

    it("validates empty series code and empty dress list on save", async () =>
    {
        render(
            <LanguageProvider>
                <AddSupplyTab
                    message={{ text: "", type: "" }}
                    setMessage={mockSetMessage}
                    onRefreshAll={mockOnRefreshAll}
                />
            </LanguageProvider>
        );

        fireEvent.click(screen.getByText("Зберегти поставку в базу"));
        expect(mockSetMessage).toHaveBeenCalledWith({
            text: "Заповніть серію!",
            type: "error",
        });

        const codeInput = screen.getByPlaceholderText("Наприклад: 4512");
        fireEvent.change(codeInput, { target: { value: "ab4512cd" } });
        expect(codeInput).toHaveValue("4512");

        fireEvent.click(screen.getByText("Зберегти поставку в базу"));
        expect(mockSetMessage).toHaveBeenCalledWith({
            text: "Додайте хоча б одне плаття!",
            type: "error",
        });
    });

    it("handles color suggestions dropdown, filtering, selection, empty state, and backdrop close", () =>
    {
        const { container } = render(
            <LanguageProvider>
                <AddSupplyTab
                    message={{ text: "", type: "" }}
                    setMessage={mockSetMessage}
                    onRefreshAll={mockOnRefreshAll}
                />
            </LanguageProvider>
        );

        const colorInput = screen.getByPlaceholderText("Червоний");
        fireEvent.focus(colorInput);

        expect(screen.getByText("червоний")).toBeInTheDocument();
        expect(screen.getByText("синій")).toBeInTheDocument();
        expect(screen.getByText("білий")).toBeInTheDocument();

        fireEvent.change(colorInput, { target: { value: "неіснуючий" } });
        expect(
            screen.getByText("Колір без індивідуального стилю (буде створено)...")
        ).toBeInTheDocument();

        fireEvent.change(colorInput, { target: { value: "син" } });
        const blueOption = screen.getByText("синій");
        fireEvent.click(blueOption);
        expect(colorInput).toHaveValue("синій");
        expect(screen.queryByText("червоний")).not.toBeInTheDocument();

        fireEvent.focus(colorInput);
        const backdrop = container.querySelector(".fixed.inset-0.z-10") as HTMLElement;
        expect(backdrop).toBeInTheDocument();
        fireEvent.click(backdrop);
        expect(container.querySelector(".fixed.inset-0.z-10")).not.toBeInTheDocument();
    });

    it("adds, locks/unlocks fields, ignores empty submit, and removes dresses", () =>
    {
        render(
            <LanguageProvider>
                <AddSupplyTab
                    message={{ text: "", type: "" }}
                    setMessage={mockSetMessage}
                    onRefreshAll={mockOnRefreshAll}
                />
            </LanguageProvider>
        );

        const colorInput = screen.getByPlaceholderText("Червоний");
        const sizeInput = screen.getByPlaceholderText("M");
        const addBtn = screen.getByText("+ Додати варіант сукні");

        fireEvent.click(addBtn);
        expect(screen.getByText("Список порожній.")).toBeInTheDocument();

        fireEvent.change(colorInput, { target: { value: "  Червоний " } });
        fireEvent.change(sizeInput, { target: { value: " s " } });
        fireEvent.click(addBtn);

        expect(screen.getByText("Суконь у поставці: 1")).toBeInTheDocument();
        expect(colorInput).toHaveValue("  Червоний ");
        expect(sizeInput).toHaveValue("");

        const lockButtons = screen.getAllByRole("button", { name: /[🔒🔓]/ });
        fireEvent.click(lockButtons[0]);
        fireEvent.click(lockButtons[1]);

        fireEvent.change(colorInput, { target: { value: "Синій" } });
        fireEvent.change(sizeInput, { target: { value: "m" } });
        fireEvent.click(addBtn);

        expect(screen.getByText("Суконь у поставці: 2")).toBeInTheDocument();
        expect(colorInput).toHaveValue("");
        expect(sizeInput).toHaveValue("m");

        const deleteButtons = screen.getAllByText("Видалити");
        fireEvent.click(deleteButtons[0]);
        expect(screen.getByText("Суконь у поставці: 1")).toBeInTheDocument();
    });

    it("saves batch supply successfully and resets form", async () =>
    {
        vi.mocked(seriesService.saveBatchSupply).mockResolvedValue(1);

        render(
            <LanguageProvider>
                <AddSupplyTab
                    message={{ text: "", type: "" }}
                    setMessage={mockSetMessage}
                    onRefreshAll={mockOnRefreshAll}
                />
            </LanguageProvider>
        );

        const codeInput = screen.getByPlaceholderText("Наприклад: 4512");
        const priceInput = screen.getByPlaceholderText("0.00");
        const titleInput = screen.getByPlaceholderText("Наприклад: Вечірня сукня");
        const colorInput = screen.getByPlaceholderText("Червоний");
        const sizeInput = screen.getByPlaceholderText("M");

        fireEvent.change(codeInput, { target: { value: "4512" } });
        fireEvent.change(priceInput, { target: { value: "55" } });
        fireEvent.change(titleInput, { target: { value: "Вечірня" } });
        fireEvent.change(colorInput, { target: { value: "Білий" } });
        fireEvent.change(sizeInput, { target: { value: "m" } });
        fireEvent.click(screen.getByText("+ Додати варіант сукні"));

        fireEvent.click(screen.getByText("Зберегти поставку в базу"));

        await waitFor(() =>
        {
            expect(seriesService.saveBatchSupply).toHaveBeenCalledWith(
                "4512",
                "Вечірня",
                "55",
                [{ color: "білий", size: "M" }]
            );
        });

        expect(mockSetMessage).toHaveBeenCalledWith({
            text: "Успішно збережено сукні серії 4512 (1 шт.)!",
            type: "success",
        });
        expect(mockOnRefreshAll).toHaveBeenCalledTimes(1);
        expect(codeInput).toHaveValue("");
        expect(priceInput).toHaveValue(null);
        expect(titleInput).toHaveValue("");
        expect(screen.getByText("Список порожній.")).toBeInTheDocument();
    });

    it("handles saveBatchSupply error", async () =>
    {
        vi.mocked(seriesService.saveBatchSupply).mockRejectedValue(new Error("DB failed"));

        render(
            <LanguageProvider>
                <AddSupplyTab
                    message={{ text: "", type: "" }}
                    setMessage={mockSetMessage}
                    onRefreshAll={mockOnRefreshAll}
                />
            </LanguageProvider>
        );

        fireEvent.change(screen.getByPlaceholderText("Наприклад: 4512"), { target: { value: "4512" } });
        fireEvent.change(screen.getByPlaceholderText("Червоний"), { target: { value: "Білий" } });
        fireEvent.change(screen.getByPlaceholderText("M"), { target: { value: "L" } });
        fireEvent.click(screen.getByText("+ Додати варіант сукні"));

        fireEvent.click(screen.getByText("Зберегти поставку в базу"));

        await waitFor(() =>
        {
            expect(mockSetMessage).toHaveBeenCalledWith({
                text: "Помилка: Error: DB failed",
                type: "error",
            });
        });

        expect(console.error).toHaveBeenCalled();
        expect(mockOnRefreshAll).not.toHaveBeenCalled();
    });
});