import {useEffect, useMemo, useState} from "react";
import {getDatabase} from "./services/db";
import {fetch as tauriFetch} from "@tauri-apps/plugin-http";

// --- ГЛОБАЛЬНІ ІНТЕРФЕЙСИ ТА КОНСТАНТИ ---
interface Dress {
    id: number;
    color: string;
    size: string;
    is_sold: number;
    code: string;
    price: number;
    title: string;
    total_count?: number;
    sold_price?: number | null;
    sale_date?: string | null;
}

interface ColorStyle {
    bg: string;
    text: string;
}

interface SoldDressInfo {
    id: number;
    code: string;
    title: string;
    color: string;
    size: string;
    sold_price: number;
    sale_date: string;
}

interface SalesDayGroup {
    sale_date: string;
    total_count: number;
    total_day_price: number;
    dresses?: SoldDressInfo[];
}

interface InventoryDressItem {
    id: number;
    color: string;
    size: string;
}

interface InventorySeriesGroup {
    series_id: number;
    code: string;
    title: string;
    price: number; // 💵 Ціна закупки серії в USD
    first_added: string;
    total_count: number;
    dresses?: InventoryDressItem[];
}

const COLOR_MAP: Record<string, ColorStyle> = {
    "червоний":   { bg: "#ef4444", text: "#ffffff" },
    "синій":      { bg: "#3b82f6", text: "#ffffff" },
    "зелений":    { bg: "#10b981", text: "#ffffff" },
    "жовтий":     { bg: "#f59e0b", text: "#1e293b" },
    "чорний":     { bg: "#1e293b", text: "#ffffff" },
    "білий":      { bg: "#ffffff", text: "#1e293b" },
    "рожевий":    { bg: "#ec4899", text: "#ffffff" },
    "фіолетовий": { bg: "#a855f7", text: "#ffffff" },
    "бежевий":    { bg: "#f5f5dc", text: "#1e293b" },
    "пудровий":   { bg: "#fed7aa", text: "#1e293b" },
    "сірий":      { bg: "#64748b", text: "#ffffff" },
    "золотий":    { bg: "#fbbf24", text: "#1e293b" },
    "срібний":    { bg: "#cbd5e1", text: "#1e293b" },
    "бордовий":   { bg: "#800020", text: "#ffffff" },
    "м'ятний":    { bg: "#a7f3d0", text: "#1e293b" },
    "бірюзовий":  { bg: "#06b6d4", text: "#ffffff" },
    "шоколад":    { bg: "#7B3F00", text: "#1e293b" },
    "оранжевий":  { bg: "#FFA500", text: "#1e293b" },
};

const SUPPORTED_COLORS = Object.keys(COLOR_MAP);

const getColorStyle = (colorName: string): ColorStyle => {
    return COLOR_MAP[colorName.toLowerCase()] || {
        bg: "linear-gradient(45deg, #ff007f, #7f00ff)",
        text: "#ffffff"
    };
};

function App() {
    const [dbReady, setDbReady] = useState(false);
    const [activeTab, setActiveTab] = useState<"inventory" | "sales" | "search" | "add">("search");
    const [message, setMessage] = useState({ text: "", type: "" });

    // --- СИСТЕМА ВАЛЮТ (АВТОКУРС НБУ) ---
    const [usdRate, setUsdRate] = useState<number>(41.5);
    const [isRateLoading, setIsRateLoading] = useState<boolean>(true);

    const [searchStatus, setSearchStatus] = useState<0 | 1>(0);
    const [salesDays, setSalesDays] = useState<SalesDayGroup[]>([]);
    const [expandedDate, setExpandedDate] = useState<string | null>(null);
    const [salesDateSearch, setSalesDateSearch] = useState<string>("");

    const [inventoryGroups, setInventoryGroups] = useState<InventorySeriesGroup[]>([]);
    const [expandedInventorySeries, setExpandedInventorySeries] = useState<string | null>(null);

    const [invDateSearch, setInvDateSearch] = useState<string>("");
    const [invCodeSearch, setInvCodeSearch] = useState<string>("");

    // --- ЗМІНА ВАЛЮТИ ---
    const [saleCurrency, setSaleCurrency] = useState<"USD" | "UAH" >("UAH");
    const [bulkCartCurrencies, setBulkCartCurrencies] = useState<Record<string, "USD" | "UAH">>({});

    const [seriesCode, setSeriesCode] = useState("");
    const [seriesPrice, setSeriesPrice] = useState("");
    const [seriesTitle, setSeriesTitle] = useState("");
    const [color, setColor] = useState("");
    const [size, setSize] = useState("");
    const [itemsToCreate, setItemsToCreate] = useState<{ color: string; size: string }[]>([]);

    const [availableSeries, setAvailableSeries] = useState<string[]>([]);
    const [availableColors, setAvailableColors] = useState<string[]>([]);
    const [availableSizes, setAvailableSizes] = useState<string[]>([]);

    const [selectedSeries, setSelectedSeries] = useState("");
    const [selectedColor, setSelectedColor] = useState("");
    const [selectedSize, setSelectedSize] = useState("");
    const [foundDress, setFoundDress] = useState<Dress | null>(null);

    const [isColorLocked, setIsColorLocked] = useState<boolean>(true);
    const [isSizeLocked, setIsSizeLocked] = useState<boolean>(false);
    const [customSalePrice, setCustomSalePrice] = useState<string>("");

    // --- СТАНИ ДЛЯ INLINE-РЕДАГУВАННЯ ---
    const [editingSeriesId, setEditingSeriesId] = useState<number | null>(null);
    const [editCode, setEditCode] = useState("");
    const [editTitle, setEditTitle] = useState("");
    const [editPrice, setEditPrice] = useState("");
    const [isEditMode, setIsEditMode] = useState<boolean>(false);
    const [editingDressId, setEditingDressId] = useState<number | null>(null);
    const [editDressSalePrice, setEditDressSalePrice] = useState<string>("");
    const [editDressSaleCurrency, setEditDressSaleCurrency] = useState<"USD" | "UAH">("UAH");

    // --- СПИСОК СУКОНЬ ДЛЯ ОПТОВОГО ПРОДАЖУ ---
    const [bulkCart, setBulkCart] = useState<Dress[]>([]);

    // --- СТАН ДЛЯ МЕНЮ НАСТРОЙОК ---
    const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

    // --- СТАН ДЛЯ ПОКАЗУ ПІДКАЗОК КОЛЬОРІВ ---
    const [showColorSuggestions, setShowColorSuggestions] = useState<boolean>(false);

    // --- СТАН ДЛЯ ОПТОВИХ ЦІН ---
    const [bulkCartPrices, setBulkCartPrices] = useState<Record<string, string>>({});

    // --- СТАНИ ДЛЯ МЕНЮ ОБЧИСЛЕННЯ КІЛЬКОСТІ ПРОДАНИХ СУКОНЬ ВІД ДАТИ ДО ДАТИ ---
    const [startDate, setStartDate] = useState<string>("");
    const [endDate, setEndDate] = useState<string>("");
    const [showAnalyticsDropdown, setShowAnalyticsDropdown] = useState<boolean>(false);

    // Стан для теми: 'light' або 'dark'
    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        // Перевіряємо, чи користувач уже обирав тему раніше
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme;
        // Якщо ні, можна перевірити системні налаштування комп'ютера
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    });

