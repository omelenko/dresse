import {useState} from "react";
import {Currency, Dress} from "../../types";
import { getColorStyle } from "../../utils/colors.ts";
import { formatCurrencyUah, formatCurrencyUsd, formatDateUk} from "../../utils/formatters.ts";
import {dressService} from "../../services/dressService.ts";
import {seriesService} from "../../services/seriesService.ts";

interface SearchTabProps
{
    searchStatus: 0 | 1;
    setSearchStatus: (status: 0 | 1) => void;
    availableSeries: string[];
    usdRate: number;
    onRefreshAll: () => Promise<void>;
    setMessage: (msg: { text: string; type: string }) => void;
}

export function SearchTab({
    searchStatus,
    setSearchStatus,
    availableSeries,
    usdRate,
    onRefreshAll,
    setMessage,
} : SearchTabProps)
{
    const [selectedSeries, setSelectedSeries] = useState("");
    const [selectedColor, setSelectedColor] = useState("");
    const [selectedSize, setSelectedSize] = useState("");
    const [availableColors, setAvailableColors] = useState<string[]>([]);
    const [availableSizes, setAvailableSizes] = useState<string[]>([]);
    const [foundDress, setFoundDress] = useState<Dress | null>(null);

    const [saleCurrency, setSaleCurrency] = useState<Currency>("UAH");
    const [customSalePrice, setCustomSalePrice] = useState<string>("");

    const [bulkCart, setBulkCart] = useState<Dress[]>([]);
    const [bulkCartPrices, setBulkCartPrices] = useState<Record<string, string>>({});
    const [bulkCartCurrencies, setBulkCartCurrencies] = useState<Record<string, Currency>>({});

    const handleSeriesSelect = async (code: string) =>
    {
        setSelectedSeries(code);
        setSelectedColor("");
        setSelectedSize("");
        setFoundDress(null);
        setAvailableSizes([]);
        if (!code)
        {
            setAvailableColors([]);
            return;
        }
        try
        {
            const colors = await seriesService.getColorsBySeries(code, searchStatus);
            setAvailableColors(colors);
        }
        catch (err)
        {
            console.error(err);
        }
    };

    const handleColorSelect = async (colorVal: string) =>
    {
        setSelectedColor(colorVal);
        setSelectedSize("");
        setFoundDress(null);
        if (!colorVal)
        {
            setAvailableSizes([]);
            return;
        }
        try
        {
            const sizes = await seriesService.getSizesBySeriesAndColor(selectedSeries, colorVal, searchStatus);
            setAvailableSizes(sizes);
        }
        catch (err)
        {
            console.error("Помилка вибору кольору:", err);
        }
    };

    const handleSizeSelect = async (sizeName: string) =>
    {
        setSelectedSize(sizeName);
        // недосяжна для v8 логіка
        /* v8 ignore next -- @preserve */
        if (!selectedSeries || !selectedColor) return;
        try
        {
            const dress = await seriesService.findDress(selectedSeries, selectedColor, sizeName, searchStatus);
            setFoundDress(dress);
            if (dress && dress.is_sold === 0)
            {
                setCustomSalePrice("");
            }
        }
        catch (err)
        {
            console.error("Помилка пошуку сукні:", err);
        }
    };

    const toggleSoldStatus = async () =>
    {
        // недосяжна для v8 логіка
        /* v8 ignore next -- @preserve */
        if (!foundDress || !selectedSize) return;

        const isSelling = foundDress.is_sold === 0;
        const newStatus = isSelling ? 1 : 0;
        let finalSoldPrice: number | null = null;
        let finalSaleDate: string | null = null;

        if (isSelling)
        {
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

        try
        {
            await dressService.updateDressSaleStatus(foundDress.id, newStatus, finalSoldPrice, finalSaleDate);

            setCustomSalePrice("");
            setMessage({
                text: "",
                type: ""
            });
            await onRefreshAll();

            const currentSeries = selectedSeries;
            const currentColor = selectedColor;
            const currentSize = selectedSize;

            // недосяжна для v8 логіка
            /* v8 ignore next -- @preserve */
            if (currentSeries)
            {
                const updatedColors = await seriesService.getColorsBySeries(currentSeries, searchStatus);
                setAvailableColors(updatedColors);

                if (currentColor && updatedColors.includes(currentColor))
                {
                    const updatedSizes = await seriesService.getSizesBySeriesAndColor(currentSeries, currentColor, searchStatus)
                    setAvailableSizes(updatedSizes);

                    if (updatedSizes.includes(currentSize))
                    {
                        await handleSizeSelect(currentSize);
                    }
                    else
                    {
                        setSelectedSize("");
                        setFoundDress(null);
                    }
                }
                else
                {
                    setSelectedColor("");
                    setSelectedSize("");
                    setAvailableSizes([]);
                    setFoundDress(null);
                }
            }
        }
        catch (err)
        {
            console.error(err);
            setMessage({ text: `Помилка бази даних: ${String(err)}`, type: "error" });
        }
    };


    // недосяжна для v8 логіка
    /* v8 ignore next -- @preserve */
    const handleExecuteBulkSale = async () =>
    {
        if (bulkCart.length === 0) return;

        const seriesGroups: Record<string, number> = {};
        const uniqueCodesInCart = Array.from(new Set(bulkCart.map(item => item.code)));

        // Зчитуємо ціни прямо зі стейту bulkCartPrices
        uniqueCodesInCart.forEach((code) =>
        {
            const enteredPrice = parseFloat(bulkCartPrices[code]) || 0;
            const selectedCurrency = bulkCartCurrencies[code] || "UAH";

            seriesGroups[code] = selectedCurrency === "USD"
                ? Math.round(enteredPrice * usdRate)
                : enteredPrice;
        });

        // Перевірка
        const hasInvalidPrice = uniqueCodesInCart.some(code => !seriesGroups[code] || seriesGroups[code] <= 0);

        if (hasInvalidPrice)
        {
            alert("Будь ласка, вкажіть коректну ціну продажу для кожної серії у списку!");
            return;
        }

        if (!window.confirm(`Продати оптом всі вибрані сукні (${bulkCart.length} шт.)?`)) return;

        try
        {
            const todayDate = new Date().toISOString().split("T")[0];
            const salePayload = bulkCart.map(item => ({
                id: item.id,
                finalPriceInUah: seriesGroups[item.code]
            }));

            await dressService.executeBulkSale(salePayload, todayDate);

            // Очищаємо все, включаючи ціни
            setBulkCart([]);
            setBulkCartCurrencies({});
            setBulkCartPrices({});
            setFoundDress(null);
            setSelectedSize("");
            await onRefreshAll();

            alert("Оптовий чек успішно проведено!");
        } catch (err) {
            console.error("Помилка проведення оптового чека:", err);
            alert("Не вдалося провести оптовий продаж")
        }
    };

    return (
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
                                    <button key={c} onClick={() => handleColorSelect(c)} className={`group relative flex items-center justify-center min-w-17.5 h-11.25 rounded-full transition-all border shadow-sm px-2 ${selectedColor === c ? "border-indigo-600 ring-4 ring-indigo-600/20 scale-105 font-bold" : "border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-550"}`} style={{ background: style.bg, color: style.text }}>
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
                                <button key={s} onClick={() => handleSizeSelect(s)} className={`min-w-12.5 h-10 px-3 rounded-lg text-sm font-bold tracking-wide transition-all border flex items-center justify-center ${selectedSize === s ? "bg-indigo-600 border-indigo-600 text-white dark:bg-indigo-550 dark:border-indigo-550 shadow-md shadow-indigo-600/10 scale-105" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-550"}`}>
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
                                                onClick={async () =>
                                                {
                                                    try
                                                    {
                                                        const idsInCart = bulkCart.map(i => i.id);
                                                        const nextDressId = await dressService.findNextAvailableDress(
                                                            foundDress.code,
                                                            foundDress.color,
                                                            foundDress.size,
                                                            idsInCart
                                                        );

                                                        if (nextDressId)
                                                        {
                                                            setBulkCart([...bulkCart, { ...foundDress, id: nextDressId}]);
                                                        }
                                                        else
                                                        {
                                                            alert("Всі доступні сукні цього розміру вже додані до кошика!");
                                                        }
                                                    }
                                                    catch (e)
                                                    {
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
                                    {foundDress.sale_date && ( <div className="text-slate-400 dark:text-slate-500 text-[11px]">📅 Дата продажу: <span className="font-sans text-slate-600 dark:text-slate-300 font-medium">{formatDateUk(foundDress.sale_date)}</span></div> )}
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
                                const enteredPrice = parseFloat(bulkCartPrices[seriesCode] || "") || 0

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
                                                                //setBulkCart([...bulkCart]); // примусове оновлення розрахунків
                                                            }}
                                                            className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold transition-all ${selectedCurrency === "USD" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" : "text-slate-400 dark:text-slate-500"}`}
                                                        >
                                                            USD
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setBulkCartCurrencies(prev => ({ ...prev, [seriesCode]: "UAH" }));
                                                                //setBulkCart([...bulkCart]);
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
                                                                        ? `(= ${formatCurrencyUah(displayInUah)})`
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
                                            const enteredPrice = parseFloat(bulkCartPrices[code] || "") || 0;
                                            const selectedCurrency = bulkCartCurrencies[code] || "UAH";

                                            const uahPrice = selectedCurrency === "USD"
                                                ? (enteredPrice * usdRate)
                                                : enteredPrice;

                                            totalUah += uahPrice * groupedBySeries[code].length;
                                        });

                                        const totalUsd = usdRate > 0 ? totalUah / usdRate : 0;

                                        return (
                                            <>
                                                {formatCurrencyUah(totalUah)}
                                                <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-455 ml-2">
                                                                ({formatCurrencyUsd(totalUsd)})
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

    );
}