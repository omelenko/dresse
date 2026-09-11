// src/services/seriesService.ts
import { getDatabase } from "./database.ts";
import { Dress, NewDressItem } from "../types";

export const seriesService =
    {
    // 1. Отримання списку доступних серій за статусом (наявність / продано)
    async getSeriesCodesByStatus(status: number): Promise<string[]>
    {
        const db = await getDatabase();
        const res = await db.select<{ code: string }[]>(`
            SELECT DISTINCT s.code 
            FROM series s
            JOIN dresses d ON d.series_id = s.id
            WHERE d.is_sold = ?
            ORDER BY s.code 
            `,
            [status]
        );
        return res.map(s => s.code);
    },

    // 2. Отримання доступних кольорів для обраної серії
    async getColorsBySeries(code: string, status: number): Promise<string[]>
    {
        const db = await getDatabase();
        const res = await db.select<{ color: string }[]>(`
        SELECT DISTINCT d.color
        FROM dresses d
        JOIN series s ON d.series_id = s.id
        WHERE s.code = ? AND d.is_sold = ?
        `,
            [code, status]
        );
        return res.map(c => c.color);
    },

    // 3. Отримання доступних розмірів для обраної серії та кольору
    async getSizesBySeriesAndColor(code: string, color: string, status: number): Promise<string[]>
    {
        const db = await getDatabase();
        const res = await db.select<{ size: string }[]>(`
        SELECT DISTINCT d.size
        FROM dresses d
        JOIN series s ON d.series_id = s.id
        WHERE s.code = ? AND d.color = ? AND d.is_sold = ?
        `,
            [code, color, status]
        );
        return res.map(s => s.size);
    },

    // 4. Пошук одиниці сукні за фільтрами пошуку
    async findDress(code: string, color: string, size: string, status: number): Promise<Dress | null>
    {
        const db = await getDatabase();
        const query = `
        SELECT d.*, s.code, s.price, s.title,
             COUNT(*) OVER() as total_count
        FROM dresses d
        JOIN series s ON d.series_id = s.id
        WHERE (s.code = ? OR CAST(s.code AS TEXT) = ?)
        AND d.color = ?
        AND d.size = ?
        AND d.is_sold = ?
        LIMIT 1
    `;
        const res = await db.select<Dress[]>(query, [
            code,
            code,
            color.toLowerCase(),
            size.toUpperCase(),
            status
        ]);
        return res.length > 0 ? res[0] : null;
    },

    // 5. Збереження нової поставки (серія + список суконь)
    async saveBatchSupply(
        code: string,
        title: string,
        priceStr: string,
        items: NewDressItem[]
    ): Promise<number>
    {
        const db = await getDatabase();
        const cleanCode = code.trim();
        let seriesId: number;

        const existingSeries = await db.select<{ id: number; price: number; title: string }[]>(
            "SELECT id, price, title FROM series WHERE code = ? OR CAST(code AS TEXT) = ? LIMIT 1",
            [cleanCode, cleanCode]
        );

        if (existingSeries.length > 0)
        {
            seriesId = existingSeries[0].id;
            const finalPrice = priceStr ? parseFloat(priceStr) : existingSeries[0].price;
            const finalTitle = title.trim() ? title.trim() : existingSeries[0].title;

            await db.execute(
                "UPDATE series SET price = ?, title = ? WHERE id = ?",
                [finalPrice, finalTitle, seriesId]
            );
        }
        else
        {
            const parsedPrice = parseFloat(priceStr);
            if (!priceStr || parsedPrice <= 0) {
                throw new Error("Для нової серії обов'язково вкажіть ціну закупки в доларах!");
            }
            const today = new Date().toISOString().split("T")[0];
            const batchResult = await db.execute(
                "INSERT INTO batches (delivery_date, supplier) VALUES (?, ?)",
                [today, "Основна поставка"]
            );
            const batchId = batchResult.lastInsertId;

            const seriesResult = await db.execute(
                "INSERT INTO series (code, title, price, batch_id) VALUES (?, ?, ?, ?)",
                [cleanCode, title.trim() || "Без назви", parsedPrice, batchId]
            );
            seriesId = seriesResult.lastInsertId!;
        }

        for (const item of items) {
            await db.execute(
                "INSERT INTO dresses (series_id, color, size, is_sold) VALUES (?, ?, ?, 0)",
                [seriesId, item.color.trim().toLowerCase(), item.size.trim().toUpperCase()]
            );
        }

        return seriesId;
    },

    // 6. Оновлення даних серії (inline-редагування)
    async updateSeries(seriesId: number, code: string, title: string, price: number): Promise<void>
    {
        const db = await getDatabase();
        await db.execute(
            "UPDATE series SET code = ?, title = ?, price = ? WHERE id = ?",
            [code.trim(), title.trim() || "Без назви", price, seriesId]
        );
    },

    // 7. Повне видалення серії та залишків суконь
    async deleteSeriesCompletely(seriesId: number): Promise<void>
    {
        const db = await getDatabase();
        await db.execute("DELETE FROM dresses WHERE series_id = ? AND is_sold = 0", [seriesId]);

        const checkSold = await db.select<{ id: number }[]>(
            "SELECT id FROM dresses WHERE series_id = ? LIMIT 1",
            [seriesId]
        );
        if (checkSold.length === 0) {
            await db.execute("DELETE FROM series WHERE id = ?", [seriesId]);
        }
    }
};