import React, { useMemo, useState } from "react";
import { Currency, SalesDaySummary } from "../../types";
import { getColorLabel } from "../../utils/colors.ts";
import { formatCurrencyUah, formatCurrencyUsd, formatDateUk } from "../../utils/formatters.ts";
import { dressService } from "../../services/dressService.ts";
import { useLanguage } from "../../i18n/LanguageContext";
import { interpolate } from "../../i18n/translations";

interface SalesTabProps
{
    salesDays: SalesDaySummary[];
    setSalesDays: React.Dispatch<React.SetStateAction<SalesDaySummary[]>>;
    usdRate: number;
    isEditMode: boolean;
    onRefreshAll: () => Promise<void>;
}

export function SalesTab({
                             salesDays,
                             setSalesDays,
                             usdRate,
                             isEditMode,
                             onRefreshAll,
                         } : SalesTabProps)
{
    const { language, t } = useLanguage();

    const [expandedDate, setExpandedDate] = useState<string | null>(null);
    const [salesDateSearch, setSalesDateSearch] = useState<string>("");
    const [startDate, setStartDate] = useState<string>("");
    const [endDate, setEndDate] = useState<string>("");
    const [showAnalyticsDropdown, setShowAnalyticsDropdown] = useState<boolean>(false);
    const [editingDressId, setEditingDressId] = useState<number | null>(null);
    const [editDressSalePrice, setEditDressSalePrice] = useState<string>("");
    const [editDressSaleCurrency, setEditDressSaleCurrency] = useState<Currency>("UAH");

    const salesAnalytics = useMemo(() =>
    {
        const normalizeDate = (dateStr: string) =>
        {
            if (!dateStr) return "";
            return dateStr.split("T")[0].split(" ")[0].trim();
        };

        const cleanStartDate = normalizeDate(startDate);
        const cleanEndDate = normalizeDate(endDate);
        const cleanSearchDate = normalizeDate(salesDateSearch);

        const filteredDays = salesDays.filter(day =>
        {
            const dayDate = normalizeDate(day.sale_date);
            if (cleanSearchDate) return dayDate === cleanSearchDate;
            if (cleanStartDate && dayDate < cleanStartDate) return false;
            return !(cleanEndDate && dayDate > cleanEndDate);
        });

        let totalDresses = 0;
        let totalUah = 0;

        filteredDays.forEach(day =>
        {
            totalDresses += Number(day.total_count) || 0;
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

    const toggleDateFolder = async (dateStr: string) =>
    {
        if (expandedDate === dateStr)
        {
            setExpandedDate(null);
            return;
        }
        try
        {
            const dressesRes = await dressService.getSoldDressesByDate(dateStr);
            setSalesDays(prev =>
                prev.map(day => (day.sale_date === dateStr ? { ...day, dresses: dressesRes } : day))
            );
            setExpandedDate(dateStr);
        }
        catch (err)
        {
            console.error("Помилка завантаження суконь за день:", err);
        }
    };

    const handleSaveDressSalePriceEdit = async (dressId: number) =>
    {
        const parsedPrice = parseFloat(editDressSalePrice);
        if (isNaN(parsedPrice) || parsedPrice < 0)
        {
            alert(t.sales.alertInvalidPrice);
            return;
        }

        try
        {
            const finalPriceInUah = editDressSaleCurrency === "USD"
                ? Math.round(parsedPrice * usdRate)
                : parsedPrice;

            await dressService.updateSoldDressPrice(dressId, finalPriceInUah);

            setEditingDressId(null);
            setExpandedDate(null);
            await onRefreshAll();
        }
        catch (err)
        {
            console.error("Помилка збереження ціни продажу:", err);
            alert(t.sales.alertSaveError);
        }
    };

    const handleCancelDressSale = async (dressId: number) =>
    {
        if (!window.confirm(t.sales.confirmCancelSale)) return;
        try
        {
            await dressService.updateDressSaleStatus(dressId, 0, null, null);
            setExpandedDate(null);
            await onRefreshAll();
        }
        catch (err)
        {
            console.error("Помилка скасування продажу:", err);
            alert(t.sales.alertCancelError);
        }
    };

    return (
        <div className="space-y-4 max-w-4xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors relative">
                <div>
                    <h2 className="text-xl font-bold text-slate-800 dark:text-white">{t.sales.title}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.sales.subtitle}</p>
                </div>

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
                                ? interpolate(t.sales.filterPeriod, { start: startDate || "...", end: endDate || "..." })
                                : salesDateSearch
                                    ? interpolate(t.sales.filterDate, { date: salesDateSearch })
                                    : t.sales.filterDefault
                            }
                        </span>
                        <span className="text-[10px] text-slate-400">{showAnalyticsDropdown ? "▲" : "▼"}</span>
                    </button>

                    {showAnalyticsDropdown && (
                        <>
                            <div
                                className="fixed inset-0 z-20"
                                onClick={() => setShowAnalyticsDropdown(false)}
                            />

                            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-4 z-30 space-y-4 transition-all">
                                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2.5">
                                    <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">{t.sales.dropdownTitle}</span>
                                    {(salesDateSearch || startDate || endDate) && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                            {
                                                setSalesDateSearch("");
                                                setStartDate("");
                                                setEndDate("");
                                            }}
                                            className="text-[11px] text-rose-500 hover:text-rose-700 font-semibold"
                                        >
                                            {t.sales.resetFilter}
                                        </button>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">{t.sales.dateRangeLabel}</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <span className="text-[10px] text-slate-400 block mb-0.5">{t.sales.fromDate}</span>
                                            <input
                                                type="date"
                                                value={startDate}
                                                onChange={(e) =>
                                                {
                                                    setStartDate(e.target.value);
                                                    setSalesDateSearch("");
                                                }}
                                                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white font-mono shadow-2xs dark:[&::-webkit-calendar-picker-indicator]:invert"
                                            />
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block mb-0.5">{t.sales.toDate}</span>
                                            <input
                                                type="date"
                                                value={endDate}
                                                onChange={(e) =>
                                                {
                                                    setEndDate(e.target.value);
                                                    setSalesDateSearch("");
                                                }}
                                                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white font-mono shadow-2xs dark:[&::-webkit-calendar-picker-indicator]:invert"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">{t.sales.singleDateLabel}</label>
                                    <input
                                        type="date"
                                        value={salesDateSearch}
                                        onChange={(e) =>
                                        {
                                            setSalesDateSearch(e.target.value);
                                            setStartDate("");
                                            setEndDate("");
                                        }}
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white font-mono shadow-2xs dark:[&::-webkit-calendar-picker-indicator]:invert"
                                    />
                                </div>

                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 rounded-xl space-y-2">
                                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                                        {startDate || endDate ? t.sales.summaryPeriod : salesDateSearch ? t.sales.summaryDate : t.sales.summaryAll}
                                    </span>
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                                            <span className="text-slate-400 text-[10px] block">{t.sales.soldLabel}</span>
                                            <strong className="text-indigo-600 dark:text-indigo-400 font-bold font-mono text-sm">
                                                {salesAnalytics.totalDresses} {t.common.pcs}
                                            </strong>
                                        </div>
                                        <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                                            <span className="text-slate-400 text-[10px] block">{t.sales.revenueLabel}</span>
                                            <strong className="text-emerald-600 dark:text-emerald-450 font-bold text-sm block leading-tight">
                                                {formatCurrencyUah(salesAnalytics.totalUah, language)}
                                            </strong>
                                            <span className="text-[10px] font-mono text-slate-400 block">
                                                ({formatCurrencyUsd(salesAnalytics.totalUsd, language)})
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {salesDays.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 text-center shadow-sm">
                    <span className="text-3xl">📁</span>
                    <p className="text-slate-400 dark:text-slate-500 text-sm mt-2">{t.sales.emptySales}</p>
                </div>
            ) : (
                <div className="space-y-2.5">
                    {salesAnalytics.filteredDays.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 text-center shadow-sm text-slate-400 dark:text-slate-500 text-sm">
                            {t.sales.notFoundSales}
                        </div>
                    ) : (
                        salesAnalytics.filteredDays.map((day) =>
                        {
                            const isExpanded = expandedDate === day.sale_date;

                            const dayTotalUah = day.dresses
                                ? day.dresses.reduce((sum, d) => sum + (Number(d.sold_price) || 0), 0)
                                : Number(day.total_day_price || 0);
                            const dayTotalUsd = usdRate > 0 ? dayTotalUah / usdRate : 0;

                            return (
                                <div key={day.sale_date} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm transition-all">
                                    <button
                                        type="button"
                                        onClick={() => toggleDateFolder(day.sale_date)}
                                        className={`w-full flex items-center justify-between p-4 text-left transition-colors ${isExpanded ? "bg-slate-50/80 dark:bg-slate-950/40" : "hover:bg-slate-50/50 dark:hover:bg-slate-800/30"}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="text-xl">{isExpanded ? "📂" : "📁"}</span>
                                            <div>
                                                <span className="font-semibold text-slate-700 dark:text-slate-300 block">{formatDateUk(day.sale_date, language)}</span>
                                                <span className="text-xs text-slate-400 dark:text-slate-500">{t.sales.calendarDay}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full text-xs font-bold border border-indigo-100 dark:border-indigo-900">
                                                {interpolate(t.sales.soldBadge, { count: day.dresses ? day.dresses.length : day.total_count })}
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
                                                        <th className="p-2.5 font-semibold">{t.sales.colId}</th>
                                                        <th className="p-2.5 font-semibold">{t.sales.colCode}</th>
                                                        <th className="p-2.5 font-semibold">{t.sales.colTitle}</th>
                                                        <th className="p-2.5 font-semibold">{t.sales.colColor}</th>
                                                        <th className="p-2.5 font-semibold">{t.sales.colSize}</th>
                                                        <th className="p-2.5 font-semibold text-right">{t.sales.colPrice}</th>
                                                    </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-350 font-mono">
                                                    {day.dresses.map((dress) =>
                                                    {
                                                        const isEditingThis = editingDressId === dress.id;

                                                        return (
                                                            <tr key={dress.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                                                <td className="p-2.5 text-slate-400 dark:text-slate-500 font-bold">#{dress.id}</td>
                                                                <td className="p-2.5 text-indigo-600 dark:text-indigo-400 font-bold">{dress.code}</td>
                                                                <td className="p-2.5 font-sans truncate max-w-37.5">{dress.title}</td>
                                                                <td className="p-2.5 font-sans capitalize">{getColorLabel(dress.color, language)}</td>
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
                                                                                        {editDressSaleCurrency === "USD" ? "$" : t.common.uah}
                                                                                    </span>
                                                                            </div>

                                                                            <div className="flex gap-1">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleSaveDressSalePriceEdit(dress.id)}
                                                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] px-2 py-1 rounded font-bold"
                                                                                >
                                                                                    {t.common.saveShort}
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setEditingDressId(null)}
                                                                                    className="bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 text-[10px] px-2 py-1 rounded font-semibold"
                                                                                >
                                                                                    {t.common.cancel}
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex items-center justify-end gap-3.5">
                                                                            <div>
                                                                                <span className="text-emerald-600 dark:text-emerald-450 font-bold">{formatCurrencyUah((dress.sold_price ?? 0), language)}</span>
                                                                                <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono block">
                                                                                        (${usdRate > 0 ? ((dress.sold_price ?? 0) / usdRate).toFixed(1) : "0.0"})
                                                                                    </span>
                                                                            </div>

                                                                            {isEditMode && (
                                                                                <div className="flex gap-1.5 shrink-0">
                                                                                    <button
                                                                                        type="button"
                                                                                        title={t.sales.editPriceTitle}
                                                                                        onClick={() =>
                                                                                        {
                                                                                            setEditingDressId(dress.id);
                                                                                            setEditDressSalePrice((dress.sold_price ?? 0).toString());
                                                                                            setEditDressSaleCurrency("UAH");
                                                                                        }}
                                                                                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-500 dark:text-slate-450 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                                                                                    >
                                                                                        ✏️
                                                                                    </button>
                                                                                    <button
                                                                                        type="button"
                                                                                        title={t.sales.cancelSaleTitle}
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
                                                <span className="text-xs text-slate-400 dark:text-slate-500 mr-1.5 font-medium">{t.sales.dayRevenue}</span>
                                                <strong className="text-base text-slate-800 dark:text-white font-extrabold">
                                                    {formatCurrencyUah(dayTotalUah, language)}
                                                    <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-450 ml-2">
                                                        ({formatCurrencyUsd(dayTotalUsd, language)})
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
    );
}