import { describe, it, expect, vi, beforeEach } from "vitest";
import Database from "@tauri-apps/plugin-sql";

describe("database", () =>
{
    const mockExecute = vi.fn();

    beforeEach(() =>
    {
        vi.resetModules();
        vi.clearAllMocks();
        mockExecute.mockResolvedValue({ rowsAffected: 0 });
        vi.mocked(Database.load).mockResolvedValue({
            execute: mockExecute,
            select: vi.fn(),
        } as unknown as Database);
    });

    it("loads sqlite database, creates tables once and caches instance", async () =>
    {
        const { getDatabase } = await import("./database");

        const db1 = await getDatabase();
        const db2 = await getDatabase();

        expect(Database.load).toHaveBeenCalledTimes(1);
        expect(Database.load).toHaveBeenCalledWith("sqlite:dresses.db");
        expect(mockExecute).toHaveBeenCalledTimes(3);
        expect(db1).toBe(db2);
    });

    it("runs ALTER TABLE migrations in initDatabase", async () =>
    {
        const { initDatabase } = await import("./database");

        await initDatabase();

        expect(mockExecute).toHaveBeenCalledWith(
            "ALTER TABLE dresses ADD COLUMN sold_price REAL DEFAULT NULL"
        );
        expect(mockExecute).toHaveBeenCalledWith(
            "ALTER TABLE dresses ADD COLUMN sale_date TEXT DEFAULT NULL"
        );
    });

    it("ignores errors when columns already exist in initDatabase", async () =>
    {
        const { getDatabase, initDatabase } = await import("./database");

        await getDatabase();
        mockExecute.mockRejectedValue(new Error("duplicate column name"));

        await expect(initDatabase()).resolves.toBeUndefined();
    });
});