import {useCallback, useEffect, useState} from "react";
import { initDatabase } from "./services/database.ts";
import { dressService } from "./services/dressService.ts";
import { seriesService } from "./services/seriesService.ts";
import { useCurrencyRate } from "./hooks/useCurrencyRate.ts";
import { InventoryGroup, SalesDaySummary, Theme } from "./types";
import { InventoryTab } from "./components/tabs/InventoryTab.tsx";
import { SalesTab } from "./components/tabs/SalesTab.tsx";
import { SearchTab } from "./components/tabs/SearchTab.tsx";
import { AddSupplyTab } from "./components/tabs/AddSupplyTab.tsx";

function App() {
    const [dbReady, setDbReady] = useState(false);
    const [activeTab, setActiveTab] = useState<"inventory" | "sales" | "search" | "add">("search");
    const [message, setMessage] = useState({text: "", type: ""});
    // --- СТАН ДЛЯ INLINE-РЕДАГУВАННЯ ---
    const [isEditMode, setIsEditMode] = useState<boolean>(false);
    const [searchStatus, setSearchStatus] = useState<0 | 1>(0);
    const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
    // --- ВАЛЮТНИЙ МОДУЛЬ ЧЕРЕЗ КАСТОМНИЙ ХУК ---
    const {usdRate, setUsdRate, isRateLoading} = useCurrencyRate(41.5);

    // --- СПІЛЬНІ ДАНІ ДЛЯ СИНХРОНІЗАЦІЇ ВКЛАДОК ---
    const [salesDays, setSalesDays] = useState<SalesDaySummary[]>([]);
    const [availableSeries, setAvailableSeries] = useState<string[]>([]);
    const [inventoryGroups, setInventoryGroups] = useState<InventoryGroup[]>([]);

    // Стан для теми: 'light' або 'dark'
    const [theme, setTheme] = useState<Theme>(() => {
        // Перевіряємо, чи користувач уже обирав тему раніше
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme as Theme;
        // Якщо ні, можна перевірити системні налаштування комп'ютера
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' as Theme : 'light' as Theme;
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

    // Єдиний метод синхронізації БД для всіх компонентів
    const refreshAllData = useCallback(async () =>
    {
        try
        {
            const [groups, sales, series] = await Promise.all([
                dressService.getInventoryGroups(),
                dressService.getSalesDaysSummary(),
                seriesService.getSeriesCodesByStatus(searchStatus)
            ]);
            setInventoryGroups(groups);
            setSalesDays(sales);
            setAvailableSeries(series);
        }
        catch (err)
        {
            console.error("Помилка синхронізації бази:", err);
        }
    }, [searchStatus]);

    // Синхронне перезавантаження фільтрів

    useEffect(() => {
        initDatabase()
            .then(() => setDbReady(true))
            .catch((err) => console.error("Помилка БД:", err));
    }, []);

    useEffect(() => {
        if (dbReady) {
            void refreshAllData();
        }
    }, [dbReady, refreshAllData]);

    if (!dbReady) {
        return (
            <div
                className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
                <p className="text-amber-500 animate-pulse font-medium">Завантаження бази даних...</p>
            </div>
        );
    }

    return (
        <div
            className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans transition-colors duration-200">
            {/* ГЛОБАЛЬНА НАВІГАЦІЯ З МОДУЛЕМ ВАЛЮТ */}
            <div
                className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm transition-colors">
                <div
                    className="max-w-4xl mx-auto px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex space-x-6">
                        <button
                            onClick={() => {
                                setActiveTab("inventory");
                                setMessage({text: "", type: ""});
                            }}
                            className={`py-4 font-semibold text-sm transition-all border-b-2 ${activeTab === "inventory" ? "border-indigo-650 text-indigo-650 dark:border-indigo-400 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
                        >
                            📦 Склад
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab("sales");
                                setMessage({text: "", type: ""});
                            }}
                            className={`py-4 font-semibold text-sm transition-all border-b-2 ${activeTab === "sales" ? "border-indigo-650 text-indigo-650 dark:border-indigo-400 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
                        >
                            💵 Продажі
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab("search");
                                setMessage({text: "", type: ""});
                            }}
                            className={`py-4 font-semibold text-sm transition-all border-b-2 ${activeTab === "search" ? "border-indigo-650 text-indigo-650 dark:border-indigo-400 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
                        >
                            🔍 Каталог та Облік
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab("add");
                                setMessage({text: "", type: ""});
                            }}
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
                                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"
                                      title="Увімкнено режим редагування"></span>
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

                                <div
                                    className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl z-40 space-y-4 animate-in fade-in slide-in-from-top-1 duration-100 transition-colors">
                                    <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                                        <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Панель
                                            керування</h4>
                                    </div>

                                    {/* 1. Блок зміни курсу валюти */}
                                    <div className="space-y-1.5">
                                        <label
                                            className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Курс
                                            долара ($):</label>
                                        <div
                                            className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800">
                                            <span
                                                className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase font-mono">1 USD =</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={isRateLoading ? 0 : usdRate}
                                                onChange={(e) => setUsdRate(parseFloat(e.target.value) || 0)}
                                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 text-center focus:outline-none focus:border-indigo-500"
                                            />
                                            <span
                                                className="text-xs font-bold text-slate-500 dark:text-slate-400">UAH</span>
                                        </div>
                                    </div>

                                    {/* 2. Блок увімкнення режиму редагування */}
                                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <label
                                            className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Режим
                                            редагування бази:</label>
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
                                            Дозволяє коригувати коди серій, ціни закупівлі, а також поштучно видаляти
                                            сукні зі складу.
                                        </p>
                                    </div>

                                    {/* 3. Блок перемикання теми */}
                                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <label
                                            className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Оформлення:</label>
                                        <div
                                            className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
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
                    <SearchTab
                        searchStatus={searchStatus}
                        setSearchStatus={setSearchStatus}
                        availableSeries={availableSeries}
                        usdRate={usdRate}
                        onRefreshAll={refreshAllData}
                        setMessage={setMessage}
                    >
                    </SearchTab>
                )}


                {/* ВКЛАДИНКА ПРОДАЖІВ */}
                {activeTab === "sales" && (
                    <SalesTab
                        salesDays={salesDays}
                        setSalesDays={setSalesDays}
                        usdRate={usdRate}
                        isEditMode={isEditMode}
                        onRefreshAll={refreshAllData}
                    >
                    </SalesTab>
                )}

                {/* ВКЛАДИНКА ДОДАВАННЯ ПОСТАВКИ */}
                {activeTab === "add" && (
                    <AddSupplyTab
                        message={message}
                        setMessage={setMessage}
                        onRefreshAll={refreshAllData}
                    >
                    </AddSupplyTab>
                )}

                {/* ВКЛАДИНКА НАЯВНОСТІ (СКЛАД) */}
                {activeTab === "inventory" && (
                    <InventoryTab
                        inventoryGroups={inventoryGroups}
                        setInventoryGroups={setInventoryGroups}
                        isEditMode={isEditMode}
                        onRefreshAll={refreshAllData}
                    >
                    </InventoryTab>
                )}
            </div>
        </div>
    );
}

export default App;