// Синхронізуємо клас на тегу <html> при зміні теми
    useEffect(() => {
        const root = window.document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            root.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
    }, [theme]);

    // Синхронне перезавантаження фільтрів
    useEffect(() => {
        if (dbReady) {
            setSelectedSeries("");
            setSelectedColor("");
            setSelectedSize("");
            setFoundDress(null);
            setAvailableColors([]);
            setAvailableSizes([]);
            loadSeriesList(searchStatus);
            loadSalesDays();
            loadInventoryGroups();
        }
    }, [searchStatus, dbReady]);

    useEffect(() => {
        fetchCurrentUsdRate();
        getDatabase()
            .then(async (db) => {
                try { await db.execute("ALTER TABLE dresses ADD COLUMN sold_price REAL DEFAULT NULL"); } catch(e){}
                try { await db.execute("ALTER TABLE dresses ADD COLUMN sale_date TEXT DEFAULT NULL"); } catch(e){}
                setDbReady(true);
            })
            .catch((err) => console.error("Помилка БД:", err));
    }, []);

    const fetchCurrentUsdRate = async () => {
        try {
            setIsRateLoading(true);
            const response = await tauriFetch(
                "https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&type=json",
                {
                    method: "GET",
                    headers: { "Accept": "application/json" }
                }
            );

            if (!response.ok) {
                throw new Error(`Сервер НБУ повернув статус: ${response.status}`);
            }

            const resData = await response.json();
            const data = Array.isArray(resData) ? resData : (resData as any).data;

            if (data && data.length > 0) {
                const rawRate = data[0].rate;
                if (rawRate) {
                    const officialRate = parseFloat(rawRate);
                    if (!isNaN(officialRate) && officialRate > 0) {
                        const roundedRate = Math.round(officialRate * 100) / 100;
                        setUsdRate(roundedRate);
                        console.log(`[Tauri Network] Успіх! Курс від НБУ: ${roundedRate} грн`);
                        return;
                    }
                }
            }
            throw new Error("Некоректний формат відповіді API");
        } catch (err) {
            console.error("Помилка автоматичного завантаження курсу валют:", err);
        } finally {
            setIsRateLoading(false);
        }
    };

    const loadSalesDays = async () => {
        try {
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
            const res = await db.select<{ sale_date: string; total_count: number; total_day_price: number}[]>(query);
            setSalesDays(res);
        } catch (err) {
            console.error(err);
        }
    };

    const toggleDateFolder = async (dateStr: string) => {
        if (expandedDate === dateStr) {
            setExpandedDate(null);
            return;
        }
        try {
            const db = await getDatabase();
            const query = `
                SELECT d.id, s.code, s.title, d.color, d.size, d.sold_price, d.sale_date
                FROM dresses d
                         JOIN series s ON d.series_id = s.id
                WHERE d.is_sold = 1 AND d.sale_date = ?
                ORDER BY s.code ASC, d.color ASC
            `;
            const dressesRes = await db.select<SoldDressInfo[]>(query, [dateStr]);
            setSalesDays(prev =>
                prev.map(day => (day.sale_date === dateStr ? { ...day, dresses: dressesRes } : day))
            );
            setExpandedDate(dateStr);
        } catch (err) {
            console.error(err);
        }
    };

    const loadSeriesList = async (status: number) => {
        try {
            const db = await getDatabase();
            const res = await db.select<{ code: string }[]>(
                `SELECT DISTINCT s.code FROM series s
                                                 JOIN dresses d ON d.series_id = s.id
                 WHERE d.is_sold = ?
                 ORDER BY s.code ASC`, [status]
            );
            setAvailableSeries(res.map(s => s.code));
        } catch (err) {
            console.error(err);
        }
    };

    const handleSeriesSelect = async (code: string) => {
        setSelectedSeries(code);
        setSelectedColor("");
        setSelectedSize("");
        setFoundDress(null);
        setAvailableSizes([]);
        if (!code) {
            setAvailableColors([]);
            return;
        }
        try {
            const db = await getDatabase();
            const res = await db.select<{ color: string }[]>(
                `SELECT DISTINCT d.color FROM dresses d
                                                  JOIN series s ON d.series_id = s.id
                 WHERE s.code = ? AND d.is_sold = ?`, [code, searchStatus]
            );
            setAvailableColors(res.map(c => c.color));
        } catch (err) {
            console.error(err);
        }
    };

    const handleColorSelect = async (colorVal: string) => {
        setSelectedColor(colorVal);
        setSelectedSize("");
        setFoundDress(null);
        if (!colorVal) {
            setAvailableSizes([]);
            return;
        }
        try {
            const db = await getDatabase();
            const res = await db.select<{ size: string }[]>(
                `SELECT DISTINCT d.size FROM dresses d
                                                 JOIN series s ON d.series_id = s.id
                 WHERE s.code = ? AND d.color = ? AND d.is_sold = ?`, [selectedSeries, colorVal, searchStatus]
            );
            setAvailableSizes(res.map(s => s.size));
        } catch (err) {
            console.error(err);
        }
    };

    const handleSizeSelect = async (sizeName: string) => {
        setSelectedSize(sizeName);
        if (!selectedSeries || !selectedColor) return;
        try {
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
                selectedSeries,
                selectedSeries,
                selectedColor.toLowerCase(),
                sizeName.toUpperCase(),
                searchStatus
            ]);

            if (res.length > 0) {
                setFoundDress(res[0]);
                if (res[0].is_sold === 0) {
                    setCustomSalePrice(""); // Залишаємо інпут порожнім, бо закупка не дорівнює продажу
                }
            } else {
                setFoundDress(null);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const toggleSoldStatus = async () => {
        if (!foundDress || !selectedSize) return;

        const isSelling = foundDress.is_sold === 0;
        const newStatus = isSelling ? 1 : 0;
        let finalSoldPrice: number | null = null;
        let finalSaleDate: string | null = null;

        if (isSelling) {
            const inputPrice = parseFloat(customSalePrice) || 0;

            if (!inputPrice || inputPrice <= 0) {
                setMessage({ text: "Будь ласка, вкажіть реальну ціну продажу сукні!", type: "error" });
                return;
            }

            finalSoldPrice = saleCurrency === "USD"
                ? (inputPrice * usdRate)
                : inputPrice;
            finalSaleDate = new Date().toISOString().split("T")[0];
        }

        try {
            const db = await getDatabase();
            await db.execute(
                "UPDATE dresses SET is_sold = ?, sold_price = ?, sale_date = ? WHERE id = ?",
                [newStatus, finalSoldPrice, finalSaleDate, foundDress.id]
            );

            setCustomSalePrice("");
            setMessage({ text: "", type: "" });

            await loadSalesDays();
            await loadInventoryGroups();

            if (finalSaleDate && expandedDate === finalSaleDate) {
                const refreshedRes = await db.select<SoldDressInfo[]>(
                    `SELECT d.id, s.code, s.title, d.color, d.size, d.sold_price, d.sale_date
                     FROM dresses d JOIN series s ON d.series_id = s.id
                     WHERE d.is_sold = 1 AND d.sale_date = ?`, [finalSaleDate]
                );
                setSalesDays(prev => prev.map(day => day.sale_date === finalSaleDate ? { ...day, dresses: refreshedRes } : day));
            }

            if (expandedInventorySeries === selectedSeries) {
                const refreshedInv = await db.select<InventoryDressItem[]>(
                    `SELECT d.id, d.color, d.size FROM dresses d JOIN series s ON d.series_id = s.id
                     WHERE s.code = ? AND d.is_sold = 0`, [selectedSeries]
                );
                setInventoryGroups(prev => prev.map(item => item.code === selectedSeries ? { ...item, dresses: refreshedInv } : item));
            }

            const currentSeries = selectedSeries;
            const currentColor = selectedColor;
            const currentSize = selectedSize;

            await loadSeriesList(searchStatus);

            if (currentSeries) {
                const resColors = await db.select<{ color: string }[]>(
                    `SELECT DISTINCT d.color FROM dresses d JOIN series s ON d.series_id = s.id
                     WHERE s.code = ? AND d.is_sold = ?`, [currentSeries, searchStatus]
                );
                const updatedColors = resColors.map(c => c.color);
                setAvailableColors(updatedColors);

                if (currentColor && updatedColors.includes(currentColor)) {
                    const resSizes = await db.select<{ size: string }[]>(
                        `SELECT DISTINCT d.size FROM dresses d JOIN series s ON d.series_id = s.id
                         WHERE s.code = ? AND d.color = ? AND d.is_sold = ?`, [currentSeries, currentColor, searchStatus]
                    );
                    const updatedSizes = resSizes.map(s => s.size);
                    setAvailableSizes(updatedSizes);

                    if (updatedSizes.includes(currentSize)) {
                        handleSizeSelect(currentSize);
                    } else {
                        setFoundDress(null);
                        setSelectedSize("");
                    }
                } else {
                    setSelectedColor("");
                    setSelectedSize("");
                    setAvailableSizes([]);
                    setFoundDress(null);
                }
            }
        } catch (err) {
            console.error(err);
            setMessage({ text: `Помилка бази даних: ${String(err)}`, type: "error" });
        }
    };

    const handleAddDressToList = (e: React.FormEvent) => {
        e.preventDefault();
        if (!color.trim() || !size.trim()) return;
        const formattedColor = color.trim().toLowerCase();
        const formattedSize = size.trim().toUpperCase();
        setItemsToCreate([...itemsToCreate, { color: formattedColor, size: formattedSize }]);
        if (!isColorLocked) setColor("");
        if (!isSizeLocked) setSize("");
    };

    const handleSaveBatch = async () => {
        if (!seriesCode.trim() || itemsToCreate.length === 0) {
            let messageText = !seriesCode.trim() ? "Заповніть серію!" : "Додайте хоча б одне плаття!";
            setMessage({ text: messageText, type: "error" });
            return;
        }

        try {
            const db = await getDatabase();
            const cleanCode = seriesCode.trim();
            let seriesId: number | undefined;

            const existingSeries = await db.select<{ id: number; price: number; title: string }[]>(
                "SELECT id, price, title FROM series WHERE code = ? OR CAST(code AS TEXT) = ? LIMIT 1",
                [cleanCode, cleanCode]
            );

            if (existingSeries.length > 0) {
                seriesId = existingSeries[0].id;
                const finalPrice = seriesPrice ? parseFloat(seriesPrice) : existingSeries[0].price;
                const finalTitle = seriesTitle.trim() ? seriesTitle.trim() : existingSeries[0].title;

                await db.execute(
                    "UPDATE series SET price = ?, title = ? WHERE id = ?",
                    [finalPrice, finalTitle, seriesId]
                );
            } else {
                if (!seriesPrice || parseFloat(seriesPrice) <= 0) {
                    setMessage({ text: "Для нової серії обов'язково вкажіть ціну закупки в доларах!", type: "error" });
                    return;
                }
                const today = new Date().toISOString().split("T")[0];
                const batchResult = await db.execute(
                    "INSERT INTO batches (delivery_date, supplier) VALUES (?, ?)",
                    [today, "Основна поставка"]
                );
                const batchId = batchResult.lastInsertId;

                const seriesResult = await db.execute(
                    "INSERT INTO series (code, title, price, batch_id) VALUES (?, ?, ?, ?)",
                    [cleanCode, seriesTitle.trim() || "Без назви", parseFloat(seriesPrice), batchId]
                );
                seriesId = seriesResult.lastInsertId;
            }

            if (seriesId === undefined) throw new Error("Помилка серії.");

            for (const item of itemsToCreate) {
                await db.execute(
                    "INSERT INTO dresses (series_id, color, size, is_sold) VALUES (?, ?, ?, 0)",
                    [seriesId, item.color.trim().toLowerCase(), item.size.trim().toUpperCase()]
                );
            }

            setMessage({ text: `Успішно збережено сукні серії ${cleanCode} (${itemsToCreate.length} шт.)!`, type: "success" });
            setSeriesCode(""); setSeriesPrice(""); setSeriesTitle(""); setItemsToCreate([]);
            loadSeriesList(searchStatus);
            loadInventoryGroups();
        } catch (error) {
            console.error(error);
            setMessage({ text: `Помилка роботи з базою: ${String(error)}`, type: "error" });
        }
    };

    const loadInventoryGroups = async () => {
        try {
            const db = await getDatabase();
            const query = `
                SELECT s.id as series_id, s.code, s.title, s.price,
                       MIN(b.delivery_date) as first_added,
                       COUNT(d.id) as total_count
                FROM series s
                         JOIN dresses d ON d.series_id = s.id
                         JOIN batches b ON s.batch_id = b.id
                WHERE d.is_sold = 0
                GROUP BY s.id
                ORDER BY s.code ASC
            `;
            const res = await db.select<InventorySeriesGroup[]>(query);
            setInventoryGroups(res);
        } catch (err) {
            console.error(err);
        }
    };

    const toggleInventoryFolder = async (code: string) => {
        if (expandedInventorySeries === code) {
            setExpandedInventorySeries(null);
            return;
        }
        try {
            const db = await getDatabase();
            // 🌟 Додаємо d.id у SELECT, щоб знати точний ідентифікатор кожної штуки
            const query = `
                SELECT d.id, d.color, d.size
                FROM dresses d
                         JOIN series s ON d.series_id = s.id
                WHERE s.code = ? AND d.is_sold = 0
                ORDER BY d.color ASC, d.size ASC
            `;
            const res = await db.select<InventoryDressItem[]>(query, [code]);
            setInventoryGroups(prev => prev.map(item => item.code === code ? { ...item, dresses: res } : item));
            setExpandedInventorySeries(code);
        } catch (err) {
            console.error(err);
        }
    };

    const handleStartEditSeries = (group: InventorySeriesGroup) => {
        setEditingSeriesId(group.series_id);
        setEditCode(group.code);
        setEditTitle(group.title);
        setEditPrice(group.price.toString());
    };

    const handleSaveSeriesEdit = async () => {
        if (!editCode.trim() || !editPrice || parseFloat(editPrice) <= 0) return;
        try {
            const db = await getDatabase();
            await db.execute(
                "UPDATE series SET code = ?, title = ?, price = ? WHERE id = ?",
                [editCode.trim(), editTitle.trim() || "Без назви", parseFloat(editPrice), editingSeriesId]
            );
            setEditingSeriesId(null);
            await loadInventoryGroups(); // Перезавантажуємо склад
            await loadSeriesList(searchStatus); // Оновлюємо списки пошуку

            setExpandedInventorySeries(null);
        } catch (err) {
            console.error("Помилка редагування серії:", err);
        }
    };

    const handleDeleteSeriesCompletely = async (seriesId: number) => {
        if (!window.confirm("Увага! Ви дійсно хочете повністю видалити цю серію та ВСІ її сукні, які є в наявності?")) return;
        try {
            const db = await getDatabase();
            await db.execute("DELETE FROM dresses WHERE series_id = ? AND is_sold = 0", [seriesId]);

            // Перевіряємо, чи в серії залишилися хоча б продані сукні. Якщо ні — видаляємо й саму серію
            const checkSold = await db.select<any[]>("SELECT id FROM dresses WHERE series_id = ? LIMIT 1", [seriesId]);
            if (checkSold.length === 0) {
                await db.execute("DELETE FROM series WHERE id = ?", [seriesId]);
            }

            setExpandedInventorySeries(null);
            await loadInventoryGroups();
            await loadSeriesList(searchStatus);
        } catch (err) {
            console.error("Помилка видалення серії:", err);
        }
    };

    const handleDeleteSingleDress = async (dressId: number, code: string) => {
        if (!window.confirm("Видалити цю конкретну одиницю сукні зі складу?")) return;
        try {
            const db = await getDatabase();
            await db.execute("DELETE FROM dresses WHERE id = ?", [dressId]);
            await loadInventoryGroups();

            // Оновлюємо вміст розгорнутої папки, щоб вона відразу перерендЕрилась
            const query = `
            SELECT d.id, d.color, d.size
            FROM dresses d JOIN series s ON d.series_id = s.id
            WHERE s.code = ? AND d.is_sold = 0
            ORDER BY d.color ASC, d.size ASC
        `;
            const res = await db.select<InventoryDressItem[]>(query, [code]);
            setInventoryGroups(prev => prev.map(item => item.code === code ? { ...item, dresses: res } : item));
        } catch (err) {
            console.error("Помилка видалення сукні:", err);
        }
    };

    const handleExecuteBulkSale = async () => {
        if (bulkCart.length === 0) return;

        const seriesGroups: Record<string, number> = {};
        const uniqueCodesInCart = Array.from(new Set(bulkCart.map(item => item.code)));

        // Зчитуємо ціни прямо зі стейту bulkCartPrices
        uniqueCodesInCart.forEach((code) => {
            const enteredPrice = parseFloat(bulkCartPrices[code]) || 0;
            const selectedCurrency = bulkCartCurrencies[code] || "UAH";

            seriesGroups[code] = selectedCurrency === "USD"
                ? Math.round(enteredPrice * usdRate)
                : enteredPrice;
        });

        // Перевірка
        const hasInvalidPrice = uniqueCodesInCart.some(code => !seriesGroups[code] || seriesGroups[code] <= 0);

        if (hasInvalidPrice) {
            alert("Будь ласка, вкажіть коректну ціну продажу для кожної серії у списку!");
            return;
        }

        if (!window.confirm(`Продати оптом всі вибрані suкні (${bulkCart.length} шт.)?`)) return;

        try {
            const db = await getDatabase();
            const todayDate = new Date().toISOString().split("T")[0];

            for (const item of bulkCart) {
                // Беремо вже готову конвертовану ціну в грн з нашого об'єкта seriesGroups
                const finalSoldPriceInUah = seriesGroups[item.code];

                await db.execute(
                    "UPDATE dresses SET is_sold = 1, sold_price = ?, sale_date = ? WHERE id = ?",
                    [finalSoldPriceInUah, todayDate, item.id]
                );
            }

            // Очищаємо все, включаючи ціни
            setBulkCart([]);
            setBulkCartCurrencies({});
            setBulkCartPrices({});
            setFoundDress(null);
            setSelectedSize("");
            await loadSalesDays();
            await loadInventoryGroups();
            await loadSeriesList(searchStatus);

            alert("Оптовий чек успішно проведено!");
        } catch (err) {
            console.error("Помилка проведення оптового чека:", err);
        }
    };

    const handleSaveDressSalePriceEdit = async (dressId: number) => {
        const parsedPrice = parseFloat(editDressSalePrice);
        if (isNaN(parsedPrice) || parsedPrice < 0) {
            alert("Будь ласка, введіть коректну ціну");
            return;
        }

        try {
            const db = await getDatabase();
            // Якщо редагували в USD, конвертуємо в UAH для збереження в базі
            const finalPriceInUah = editDressSaleCurrency === "USD"
                ? Math.round(parsedPrice * usdRate)
                : parsedPrice;

            await db.execute(
                "UPDATE dresses SET sold_price = ? WHERE id = ?",
                [finalPriceInUah, dressId]
            );

            setEditingDressId(null);
            setExpandedDate(null);
            await loadSalesDays(); // Перезавантажуємо список продажів
        } catch (err) {
            console.error("Помилка збереження ціни продажу:", err);
            alert("Не вдалося зберегти зміни в базі даних");
        }
    };

    const handleCancelDressSale = async (dressId: number) => {
        if (!window.confirm("Ви впевнені, що хочете скасувати продаж цієї сукні та повернути її на склад?")) {
            return;
        }

        try {
            const db = await getDatabase();
            await db.execute(
                "UPDATE dresses SET is_sold = 0, sold_price = NULL, sale_date = NULL WHERE id = ?",
                [dressId]
            );
            await loadSalesDays(); // Оновлюємо історію продажів
            setExpandedDate(null);
            if (activeTab === "inventory") {
                await loadInventoryGroups(); // Також оновлюємо склад, якщо потрібно
            }
        } catch (err) {
            console.error("Помилка скасування продажу:", err);
            alert("Не вдалося повернути товар в продаж");
        }
    };

    const salesAnalytics = useMemo(() => {
        const normalizeDate = (dateStr: string) => {
            if (!dateStr) return "";
            return dateStr.split("T")[0].split(" ")[0].trim();
        };

        const cleanStartDate = normalizeDate(startDate);
        const cleanEndDate = normalizeDate(endDate);
        const cleanSearchDate = normalizeDate(salesDateSearch);

        // Фільтрація днів
        const filteredDays = salesDays.filter(day => {
            const dayDate = normalizeDate(day.sale_date);
            if (cleanSearchDate) return dayDate === cleanSearchDate;
            if (cleanStartDate && dayDate < cleanStartDate) return false;
            if (cleanEndDate && dayDate > cleanEndDate) return false;
            return true;
        });

        let totalDresses = 0;
        let totalUah = 0;

        filteredDays.forEach(day => {
            // 1. Кількість за день із заздалегідь порахованого поля
            totalDresses += Number(day.total_count) || 0;

            // 2. Сума каси за день із заздалегідь порахованого поля з бази
            totalUah += Number(day.total_day_price) || 0;
        });

        const totalUsd = usdRate > 0 ? totalUah / usdRate : 0;

        return {
            filteredDays,
            totalDresses,
            totalUah,
            totalUsd
        };
    }, [salesDays, startDate, endDate, salesDateSearch, usdRate]);

    const inventoryAnalytics = useMemo(() => {
        // Загальна кількість усіх суконь у наявності
        const grandTotal = inventoryGroups.reduce((sum, g) => sum + (g.total_count || 0), 0);

        // Відфільтровані групи за кодом та датою
        const filteredGroups = inventoryGroups.filter(group =>
            (!invCodeSearch || group.code.includes(invCodeSearch)) &&
            (!invDateSearch || group.first_added === invDateSearch)
        );

        // Кількість відфільтрованих суконь
        const filteredTotal = filteredGroups.reduce((sum, g) => sum + (g.total_count || 0), 0);

        return {
            grandTotal,
            filteredTotal,
            hasSearchFilter: Boolean(invCodeSearch || invDateSearch)
        };
    }, [inventoryGroups, invCodeSearch, invDateSearch]);

    if (!dbReady) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
                <p className="text-amber-500 animate-pulse font-medium">Завантаження бази даних...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans transition-colors duration-200">
            {/* ГЛОБАЛЬНА НАВІГАЦІЯ З МОДУЛЕМ ВАЛЮТ */}
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm transition-colors">
                <div className="max-w-4xl mx-auto px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex space-x-6">
                        <button
                            onClick={() => { setActiveTab("inventory"); setMessage({text:"", type:""}); loadInventoryGroups(); setExpandedDate(null); }}
                            className={`py-4 font-semibold text-sm transition-all border-b-2 ${activeTab === "inventory" ? "border-indigo-650 text-indigo-650 dark:border-indigo-400 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
                        >
                            📦 Склад
                        </button>
                        <button
                            onClick={() => { setActiveTab("sales"); setMessage({text:"", type:""}); loadSalesDays(); setExpandedDate(null); }}
                            className={`py-4 font-semibold text-sm transition-all border-b-2 ${activeTab === "sales" ? "border-indigo-650 text-indigo-650 dark:border-indigo-400 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
                        >
                            💵 Продажі
                        </button>
                        <button
                            onClick={() => { setActiveTab("search"); setMessage({text:"", type:""}); setExpandedDate(null); }}
                            className={`py-4 font-semibold text-sm transition-all border-b-2 ${activeTab === "search" ? "border-indigo-650 text-indigo-650 dark:border-indigo-400 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
                        >
                            🔍 Каталог та Облік
                        </button>
                        <button
                            onClick={() => { setActiveTab("add"); setMessage({text:"", type:""}); setExpandedDate(null); }}
                            className={`py-4 font-semibold text-sm transition-all border-b-2 ${activeTab === "add" ? "border-indigo-650 text-indigo-650 dark:border-indigo-400 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
                        >
                            📦 Нова поставка
                        </button>
                    </div>

                    {/* ⚙️ МЕНЮ НАЛАШТУВАНЬ (POPOVER) */}
                    <div className="relative self-end sm:self-center py-2 sm:py-0">
                        {/* Кнопка відкриття/закриття меню */}
                        <button
                            type="button"
                            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                                isSettingsOpen
                                    ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                            }`}
                        >
                            <span>⚙️ Налаштування</span>
                            {isEditMode && (
                                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" title="Увімкнено режим редагування"></span>
                            )}
                        </button>

                        {/* Сама випадаюча панель налаштувань */}
                        {isSettingsOpen && (
                            <>
                                {/* Невидима підкладка, щоб закривати меню при кліку в будь-якому іншому місці екрану */}
                                <div
                                    className="fixed inset-0 z-30"
                                    onClick={() => setIsSettingsOpen(false)}
                                />

                                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl z-40 space-y-4 animate-in fade-in slide-in-from-top-1 duration-100 transition-colors">
                                    <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                                        <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Панель керування</h4>
                                    </div>

                                    {/* 1. Блок зміни курсу валюти */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Курс долара ($):</label>
                                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800">
                                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase font-mono">1 USD =</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={isRateLoading ? 0 : usdRate}
                                                onChange={(e) => setUsdRate(parseFloat(e.target.value) || 0)}
                                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 text-center focus:outline-none focus:border-indigo-500"
                                            />
                                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">UAH</span>
                                        </div>
                                    </div>

                                    {/* 2. Блок увімкнення режиму редагування */}
                                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Режим редагування бази:</label>
                                        <button
                                            type="button"
                                            onClick={() => setIsEditMode(!isEditMode)}
                                            className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all border text-center ${
                                                isEditMode
                                                    ? "bg-rose-600 border-rose-600 text-white shadow-md shadow-rose-600/10 animate-pulse"
                                                    : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                                            }`}
                                        >
                                            {isEditMode ? "🔒 Вимкнути редагування" : "🛠️ Увімкнути редагування"}
                                        </button>
                                        <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight">
                                            Дозволяє коригувати коди серій, ціни закупівлі, а також поштучно видаляти сукні зі складу.
                                        </p>
                                    </div>

                                    {/* 3. Блок перемикання теми */}
                                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Оформлення:</label>
                                        <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                                            <button
                                                type="button"
                                                onClick={() => setTheme('light')}
                                                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                                                    theme === 'light'
                                                        ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-900"
                                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                                }`}
                                            >
                                                ☀️ Світла
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTheme('dark')}
                                                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                                                    theme === 'dark'
                                                        ? "bg-slate-800 text-yellow-400 shadow-xs"
                                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                                }`}
                                            >
                                                🌙 Темна
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div className="max-w-4xl mx-auto p-6">
                {/* ВКЛАДИНКА ПОШУКУ */}
                {activeTab === "search" && (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm space-y-6 transition-colors">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                            <div>
                                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Пошук суконь</h1>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Виберіть категорію пошуку та вкажіть параметри</p>
                            </div>
                            <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start sm:self-center">
                                <button onClick={() => setSearchStatus(0)} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${searchStatus === 0 ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}>
                                    🟢 В наявності
                                </button>
                                <button onClick={() => setSearchStatus(1)} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${searchStatus === 1 ? "bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}>
                                    🔴 Продані
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/80 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                            <div className="relative md:col-span-2">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">📁 Пошук серії</label>
                                <input
                                    type="text" maxLength={4} value={selectedSeries}
                                    onChange={(e) => handleSeriesSelect(e.target.value.replace(/\D/g, ""))}
                                    placeholder="Наприклад: 4321"
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-base focus:outline-none focus:border-indigo-500 text-black dark:text-white font-mono shadow-sm"
                                />
                                {selectedSeries.length > 0 && !availableSeries.includes(selectedSeries) && (
                                    <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg max-h-48 overflow-y-auto z-20 divide-y divide-slate-50 dark:divide-slate-800">
                                        {availableSeries.filter(code => code.includes(selectedSeries)).length === 0 ? (
                                            <p className="text-xs text-slate-400 dark:text-slate-500 p-3 italic">Серію не знайдено...</p>
                                        ) : (
                                            availableSeries.filter(code => code.includes(selectedSeries)).map((code) => (
                                                <button key={code} type="button" onClick={() => handleSeriesSelect(code)} className="w-full text-left px-4 py-2.5 text-sm font-mono hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex justify-between items-center">
                                                    <span>📦 Серія <strong className="text-slate-950 dark:text-white font-bold">{code}</strong></span>
                                                    <span className="text-xs text-slate-400 dark:text-slate-500">Обрати →</span>
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="md:col-span-2 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 mt-2">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">🎨 Оберіть колір</label>
                                {!selectedSeries ? ( <p className="text-xs text-slate-400 dark:text-slate-500 italic">Спочатку оберіть серію...</p> ) : availableColors.length === 0 ? ( <p className="text-xs text-rose-500 dark:text-rose-450 font-medium">Немає доступних кольорів</p> ) : (
                                    <div className="flex flex-wrap gap-3">
                                        {availableColors.map((c) => {
                                            const style = getColorStyle(c);
                                            return (
                                                <button key={c} onClick={() => handleColorSelect(c)} className={`group relative flex items-center justify-center min-w-[70px] h-[45px] rounded-full transition-all border shadow-sm px-2 ${selectedColor === c ? "border-indigo-600 ring-4 ring-indigo-600/20 scale-105 font-bold" : "border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-550"}`} style={{ background: style.bg, color: style.text }}>
                                                    <span className="text-[10px] text-center font-bold tracking-tight uppercase max-w-full truncate drop-shadow-[0_0.5px_1px_rgba(0,0,0,0.15)]">{c.charAt(0).toUpperCase() + c.slice(1)}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 md:col-span-2">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">📐 Оберіть розмір</label>
                                {!selectedColor ? ( <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">Спочатку оберіть колір...</p> ) : availableSizes.length === 0 ? ( <p className="text-xs text-rose-500 dark:text-rose-450 font-medium py-2">Немає доступних розмірів</p> ) : (
                                    <div className="flex flex-wrap gap-2">
                                        {availableSizes.map((s) => (
                                            <button key={s} onClick={() => handleSizeSelect(s)} className={`min-w-[50px] h-[40px] px-3 rounded-lg text-sm font-bold tracking-wide transition-all border flex items-center justify-center ${selectedSize === s ? "bg-indigo-600 border-indigo-600 text-white dark:bg-indigo-550 dark:border-indigo-550 shadow-md shadow-indigo-600/10 scale-105" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-550"}`}>
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* ВІДОБРАЖЕННЯ КАРТКИ СУКНІ */}
                        {foundDress ? (
                            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-6 bg-white dark:bg-slate-900 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 transition-colors">
                                <div className="space-y-3">
                                    <div className="flex items-center space-x-2">
                                        <span className="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-450 font-mono text-xs font-bold px-2 py-1 rounded">Серія {foundDress.code}</span>
                                        <span className="text-slate-400 dark:text-slate-500 text-xs">•</span>
                                        <span className="text-slate-600 dark:text-slate-350 font-medium text-sm">{foundDress.title}</span>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                                        Колір: <span className="font-normal text-slate-600 dark:text-slate-400 capitalize">{foundDress.color}</span> | Розмір: <span className="text-indigo-600 dark:text-indigo-400">{foundDress.size}</span>
                                    </h3>

                                    <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-100 dark:border-slate-800 w-full justify-between">
                                        <div>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase">Поточний статус</p>
                                            <p className={`text-sm font-bold ${foundDress.is_sold === 1 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                                                {foundDress.is_sold === 1 ? "🔴 ПРОДАНО" : "🟢 В НАЯВНОСТІ"}
                                            </p>
                                        </div>
                                        {foundDress.total_count && foundDress.total_count > 1 && (
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 dark:bg-indigo-955 text-indigo-800 dark:text-indigo-300">
                        📦 Доступно: {foundDress.total_count} шт.
                    </span>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-slate-50/50 dark:bg-slate-950/40 p-5 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col justify-center">
                                    {foundDress.is_sold === 0 ? (
                                        <div className="space-y-4">
                                            {/* --- РОЗДРІБНИЙ ПРОДАЖ (1 ШТУКА) --- */}
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">💰 Роздрібна ціна продажу</label>

                                                    {/* Перемикач валюти продажу */}
                                                    <div className="flex bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSaleCurrency("USD")}
                                                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${saleCurrency === "USD" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-350"}`}
                                                        >
                                                            USD ($)
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setSaleCurrency("UAH")}
                                                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${saleCurrency === "UAH" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-350"}`}
                                                        >
                                                            UAH (грн)
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="relative flex items-center">
                                                    <input
                                                        type="number"
                                                        value={customSalePrice}
                                                        onChange={(e) => setCustomSalePrice(e.target.value)}
                                                        placeholder="Введіть суму"
                                                        className="w-full pl-3 pr-12 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:border-indigo-500 dark:text-white font-medium shadow-sm font-mono"
                                                    />
                                                    <span className="absolute right-4 text-xs font-bold text-slate-400 dark:text-slate-500 font-mono pointer-events-none">
                                {saleCurrency === "USD" ? "$" : "грн"}
                            </span>
                                                </div>

                                                {/* Розумна підказка з фіксацією суми у гривнях */}
                                                {customSalePrice && parseFloat(customSalePrice) > 0 && (
                                                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium px-1">
                                                        {saleCurrency === "USD" ? (
                                                            <span className="text-emerald-600 dark:text-emerald-450">
                                        💾 В базу запишеться: <strong>{Math.round(parseFloat(customSalePrice) * usdRate).toLocaleString()} грн</strong> (по курсу {usdRate})
                                    </span>
                                                        ) : (
                                                            <span>
                                        ~ ${(parseFloat(customSalePrice) / (usdRate || 1)).toFixed(2)} USD • 💾 В базу запишеться: <strong>{parseFloat(customSalePrice).toLocaleString()} грн</strong>
                                    </span>
                                                        )}
                                                    </p>
                                                )}
                                            </div>

                                            <button type="button" onClick={toggleSoldStatus} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-all shadow-md shadow-emerald-600/10">
                                                🤝 Продати в роздріб (1 шт.)
                                            </button>

                                            {/* --- ОПТОВИЙ РЕЖИМ (ДОДАННЯ ДО СПИСКУ) --- */}
                                            <div className="border-t border-dashed border-slate-200 dark:border-slate-800 pt-3 text-center">
                                                <span className="text-xs text-slate-400 dark:text-slate-500 font-medium block mb-2">— АБО —</span>
                                                {(() => {
                                                    const countInCart = bulkCart.filter(
                                                        item => item.code === foundDress.code &&
                                                            item.color === foundDress.color &&
                                                            item.size === foundDress.size
                                                    ).length;

                                                    const totalAvailable = foundDress.total_count || 1;
                                                    const isLimitReached = countInCart >= totalAvailable;

                                                    return (
                                                        <button
                                                            type="button"
                                                            disabled={isLimitReached}
                                                            onClick={async () => {
                                                                try {
                                                                    const db = await getDatabase();
                                                                    const idsInCart = bulkCart.map(i => i.id);

                                                                    let query = `
                                                                        SELECT d.id FROM dresses d
                                                                                             JOIN series s ON d.series_id = s.id
                                                                        WHERE s.code = ? AND d.color = ? AND d.size = ? AND d.is_sold = 0
                                                                    `;
                                                                    if (idsInCart.length > 0) {
                                                                        query += ` AND d.id NOT IN (${idsInCart.join(",")})`;
                                                                    }
                                                                    query += ` LIMIT 1`;

                                                                    const nextDressRes = await db.select<{ id: number }[]>(query, [
                                                                        foundDress.code,
                                                                        foundDress.color,
                                                                        foundDress.size
                                                                    ]);

                                                                    if (nextDressRes.length > 0) {
                                                                        const nextDress = { ...foundDress, id: nextDressRes[0].id };
                                                                        setBulkCart([...bulkCart, nextDress]);
                                                                    } else {
                                                                        alert("Всі доступні сукні цього розміру вже додані до кошика!");
                                                                    }
                                                                } catch (e) {
                                                                    console.error("Помилка пошуку наступного ID сукні:", e);
                                                                }
                                                            }}
                                                            className={`w-full font-semibold py-2.5 px-4 rounded-xl text-sm transition-all border ${
                                                                isLimitReached
                                                                    ? "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-750 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                                                                    : "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-950 shadow-xs"
                                                            }`}
                                                        >
                                                            {isLimitReached
                                                                ? `✓ Всі доступні додано (${countInCart} шт.)`
                                                                : countInCart > 0
                                                                    ? `🛒 Додати ще одну (у списку: ${countInCart})`
                                                                    : "🛒 Додати до оптового списку"
                                                            }
                                                        </button>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 font-mono space-y-1 shadow-sm">
                                                <div>🇺🇦 Продано за: <strong className="text-emerald-600 dark:text-emerald-450 font-sans text-sm">{(foundDress.sold_price || 0).toLocaleString()} грн</strong></div>
                                                {foundDress.sale_date && ( <div className="text-slate-400 dark:text-slate-500 text-[11px]">📅 Дата продажу: <span className="font-sans text-slate-600 dark:text-slate-300 font-medium">{new Date(foundDress.sale_date).toLocaleDateString("uk-UA")}</span></div> )}
                                            </div>
                                            <button type="button" onClick={toggleSoldStatus} className="w-full bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-450 border border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-955/30 font-semibold py-2.5 px-4 rounded-xl text-sm transition-all shadow-sm">
                                                ↩️ Повернути в продаж
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            !selectedSeries && (
                                <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/30 dark:bg-slate-950/10">
                                    <p className="text-slate-400 dark:text-slate-500 text-sm">{searchStatus === 0 ? "📁 Оберіть серію суконь, які зараз є в наявності" : "📁 Оберіть серію, в якій є продані позиції"}</p>
                                </div>
                            )
                        )}
                        {/* --- ДИНАМІЧНИЙ ОПТОВИЙ ЧЕК З ГРУПУВАННЯМ ЗА СЕРІЯМИ (З ВИВОДОМ USD) --- */}
                        {bulkCart.length > 0 && (() => {
                            const groupedBySeries: Record<string, typeof bulkCart> = {};
                            bulkCart.forEach(item => {
                                if (!groupedBySeries[item.code]) groupedBySeries[item.code] = [];
                                groupedBySeries[item.code].push(item);
                            });

                            return (
                                <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-2xl p-6 mt-8 shadow-sm space-y-4 border border-slate-200 dark:border-slate-800 transition-colors">
                                    <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
                                        <div>
                                            <h3 className="text-lg font-bold text-indigo-600 dark:text-indigo-400">📦 Формування оптового чека</h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">Вкажіть оптову ціну за 1 шт. для кожної серії окремо</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => { setBulkCart([]); setBulkCartCurrencies({}); }}
                                            className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-xl font-medium transition-colors"
                                        >
                                            Очистити список
                                        </button>
                                    </div>

                                    <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                                        {Object.entries(groupedBySeries).map(([seriesCode, dresses]) => {
                                            const sampleItem = dresses[0];
                                            const selectedCurrency = bulkCartCurrencies[seriesCode] || "UAH";

                                            // Отримуємо значення інпуту для цієї серії
                                            const inputEl = document.getElementById(`price-${seriesCode}`) as HTMLInputElement;
                                            const enteredPrice = inputEl ? parseFloat(inputEl.value) || 0 : 0;

                                            // Розраховуємо еквіваленти для відображення підказок під інпутом
                                            const displayInUah = selectedCurrency === "USD" ? (enteredPrice * usdRate) : enteredPrice;
                                            const displayInUsd = selectedCurrency === "UAH" ? (usdRate > 0 ? enteredPrice / usdRate : 0) : enteredPrice;

                                            return (
                                                <div key={seriesCode} className="bg-slate-50/50 dark:bg-slate-950/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3">
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/60 dark:border-slate-800 font-sans">
                                                        <div>
                                                            <span className="font-mono font-black text-base text-indigo-600 dark:text-indigo-400">Серія {seriesCode}</span>
                                                            <span className="text-xs text-slate-500 dark:text-slate-400 block">
                                        Кількість: {dresses.length} шт. • Закупка всієї пачки: ${sampleItem.price}
                                    </span>
                                                        </div>

                                                        <div className="flex flex-col items-end gap-1.5">
                                                            <div className="flex items-center gap-2">
                                                                {/* Перемикач валюти для конкретної серії */}
                                                                <div className="flex bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setBulkCartCurrencies(prev => ({ ...prev, [seriesCode]: "USD" }));
                                                                            setBulkCart([...bulkCart]); // примусове оновлення розрахунків
                                                                        }}
                                                                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold transition-all ${selectedCurrency === "USD" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" : "text-slate-400 dark:text-slate-500"}`}
                                                                    >
                                                                        USD
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setBulkCartCurrencies(prev => ({ ...prev, [seriesCode]: "UAH" }));
                                                                            setBulkCart([...bulkCart]);
                                                                        }}
                                                                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold transition-all ${selectedCurrency === "UAH" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" : "text-slate-400 dark:text-slate-500"}`}
                                                                    >
                                                                        UAH
                                                                    </button>
                                                                </div>

                                                                <input
                                                                    type="number"
                                                                    id={`price-${seriesCode}`}
                                                                    placeholder={selectedCurrency === "USD" ? "Ціна USD" : "Ціна UAH"}
                                                                    value={bulkCartPrices[seriesCode] || ""}
                                                                    onChange={(e) => {
                                                                        setBulkCartPrices(prev => ({ ...prev, [seriesCode]: e.target.value }));
                                                                    }}
                                                                    className="w-28 px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-bold text-emerald-600 dark:text-emerald-455 focus:outline-none focus:border-indigo-500 text-center shadow-xs font-mono"
                                                                />
                                                                <span className="text-xs text-slate-400 dark:text-slate-550 font-mono w-6 text-left">
                                                                    {selectedCurrency === "USD" ? "$" : "грн"}
                                                                </span>
                                                            </div>

                                                            {/* Маленька підказка конвертації під інпутом */}
                                                            {enteredPrice > 0 && (
                                                                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 font-bold block">
                                            {selectedCurrency === "USD"
                                                ? `(= ${Math.round(displayInUah).toLocaleString()} грн)`
                                                : `(= $${displayInUsd.toFixed(1)})`
                                            }
                                        </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-2">
                                                        {dresses.map((item) => (
                                                            <div key={item.id} className="bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs font-sans shadow-2xs">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-slate-700 dark:text-slate-300 capitalize">{item.color}</span>
                                                                    <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded font-mono font-bold">{item.size}</span>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setBulkCart(bulkCart.filter(c => c.id !== item.id))}
                                                                    className="text-slate-400 dark:text-slate-500 hover:text-rose-500 font-bold px-1 text-sm transition-colors"
                                                                >
                                                                    ×
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-col sm:flex-row justify-between items-center gap-3">
                                        <div className="text-left font-sans">
                                            <span className="text-xs text-slate-400 dark:text-slate-500 block">Загальна сума чека:</span>
                                            <strong className="text-xl text-slate-900 dark:text-white font-black">
                                                {(() => {
                                                    let totalUah = 0;
                                                    Object.keys(groupedBySeries).forEach(code => {
                                                        const input = document.getElementById(`price-${code}`) as HTMLInputElement;
                                                        const enteredPrice = input ? parseFloat(input.value) || 0 : 0;
                                                        const selectedCurrency = bulkCartCurrencies[code] || "UAH";

                                                        const uahPrice = selectedCurrency === "USD"
                                                            ? (enteredPrice * usdRate)
                                                            : enteredPrice;

                                                        totalUah += uahPrice * groupedBySeries[code].length;
                                                    });

                                                    const totalUsd = usdRate > 0 ? totalUah / usdRate : 0;

                                                    return (
                                                        <>
                                                            {Math.round(totalUah).toLocaleString("uk-UA")} грн
                                                            <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-455 ml-2">
                                        (${totalUsd.toLocaleString(undefined, { maximumFractionDigits: 1 })})
                                    </span>
                                                        </>
                                                    );
                                                })()}
                                            </strong>
                                            <span className="text-xs text-slate-400 dark:text-slate-500 block">Суконь у чеку: {bulkCart.length} шт.</span>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleExecuteBulkSale}
                                            className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-550 dark:hover:bg-indigo-650 text-white font-bold py-3 px-8 rounded-xl text-sm shadow-md shadow-indigo-600/10 dark:shadow-none transition-all"
                                        >
                                            🚀 Провести оптовий продаж ({bulkCart.length} шт.)
                                        </button>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                )}


                {/* ВКЛАДИНКА ПРОДАЖІВ */}
                {activeTab === "sales" && (
                    <div className="space-y-4 max-w-4xl mx-auto">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors relative">
                            <div>
                                <h2 className="text-xl font-bold text-slate-800 dark:text-white">📊 Історія та аналітика продажів</h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Перегляд звітів та каси за днями або за період</p>
                            </div>

                            {/* 🔽 DROPDOWN КНОПКА ТА ВИПАДАЮЧЕ МЕНЮ */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setShowAnalyticsDropdown(!showAnalyticsDropdown)}
                                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                                        startDate || endDate || salesDateSearch
                                            ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 shadow-xs"
                                            : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    }`}
                                >
                                    <span>📅</span>
                                    <span>
                        {startDate || endDate
                            ? `Період: ${startDate || "..."} — ${endDate || "..."}`
                            : salesDateSearch
                                ? `Дата: ${salesDateSearch}`
                                : "Фільтр та аналітика за період"
                        }
                    </span>
                                    <span className="text-[10px] text-slate-400">{showAnalyticsDropdown ? "▲" : "▼"}</span>
                                </button>

                                {/* 🌟 Вміст випадаючого меню (Dropdown) */}
                                {showAnalyticsDropdown && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-20"
                                            onClick={() => setShowAnalyticsDropdown(false)}
                                        />

                                        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-4 z-30 space-y-4 transition-all">
                                            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2.5">
                                                <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Фільтр за періодом</span>
                                                {(salesDateSearch || startDate || endDate) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => { setSalesDateSearch(""); setStartDate(""); setEndDate(""); }}
                                                        className="text-[11px] text-rose-500 hover:text-rose-700 font-semibold"
                                                    >
                                                        Скинути фільтр ❌
                                                    </button>
                                                )}
                                            </div>

                                            {/* Форма вибору періоду З ... ПО ... */}
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Діапазон дат (З ... ПО ...)</label>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div>
                                                        <span className="text-[10px] text-slate-400 block mb-0.5">З дати:</span>
                                                        <input
                                                            type="date"
                                                            value={startDate}
                                                            onChange={(e) => {
                                                                setStartDate(e.target.value);
                                                                setSalesDateSearch("");
                                                            }}
                                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white font-mono shadow-2xs dark:[&::-webkit-calendar-picker-indicator]:invert"
                                                        />
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] text-slate-400 block mb-0.5">По дату:</span>
                                                        <input
                                                            type="date"
                                                            value={endDate}
                                                            onChange={(e) => {
                                                                setEndDate(e.target.value);
                                                                setSalesDateSearch("");
                                                            }}
                                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white font-mono shadow-2xs dark:[&::-webkit-calendar-picker-indicator]:invert"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Або вибір одного дня */}
                                            <div className="space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                                                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Або пошук за 1 конкретний день:</label>
                                                <input
                                                    type="date"
                                                    value={salesDateSearch}
                                                    onChange={(e) => {
                                                        setSalesDateSearch(e.target.value);
                                                        setStartDate("");
                                                        setEndDate("");
                                                    }}
                                                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white font-mono shadow-2xs dark:[&::-webkit-calendar-picker-indicator]:invert"
                                                />
                                            </div>

                                            {/* 📈 АНАЛІТИЧНИЙ ПІДСУМОК (ЧИСТИЙ JSX БЕЗ ІНЛАЙН ФУНКЦІЙ) */}
                                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 rounded-xl space-y-2">
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                                    📈 Підсумок {startDate || endDate ? "за обраний період" : salesDateSearch ? "за обрану дату" : "за весь час"}:
                                </span>
                                                <div className="grid grid-cols-2 gap-2 text-xs">
                                                    <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                                                        <span className="text-slate-400 text-[10px] block">Продано:</span>
                                                        <strong className="text-indigo-600 dark:text-indigo-400 font-bold font-mono text-sm">
                                                            {salesAnalytics.totalDresses} шт.
                                                        </strong>
                                                    </div>
                                                    <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                                                        <span className="text-slate-400 text-[10px] block">Каса:</span>
                                                        <strong className="text-emerald-600 dark:text-emerald-450 font-bold text-sm block leading-tight">
                                                            {Math.round(salesAnalytics.totalUah).toLocaleString("uk-UA")} грн
                                                        </strong>
                                                        <span className="text-[10px] font-mono text-slate-400 block">
                                            (${salesAnalytics.totalUsd.toLocaleString(undefined, { maximumFractionDigits: 1 })})
                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* СПИСОК ПРОДАЖІВ (ВИКОРИСТОВУЄ ВЖЕ ВІДФІЛЬТРОВАНІ ДНІ) */}
                        {salesDays.length === 0 ? (
                            <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 text-center shadow-sm">
                                <span className="text-3xl">📁</span>
                                <p className="text-slate-400 dark:text-slate-500 text-sm mt-2">Поки що немає жодної проданої сукні.</p>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {salesAnalytics.filteredDays.length === 0 ? (
                                    <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 text-center shadow-sm text-slate-400 dark:text-slate-500 text-sm">
                                        🔍 За вказаний період чи дату продажів не знайдено.
                                    </div>
                                ) : (
                                    salesAnalytics.filteredDays.map((day) => {
                                        const isExpanded = expandedDate === day.sale_date;

                                        const dayTotalUah = day.dresses ? day.dresses.reduce((sum, d) => sum + (Number(d.sold_price) || 0), 0) : Number(day.total_day_price || 0);
                                        const dayTotalUsd = usdRate > 0 ? dayTotalUah / usdRate : 0;

                                        return (
                                            <div key={day.sale_date} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm transition-all">
                                                <button type="button" onClick={() => toggleDateFolder(day.sale_date)} className={`w-full flex items-center justify-between p-4 text-left transition-colors ${isExpanded ? "bg-slate-50/80 dark:bg-slate-950/40" : "hover:bg-slate-50/50 dark:hover:bg-slate-800/30"}`}>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-xl">{isExpanded ? "📂" : "📁"}</span>
                                                        <div>
                                                            <span className="font-semibold text-slate-700 dark:text-slate-300 block">{new Date(day.sale_date).toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" })}</span>
                                                            <span className="text-xs text-slate-400 dark:text-slate-500">Календарний день продажу</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                        <span className="bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full text-xs font-bold border border-indigo-100 dark:border-indigo-900">
                                            Продано: {day.dresses ? day.dresses.length : day.total_count} шт.
                                        </span>
                                                        <span className="text-slate-400 dark:text-slate-500 text-xs">{isExpanded ? "▲" : "▼"}</span>
                                                    </div>
                                                </button>

                                                {isExpanded && day.dresses && (
                                                    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/10 p-3">
                                                        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                                                            <table className="w-full text-left border-collapse text-xs md:text-sm">
                                                                <thead>
                                                                <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                                                                    <th className="p-2.5 font-semibold">ID</th>
                                                                    <th className="p-2.5 font-semibold">Код серії</th>
                                                                    <th className="p-2.5 font-semibold">Назва моделі/Нотатка</th>
                                                                    <th className="p-2.5 font-semibold">Колір</th>
                                                                    <th className="p-2.5 font-semibold">Розмір</th>
                                                                    <th className="p-2.5 font-semibold text-right">Ціна продажу</th>
                                                                </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-350 font-mono">
                                                                {day.dresses.map((dress) => {
                                                                    const isEditingThis = editingDressId === dress.id;

                                                                    return (
                                                                        <tr key={dress.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                                                            <td className="p-2.5 text-slate-400 dark:text-slate-500 font-bold">#{dress.id}</td>
                                                                            <td className="p-2.5 text-indigo-600 dark:text-indigo-400 font-bold">{dress.code}</td>
                                                                            <td className="p-2.5 font-sans truncate max-w-[150px]">{dress.title}</td>
                                                                            <td className="p-2.5 font-sans capitalize">{dress.color}</td>
                                                                            <td className="p-2.5 font-bold"><span className="text-slate-700 dark:text-slate-300">{dress.size}</span></td>

                                                                            <td className="p-2.5 text-right font-sans">
                                                                                {isEditingThis ? (
                                                                                    <div className="flex flex-col items-end gap-1.5 justify-end">
                                                                                        <div className="flex items-center gap-1.5">
                                                                                            <div className="flex bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={() => setEditDressSaleCurrency("USD")}
                                                                                                    className={`px-1.5 py-0.5 rounded-md text-[8px] font-bold transition-all ${editDressSaleCurrency === "USD" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" : "text-slate-400"}`}
                                                                                                >
                                                                                                    USD
                                                                                                </button>
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={() => setEditDressSaleCurrency("UAH")}
                                                                                                    className={`px-1.5 py-0.5 rounded-md text-[8px] font-bold transition-all ${editDressSaleCurrency === "UAH" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" : "text-slate-400"}`}
                                                                                                >
                                                                                                    UAH
                                                                                                </button>
                                                                                            </div>

                                                                                            <input
                                                                                                type="number"
                                                                                                value={editDressSalePrice}
                                                                                                onChange={(e) => setEditDressSalePrice(e.target.value)}
                                                                                                className="w-20 px-1.5 py-1 text-xs border border-slate-200 dark:border-slate-700 dark:bg-slate-900 text-right rounded font-bold text-emerald-600 font-mono"
                                                                                            />
                                                                                            <span className="text-[10px] font-mono text-slate-400 w-5 text-left">
                                                                                {editDressSaleCurrency === "USD" ? "$" : "грн"}
                                                                            </span>
                                                                                        </div>

                                                                                        <div className="flex gap-1">
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => handleSaveDressSalePriceEdit(dress.id)}
                                                                                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] px-2 py-1 rounded font-bold"
                                                                                            >
                                                                                                💾 Ок
                                                                                            </button>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => setEditingDressId(null)}
                                                                                                className="bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 text-[10px] px-2 py-1 rounded font-semibold"
                                                                                            >
                                                                                                Скасувати
                                                                                            </button>
                                                                                        </div>
                                                                                    </div>
                                                                                ) : (
                                                                                    <div className="flex items-center justify-end gap-3.5">
                                                                                        <div>
                                                                                            <span className="text-emerald-600 dark:text-emerald-450 font-bold">{dress.sold_price.toLocaleString("uk-UA")} грн</span>
                                                                                            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono block">
                                                                                (${usdRate > 0 ? (dress.sold_price / usdRate).toFixed(1) : "0.0"})
                                                                            </span>
                                                                                        </div>

                                                                                        {isEditMode && (
                                                                                            <div className="flex gap-1.5 shrink-0">
                                                                                                <button
                                                                                                    type="button"
                                                                                                    title="Редагувати ціну продажу"
                                                                                                    onClick={() => {
                                                                                                        setEditingDressId(dress.id);
                                                                                                        setEditDressSalePrice(dress.sold_price.toString());
                                                                                                        setEditDressSaleCurrency("UAH");
                                                                                                    }}
                                                                                                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-500 dark:text-slate-450 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                                                                                                >
                                                                                                    ✏️
                                                                                                </button>
                                                                                                <button
                                                                                                    type="button"
                                                                                                    title="Скасувати продаж (повернути на склад)"
                                                                                                    onClick={() => handleCancelDressSale(dress.id)}
                                                                                                    className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-955/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 transition-colors"
                                                                                                >
                                                                                                    🗑️
                                                                                                </button>
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                                </tbody>
                                                            </table>
                                                        </div>

                                                        <div className="mt-2.5 text-right px-1">
                                                            <span className="text-xs text-slate-400 dark:text-slate-500 mr-1.5 font-medium">Каса за день:</span>
                                                            <strong className="text-base text-slate-800 dark:text-white font-extrabold">
                                                                {Math.round(dayTotalUah).toLocaleString("uk-UA")} грн
                                                                <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-450 ml-2">
                                                    (${dayTotalUsd.toLocaleString(undefined, { maximumFractionDigits: 1 })})
                                                </span>
                                                            </strong>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* ВКЛАДИНКА ДОДАВАННЯ ПОСТАВКИ */}
                {activeTab === "add" && (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm transition-colors">
                        <div className="border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Нова поставка суконь</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Внесіть дані про нову серію моделей</p>
                        </div>
                        {message.text && ( <div className={`mb-6 p-4 rounded-xl text-sm font-medium ${message.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900" : "bg-rose-50 dark:bg-rose-955/45 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900"}`}>{message.text}</div> )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-5">
                                <h2 className="text-lg font-semibold text-slate-800 dark:text-white">1. Інформація про серію</h2>
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Код серії (4-5 цифр)</label>
                                    <input type="text" maxLength={10} value={seriesCode} onChange={(e) => setSeriesCode(e.target.value.replace(/\D/g, ""))} placeholder="Наприклад: 4512" className="w-full px-4 py-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 dark:text-white transition-all font-mono" />
                                </div>
                                <div>
                                    {/* 💵 ОНОВЛЕНО: СТАТУС ВВЕДЕННЯ ЦІНИ ЗАКУПКИ В USD */}
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Ціна серії (в доларах, $)</label>
                                    <input type="number" value={seriesPrice} onChange={(e) => setSeriesPrice(e.target.value)} placeholder="0.00" className="w-full px-4 py-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 dark:text-white transition-all font-mono" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Назва моделі / Нотатка</label>
                                    <input type="text" value={seriesTitle} onChange={(e) => setSeriesTitle(e.target.value)} placeholder="Наприклад: Вечірня сукня" className="w-full px-4 py-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 dark:text-white transition-all" />
                                </div>
                            </div>

                            <div className="space-y-5 bg-slate-50/50 dark:bg-slate-950/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                                <h2 className="text-lg font-semibold text-slate-800 dark:text-white">2. Додавання суконь у серію</h2>
                                <form onSubmit={handleAddDressToList} className="grid grid-cols-2 gap-3 w-full">
                                    <div className="relative">
                                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Колір</label>
                                        <div className="grid grid-cols-[1fr_auto] gap-1 w-full">
                                            <input
                                                type="text"
                                                value={color}
                                                onChange={(e) => {
                                                    setColor(e.target.value);
                                                    setShowColorSuggestions(true);
                                                }}
                                                onFocus={() => setShowColorSuggestions(true)}
                                                placeholder="Червоний"
                                                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none text-black dark:text-white"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setIsColorLocked(!isColorLocked)}
                                                className={`px-3 py-2 flex items-center justify-center rounded-lg border text-sm transition-all ${isColorLocked ? "bg-indigo-50 dark:bg-indigo-950 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 font-bold" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400"}`}
                                            >
                                                {isColorLocked ? "🔒" : "🔓"}
                                            </button>
                                        </div>

                                        {/* 🌟 Розумні підказки підтримуваних кольорів */}
                                        {showColorSuggestions && (
                                            <>
                                                {/* Невидима підкладка для закриття списку при кліку повз нього */}
                                                <div
                                                    className="fixed inset-0 z-10"
                                                    onClick={() => setShowColorSuggestions(false)}
                                                />

                                                <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg max-h-48 overflow-y-auto z-20 divide-y divide-slate-150 dark:divide-slate-800 transition-colors">
                                                    {(() => {
                                                        // Якщо поле порожнє — показуємо всі кольори. Якщо ні — фільтруємо за введеним текстом.
                                                        const filteredColors = color.trim() === ""
                                                            ? SUPPORTED_COLORS
                                                            : SUPPORTED_COLORS.filter(supportedColor =>
                                                                supportedColor.toLowerCase().includes(color.toLowerCase())
                                                            );

                                                        if (filteredColors.length === 0) {
                                                            return (
                                                                <p className="text-[11px] text-slate-400 dark:text-slate-500 p-2.5 italic">
                                                                    Колір без індивідуального стилю (буде створено)...
                                                                </p>
                                                            );
                                                        }

                                                        return filteredColors.map((supportedColor) => {
                                                            const style = getColorStyle(supportedColor);
                                                            return (
                                                                <button
                                                                    key={supportedColor}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setColor(supportedColor);
                                                                        setShowColorSuggestions(false);
                                                                    }}
                                                                    className="w-full text-left px-3 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between transition-colors border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                                                >
                                                                    <div className="flex items-center gap-2">
                                                                        {/* Маленьке кольорове коло-індикатор із живим кольором із getColorStyle */}
                                                                        <span
                                                                            className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-3xs shrink-0"
                                                                            style={{ background: style.bg }}
                                                                        />
                                                                        <span className="capitalize font-medium">{supportedColor}</span>
                                                                    </div>
                                                                </button>
                                                            );
                                                        });
                                                    })()}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Розмір</label>
                                        <div className="grid grid-cols-[1fr_auto] gap-1 w-full">
                                            <input type="text" value={size} onChange={(e) => setSize(e.target.value)} placeholder="M" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none text-black dark:text-white" />
                                            <button type="button" onClick={() => setIsSizeLocked(!isSizeLocked)} className={`px-3 py-2 flex items-center justify-center rounded-lg border text-sm transition-all ${isSizeLocked ? "bg-indigo-50 dark:bg-indigo-950 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 font-bold" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400"}`}>{isSizeLocked ? "🔒" : "🔓"}</button>
                                        </div>
                                    </div>
                                    <button type="submit" className="col-span-2 mt-2 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-medium py-2 px-4 rounded-xl text-sm transition-all shadow-sm">+ Додати варіант сукні</button>
                                </form>

                                <div className="mt-4">
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Суконь у поставці: {itemsToCreate.length}</label>
                                    <div className="max-h-40 overflow-y-auto space-y-2 border border-slate-100 dark:border-slate-800 p-2 rounded-xl bg-white dark:bg-slate-900">
                                        {itemsToCreate.length === 0 ? ( <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">Список порожній.</p> ) : (
                                            itemsToCreate.map((item, index) => (
                                                <div key={index} className="flex justify-between items-center text-sm bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
                                                    <span>{item.color.charAt(0).toUpperCase() + item.color.slice(1)} — <strong className="font-semibold text-indigo-600 dark:text-indigo-400">{item.size}</strong></span>
                                                    <button onClick={() => setItemsToCreate(itemsToCreate.filter((_, i) => i !== index))} className="text-xs text-rose-500 hover:text-rose-700 font-medium">Видалити</button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                            <button onClick={handleSaveBatch} className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-550 dark:hover:bg-indigo-650 text-white font-semibold py-3 px-8 rounded-xl transition-all shadow-md">Зберегти поставку в базу</button>
                        </div>
                    </div>
                )}

                {/* ВКЛАДИНКА НАЯВНОСТІ (СКЛАД) */}
                {activeTab === "inventory" && (
                    <div className="space-y-4 max-w-4xl mx-auto">
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                                <div>
                                    <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                                        <span>📦 Поточний склад</span>
                                    </h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Усі сукні, які зараз є в наявності</p>
                                </div>

                                {/* 📊 ЛІЧИЛЬНИК ЗАГАЛЬНОЇ КІЛЬКОСТІ СУКОНЬ */}
                                <div className="flex items-center gap-2 bg-indigo-50/70 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900/60 px-4 py-2 rounded-xl self-start sm:self-auto">
                                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Всього на складі:</span>
                                    <span className="font-mono font-black text-indigo-600 dark:text-indigo-400 text-base">
                                        {inventoryAnalytics.hasSearchFilter ? (
                                            <>
                                                {inventoryAnalytics.filteredTotal}{" "}
                                                <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                                                    (з {inventoryAnalytics.grandTotal})
                                                </span>
                                            </>
                                        ) : (
                                            inventoryAnalytics.grandTotal
                                        )}
                                    </span>
                                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">шт.</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                                <div className="sm:col-span-2">
                                    <input
                                        type="text" value={invCodeSearch} onChange={(e) => setInvCodeSearch(e.target.value.replace(/\D/g, ""))}
                                        placeholder="🔍 Пошук за кодом серії"
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-sm focus:outline-none focus:border-indigo-500 text-black dark:text-white font-mono shadow-sm"
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <input type="date" value={invDateSearch} onChange={(e) => setInvDateSearch(e.target.value)} className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-sm focus:outline-none focus:border-indigo-500 dark:text-white shadow-sm dark:[&::-webkit-calendar-picker-indicator]:invert" />
                                    {(invCodeSearch || invDateSearch) && ( <button type="button" onClick={() => { setInvCodeSearch(""); setInvDateSearch(""); }} className="bg-rose-50 dark:bg-rose-955/40 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 px-3 rounded-xl text-sm hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors">❌</button> )}
                                </div>
                            </div>
                        </div>

                        {inventoryGroups.length === 0 ? (
                            <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 text-center shadow-sm"><p className="text-slate-400 dark:text-slate-500 text-sm">Склад порожній. Немає товарів у наявності.</p></div>
                        ) : (
                            <div className="space-y-2.5">
                                {inventoryGroups
                                    .filter(group => (!invCodeSearch || group.code.includes(invCodeSearch)) && (!invDateSearch || group.first_added === invDateSearch))
                                    .map((group) => {
                                        const isExpanded = expandedInventorySeries === group.code;
                                        const colorGroups: Record<string, { id: number; size: string }[]> = {};
                                        if (isExpanded && group.dresses) {
                                            group.dresses.forEach(d => {
                                                if (!colorGroups[d.color]) colorGroups[d.color] = [];
                                                colorGroups[d.color].push({ id: d.id, size: d.size });
                                            });
                                        }

                                        return (
                                            <div key={group.series_id} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm transition-all">
                                                {editingSeriesId === group.series_id ? (
                                                    /* 🌟 INLINE ФОРМА РЕДАГУВАННЯ СЕРІЇ */
                                                    <div className="p-4 bg-indigo-50/40 dark:bg-indigo-950/20 border-b border-indigo-100 dark:border-indigo-900/60 flex flex-col sm:flex-row items-center justify-between gap-3">
                                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full sm:w-auto">
                                                            <input type="text" value={editCode} onChange={(e) => setEditCode(e.target.value)} className="p-2 border dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-sm font-mono dark:text-white" placeholder="Код" />
                                                            <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="p-2 border dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-sm dark:text-white" placeholder="Модель/Нотатка" />
                                                            <input type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="p-2 border dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-sm font-mono text-emerald-700 dark:text-emerald-450 font-bold" placeholder="Ціна пачки $" />
                                                        </div>
                                                        <div className="flex gap-2 shrink-0 w-full sm:w-auto justify-end">
                                                            <button type="button" onClick={handleSaveSeriesEdit} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold">💾 Зберегти</button>
                                                            <button type="button" onClick={() => setEditingSeriesId(null)} className="bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-xl text-xs font-semibold">Скасувати</button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    /* СТАНДАРТНИЙ ВИГЛЯД РЯДКА */
                                                    <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between p-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800 last:border-0 gap-3">
                                                        <button type="button" onClick={() => toggleInventoryFolder(group.code)} className="flex-1 flex items-center gap-3 text-left">
                                                            <span className="text-xl">{isExpanded ? "📂" : "📁"}</span>
                                                            <div>
                                                            <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-base block">
                                                                Серія {group.code} <span className="font-sans font-normal text-slate-500 dark:text-slate-400 text-sm">— {group.title}</span>
                                                            </span>
                                                                <span className="text-xs text-slate-400 dark:text-slate-500">
                                                                Додано: {new Date(group.first_added).toLocaleDateString("uk-UA")} • Ціна серії: ${group.price}
                                                            </span>
                                                            </div>
                                                        </button>

                                                        <div className="flex items-center gap-2 justify-end">
                                                            <span className="bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 px-2.5 py-1 rounded-full text-xs font-bold border border-emerald-100 dark:border-emerald-900">В наявності: {group.total_count} шт.</span>

                                                            {/* 🌟 КНОПКИ З'ЯВЛЯЮТЬСЯ ТІЛЬКИ В РЕЖИМІ РЕДАГУВАННЯ */}
                                                            {isEditMode && (
                                                                <>
                                                                    <button type="button" onClick={() => handleStartEditSeries(group)} className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 px-2.5 py-1.5 rounded-lg text-slate-600 dark:text-slate-350 font-semibold transition-all">✏️ Редагувати</button>
                                                                    <button type="button" onClick={() => handleDeleteSeriesCompletely(group.series_id)} className="text-xs bg-rose-50 dark:bg-rose-955/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 font-semibold transition-all" title="Повне видалення">🗑️ Видалити серію</button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Вміст папки (Кольори та розміри) */}
                                                {isExpanded && group.dresses && (
                                                    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/10 p-4 space-y-3">
                                                        {Object.keys(colorGroups).length === 0 ? (
                                                            <p className="text-xs text-slate-400 dark:text-slate-500 italic">Усі сукні цієї серії продано</p>
                                                        ) : (
                                                            Object.entries(colorGroups).map(([colorName, items]) => {
                                                                // 🌟 Витягуємо динамічний стиль для плашки кольору з мапи
                                                                const style = getColorStyle(colorName);

                                                                return (
                                                                    <div key={colorName} className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center gap-3">
                                                                        {/* 🎨 Оновлена жива плашка кольору замість стандартної сірої */}
                                                                        <span
                                                                            className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border border-black/5 shadow-xs capitalize min-w-[100px] text-center drop-shadow-[0_0.5px_1px_rgba(0,0,0,0.1)] font-sans animate-fade"
                                                                            style={{
                                                                                background: style.bg,
                                                                                color: style.text
                                                                            }}
                                                                        >
                                                                        {colorName}
                                                                    </span>

                                                                        <div className="flex flex-wrap gap-1.5">
                                                                            {items.map((item) => (
                                                                                isEditMode ? (
                                                                                    /* 🛠️ Режим редагування: Кнопка-плашка для швидкого видалення штуки */
                                                                                    <button
                                                                                        key={item.id}
                                                                                        type="button"
                                                                                        onClick={() => handleDeleteSingleDress(item.id, group.code)}
                                                                                        title="Натисніть, щоб видалити цю сукню зі складу"
                                                                                        className="bg-rose-50 dark:bg-rose-955/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 font-mono text-xs font-extrabold px-2.5 py-1 rounded-md flex items-center gap-1 transition-all hover:scale-105"
                                                                                    >
                                                                                        {item.size} <span className="text-[10px] font-normal text-rose-400">×</span>
                                                                                    </button>
                                                                                ) : (
                                                                                    /* 🟢 Звичайний режим: Просто інформаційна плашка */
                                                                                    <span
                                                                                        key={item.id}
                                                                                        className="bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 font-mono text-xs font-extrabold px-2.5 py-1 rounded-md border border-indigo-100/70 dark:border-indigo-900/50"
                                                                                    >
                                                                                    {item.size}
                                                                                </span>
                                                                                )
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

export default App;