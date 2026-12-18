import { describe, it, expect, vi, beforeEach } from "vitest";
import { seriesService } from "./seriesService";
import * as dbModule from "./database";

describe("seriesService", () =>
{
    const mockSelect = vi.fn();
    const mockExecute = vi.fn();

    beforeEach(() =>
    {
        vi.clearAllMocks();
        vi.spyOn(dbModule, "getDatabase").mockResolvedValue({
            select: mockSelect,
            execute: mockExecute,
        } as any);
    });

    it("getSeriesCodesByStatus maps returned codes", async () =>
    {
        mockSelect.mockResolvedValue([{ code: "101" }, { code: "202" }]);

        const result = await seriesService.getSeriesCodesByStatus(0);

        expect(result).toEqual(["101", "202"]);
        expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining("WHERE d.is_sold = ?"), [0]);
    });

    it("getColorsBySeries maps returned colors", async () =>
    {
        mockSelect.mockResolvedValue([{ color: "білий" }, { color: "чорний" }]);

        const result = await seriesService.getColorsBySeries("101", 0);

        expect(result).toEqual(["білий", "чорний"]);
        expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining("WHERE s.code = ? AND d.is_sold = ?"), ["101", 0]);
    });

    it("getSizesBySeriesAndColor maps returned sizes", async () =>
    {
        mockSelect.mockResolvedValue([{ size: "S" }, { size: "M" }]);

        const result = await seriesService.getSizesBySeriesAndColor("101", "білий", 0);

        expect(result).toEqual(["S", "M"]);
        expect(mockSelect).toHaveBeenCalledWith(
            expect.stringContaining("WHERE s.code = ? AND d.color = ? AND d.is_sold = ?"),
            ["101", "білий", 0]
        );
    });

    it("findDress normalizes color/size and returns dress when found", async () =>
    {
        const dress = { id: 1, code: "101", color: "білий", size: "M" };
        mockSelect.mockResolvedValue([dress]);

        const result = await seriesService.findDress("101", "БІЛИЙ", "m", 0);

        expect(result).toEqual(dress);
        expect(mockSelect).toHaveBeenCalledWith(
            expect.stringContaining("LIMIT 1"),
            ["101", "101", "білий", "M", 0]
        );
    });

    it("findDress returns null when nothing found", async () =>
    {
        mockSelect.mockResolvedValue([]);

        const result = await seriesService.findDress("999", "синій", "XL", 0);

        expect(result).toBeNull();
    });

    it("saveBatchSupply updates existing series with new price and title", async () =>
    {
        mockSelect.mockResolvedValue([{ id: 5, price: 40, title: "Стара" }]);

        const id = await seriesService.saveBatchSupply(" 101 ", " Нова ", "55.5", [
            { color: " Червоний ", size: " s " },
        ]);

        expect(id).toBe(5);
        expect(mockExecute).toHaveBeenCalledWith(
            "UPDATE series SET price = ?, title = ? WHERE id = ?",
            [55.5, "Нова", 5]
        );
        expect(mockExecute).toHaveBeenCalledWith(
            "INSERT INTO dresses (series_id, color, size, is_sold) VALUES (?, ?, ?, 0)",
            [5, "червоний", "S"]
        );
    });

    it("saveBatchSupply keeps existing price and title when empty values passed", async () =>
    {
        mockSelect.mockResolvedValue([{ id: 5, price: 40, title: "Стара" }]);

        const id = await seriesService.saveBatchSupply("101", "   ", "", []);

        expect(id).toBe(5);
        expect(mockExecute).toHaveBeenCalledWith(
            "UPDATE series SET price = ?, title = ? WHERE id = ?",
            [40, "Стара", 5]
        );
    });

    it("saveBatchSupply throws when creating new series with invalid price", async () =>
    {
        mockSelect.mockResolvedValue([]);

        await expect(seriesService.saveBatchSupply("202", "Нова", "", []))
            .rejects.toThrow("Для нової серії обов'язково вкажіть ціну закупки в доларах!");

        await expect(seriesService.saveBatchSupply("202", "Нова", "0", []))
            .rejects.toThrow("Для нової серії обов'язково вкажіть ціну закупки в доларах!");
    });

    it("saveBatchSupply creates new batch, series with default title, and dresses", async () =>
    {
        mockSelect.mockResolvedValue([]);
        mockExecute
            .mockResolvedValueOnce({ lastInsertId: 10 })
            .mockResolvedValueOnce({ lastInsertId: 20 })
            .mockResolvedValueOnce({ rowsAffected: 1 });

        const id = await seriesService.saveBatchSupply(" 202 ", "   ", "60", [
            { color: "Синій", size: "m" },
        ]);

        expect(id).toBe(20);
        expect(mockExecute).toHaveBeenNthCalledWith(
            1,
            "INSERT INTO batches (delivery_date, supplier) VALUES (?, ?)",
            [expect.any(String), "Основна поставка"]
        );
        expect(mockExecute).toHaveBeenNthCalledWith(
            2,
            "INSERT INTO series (code, title, price, batch_id) VALUES (?, ?, ?, ?)",
            ["202", "Без назви", 60, 10]
        );
        expect(mockExecute).toHaveBeenNthCalledWith(
            3,
            "INSERT INTO dresses (series_id, color, size, is_sold) VALUES (?, ?, ?, 0)",
            [20, "синій", "M"]
        );
    });

    it("saveBatchSupply creates new series with provided title", async () =>
    {
        mockSelect.mockResolvedValue([]);
        mockExecute
            .mockResolvedValueOnce({ lastInsertId: 11 })
            .mockResolvedValueOnce({ lastInsertId: 21 });

        const id = await seriesService.saveBatchSupply("303", " Коктейльна ", "70", []);

        expect(id).toBe(21);
        expect(mockExecute).toHaveBeenNthCalledWith(
            2,
            "INSERT INTO series (code, title, price, batch_id) VALUES (?, ?, ?, ?)",
            ["303", "Коктейльна", 70, 11]
        );
    });

    it("updateSeries trims values and falls back to default title", async () =>
    {
        await seriesService.updateSeries(3, " 105 ", "Весільна", 120);
        expect(mockExecute).toHaveBeenCalledWith(
            "UPDATE series SET code = ?, title = ?, price = ? WHERE id = ?",
            ["105", "Весільна", 120, 3]
        );

        await seriesService.updateSeries(3, "105", "   ", 120);
        expect(mockExecute).toHaveBeenCalledWith(
            "UPDATE series SET code = ?, title = ?, price = ? WHERE id = ?",
            ["105", "Без назви", 120, 3]
        );
    });

    it("deleteSeriesCompletely deletes series when no sold dresses remain", async () =>
    {
        mockSelect.mockResolvedValue([]);

        await seriesService.deleteSeriesCompletely(8);

        expect(mockExecute).toHaveBeenCalledWith("DELETE FROM dresses WHERE series_id = ? AND is_sold = 0", [8]);
        expect(mockExecute).toHaveBeenCalledWith("DELETE FROM series WHERE id = ?", [8]);
    });

    it("deleteSeriesCompletely keeps series when sold dresses exist", async () =>
    {
        mockSelect.mockResolvedValue([{ id: 99 }]);

        await seriesService.deleteSeriesCompletely(8);

        expect(mockExecute).toHaveBeenCalledTimes(1);
        expect(mockExecute).toHaveBeenCalledWith("DELETE FROM dresses WHERE series_id = ? AND is_sold = 0", [8]);
    });
});