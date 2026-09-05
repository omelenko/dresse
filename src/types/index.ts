
// --- ГЛОБАЛЬНІ ІНТЕРФЕЙСИ ТА КОНСТАНТИ ---

// --- ГЛОБАЛЬНІ ІНТЕРФЕЙСИ ТА КОНСТАНТИ ---
// --- ГЛОБАЛЬНІ ІНТЕРФЕЙСИ ТА КОНСТАНТИ ---
// src/types/index.ts

export type Theme = "light" | "dark";

// 1. Валюти
export type Currency = "USD" | "UAH";

// 2. Сукня (одиничний екземпляр товару)
export interface Dress {
    id: number;
    series_id: number;
    code: string;
    title: string;
    color: string;
    size: string;
    is_sold: number; // 0 — на складі, 1 — продано
    sold_price?: number; // ціна збережена в базі (завжди UAH)
    sale_date?: string; // формат YYYY-MM-DD
    price?: number; // закупка серії в USD для довідки
    total_count?: number; // якщо використовується агрегація
}

// 3. Серія (пачка суконь однієї моделі)
export interface Series {
    id: number;
    code: string;
    title: string;
    price: number; // ціна закупки пачки
    created_at?: string;
}

// 4. Структура для створення нової сукні у вкладці поставок
export interface NewDressItem {
    color: string;
    size: string;
}

// 5. Групування на складі (вкладка "Склад")
export interface InventoryGroup {
    series_id: number;
    code: string;
    title: string;
    price: number;
    first_added: string;
    total_count: number;
    dresses?: { id: number; color: string; size: string }[];
}

// 6. Звітність за день (вкладка "Продажі")
export interface SalesDaySummary {
    sale_date: string;
    total_count: number;
    total_day_price?: number;
    total_price?: number;
    total_amount?: number;
    total_revenue?: number;
    dresses?: Dress[];
}

// 7. Повідомлення для інтерфейсу
export interface StatusMessage {
    type: "success" | "error" | "";
    text: string;
}