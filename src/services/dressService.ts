import { getDatabase } from "./database.ts"; // або твій шлях до getDatabase
import { Dress, InventoryGroup, SalesDaySummary } from "../types";

export const dressService = {
    // 1. Отримання згрупованого складу
    async getInventoryGroups(): Promise<InventoryGroup[]>
    {
        const db = await getDatabase();
        const query = `
            SELECT s.id                 as series_id,
                   s.code,
                   s.title,
                   s.price,
                   MIN(b.delivery_date) as first_added,
                   COUNT(d.id)          as total_count
            FROM series s
             JOIN dresses d ON d.series_id = s.id
             JOIN batches b ON s.batch_id = b.id
            WHERE d.is_sold = 0
            GROUP BY s.id, s.code, s.title, s.price
            ORDER BY s.code; 
        `;
        return db.select<InventoryGroup[]>(query);
    },

    // 2. Отримання суконь всередині розгорнутої папки складу
    async getDressesBySeriesCode(code: string): Promise<{ id: number; color: string; size: string }[]>
    {
        const db = await getDatabase();
        const query = `
            SELECT d.id, d.color, d.size
            FROM dresses d
                     JOIN series s ON d.series_id = s.id
            WHERE s.code = ?
              AND d.is_sold = 0
            ORDER BY d.color, d.size
        `;
        return db.select<{ id: number; color: string; size: string }[]>(query, [code]);
    },

    // 3. Звітність за днями продажів (агрегована сума та кількість)
    async getSalesDaysSummary(): Promise<SalesDaySummary[]>
    {
        const db = await getDatabase();
        const query = `
      SELECT 
        d.sale_date,
        COUNT(d.id) as total_count,
        SUM(sold_price) as total_day_price
      FROM dresses d
      WHERE d.is_sold = 1 AND d.sale_date IS NOT NULL
      GROUP BY d.sale_date
      ORDER BY d.sale_date DESC
    `;
        return db.select<SalesDaySummary[]>(query);
    },

    // 4. Отримання проданих суконь за конкретну дату
    async getSoldDressesByDate(saleDate: string): Promise<Dress[]>
    {
        const db = await getDatabase();
        const query = `
            SELECT d.id, s.code, s.title, d.color, d.size, d.sold_price, d.sale_date
            FROM dresses d
                     JOIN series s ON d.series_id = s.id
            WHERE d.is_sold = 1
              AND d.sale_date = ?
            ORDER BY s.code, d.color
        `;
        return db.select<Dress[]>(query, [saleDate]);
    },

    // 5. Оновлення статусу продажу (роздріб або повернення на склад)
    async updateDressSaleStatus(
        dressId: number,
        isSold: 0 | 1,
        soldPrice: number | null,
        saleDate: string | null
    ): Promise<void>
    {
        const db = await getDatabase();
        await db.execute(
            "UPDATE dresses SET is_sold = ?, sold_price = ?, sale_date = ? WHERE id = ?",
            [isSold, soldPrice, saleDate, dressId]
        );
    },

    // 6. Оновлення ціни вже проданої сукні
    async updateSoldDressPrice(dressId: number, finalPriceInUah: number): Promise<void>
    {
        const db = await getDatabase();
        await db.execute(
            "UPDATE dresses SET sold_price = ? WHERE id = ?",
            [finalPriceInUah, dressId]
        );
    },

    // 7. Видалення однієї сукні зі складу
    async deleteDress(dressId: number): Promise<void>
    {
        const db = await getDatabase();
        await db.execute("DELETE FROM dresses WHERE id = ?", [dressId]);
    },

    // 8. Пошук наступної доступної сукні для кошика
    async findNextAvailableDress(
        code: string,
        color: string,
        size: string,
        excludeIds: number[] = []
    ): Promise<number | null>
    {
        const db = await getDatabase();
        let query = `
      SELECT d.id FROM dresses d
      JOIN series s ON d.series_id = s.id
      WHERE s.code = ? AND d.color = ? AND d.size = ? AND d.is_sold = 0
    `;
        if (excludeIds.length > 0) {
            query += ` AND d.id NOT IN (${excludeIds.join(",")})`;
        }
        query += ` LIMIT 1`;

        const res = await db.select<{ id: number }[]>(query, [code, color, size]);
        return res.length > 0 ? res[0].id : null;
    },

    // 9. Виконання оптового продажу
    async executeBulkSale(
        items: { id: number; finalPriceInUah: number }[],
        saleDate: string
    ): Promise<void> {
        const db = await getDatabase();
        for (const item of items) {
            await db.execute(
                "UPDATE dresses SET is_sold = 1, sold_price = ?, sale_date = ? WHERE id = ?",
                [item.finalPriceInUah, saleDate, item.id]
            );
        }
    }
};