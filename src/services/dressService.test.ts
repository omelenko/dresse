import { describe, it, expect, vi, beforeEach } from "vitest";
import { dressService } from "./dressService";
import * as dbModule from "./database";

describe("dressService", () =>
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

    it("getInventoryGroups returns grouped inventory", async () =>
    {
        const expected = [{ series_id: 1, code: "101", title: "Вечірня", price: 50, first_added: "2026-01-01", total_count: 3 }];
        mockSelect.mockResolvedValue(expected);

        const result = await dressService.getInventoryGroups();

        expect(result).toEqual(expected);
        expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining("WHERE d.is_sold = 0"));
    });

    it("getDressesBySeriesCode returns unsold dresses for code", async () =>
    {
        const expected = [{ id: 10, color: "червоний", size: "M" }];
        mockSelect.mockResolvedValue(expected);

        const result = await dressService.getDressesBySeriesCode("101");

        expect(result).toEqual(expected);
        expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining("WHERE s.code = ?"), ["101"]);
    });

    it("getSalesDaysSummary returns aggregated sales by date", async () =>
    {
        const expected = [{ sale_date: "2026-12-18", total_count: 2, total_day_price: 5000 }];
        mockSelect.mockResolvedValue(expected);

        const result = await dressService.getSalesDaysSummary();

        expect(result).toEqual(expected);
        expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining("GROUP BY d.sale_date"));
    });

    it("getSoldDressesByDate returns sold dresses for specific date", async () =>
    {
        const expected = [{ id: 5, code: "101", title: "Вечірня", color: "синій", size: "S", sold_price: 2500, sale_date: "2026-12-18" }];
        mockSelect.mockResolvedValue(expected);

        const result = await dressService.getSoldDressesByDate("2026-12-18");

        expect(result).toEqual(expected);
        expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining("AND d.sale_date = ?"), ["2026-12-18"]);
    });

    it("updateDressSaleStatus updates sale fields", async () =>
    {
        await dressService.updateDressSaleStatus(7, 1, 3200, "2026-12-18");

        expect(mockExecute).toHaveBeenCalledWith(
            "UPDATE dresses SET is_sold = ?, sold_price = ?, sale_date = ? WHERE id = ?",
            [1, 3200, "2026-12-18", 7]
        );
    });

    it("updateSoldDressPrice updates sold price", async () =>
    {
        await dressService.updateSoldDressPrice(7, 3500);

        expect(mockExecute).toHaveBeenCalledWith(
            "UPDATE dresses SET sold_price = ? WHERE id = ?",
            [3500, 7]
        );
    });

    it("deleteDress deletes dress by id", async () =>
    {
        await dressService.deleteDress(7);

        expect(mockExecute).toHaveBeenCalledWith(
            "DELETE FROM dresses WHERE id = ?",
            [7]
        );
    });

    it("findNextAvailableDress returns id without excludeIds", async () =>
    {
        mockSelect.mockResolvedValue([{ id: 42 }]);

        const result = await dressService.findNextAvailableDress("101", "чорний", "L");

        expect(result).toBe(42);
        expect(mockSelect).toHaveBeenCalledWith(
            expect.not.stringContaining("NOT IN"),
            ["101", "чорний", "L"]
        );
    });

    it("findNextAvailableDress appends NOT IN when excludeIds provided and returns null if empty", async () =>
    {
        mockSelect.mockResolvedValue([]);

        const result = await dressService.findNextAvailableDress("101", "чорний", "L", [1, 2]);

        expect(result).toBeNull();
        expect(mockSelect).toHaveBeenCalledWith(
            expect.stringContaining("AND d.id NOT IN (1,2)"),
            ["101", "чорний", "L"]
        );
    });

    it("executeBulkSale updates all items in list", async () =>
    {
        const items = [
            { id: 1, finalPriceInUah: 2000 },
            { id: 2, finalPriceInUah: 2500 },
        ];

        await dressService.executeBulkSale(items, "2026-12-18");

        expect(mockExecute).toHaveBeenCalledTimes(2);
        expect(mockExecute).toHaveBeenNthCalledWith(
            1,
            "UPDATE dresses SET is_sold = 1, sold_price = ?, sale_date = ? WHERE id = ?",
            [2000, "2026-12-18", 1]
        );
        expect(mockExecute).toHaveBeenNthCalledWith(
            2,
            "UPDATE dresses SET is_sold = 1, sold_price = ?, sale_date = ? WHERE id = ?",
            [2500, "2026-12-18", 2]
        );
    });
});