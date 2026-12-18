import React, { useMemo, useState } from "react";
import { InventoryGroup } from "../../types";
import { getColorLabel, getColorStyle } from "../../utils/colors.ts";
import { formatDateUk } from "../../utils/formatters.ts";
import { dressService } from "../../services/dressService.ts";
import { seriesService } from "../../services/seriesService.ts";
import { useLanguage } from "../../i18n/LanguageContext";
import { interpolate } from "../../i18n/translations";

interface InventoryTabProps
{
    inventoryGroups: InventoryGroup[];
    setInventoryGroups: React.Dispatch<React.SetStateAction<InventoryGroup[]>>;
    isEditMode: boolean;
    onRefreshAll: () => Promise<void>;
}

export function InventoryTab({
                                 inventoryGroups,
                                 setInventoryGroups,
                                 isEditMode,
                                 onRefreshAll,
                             } : InventoryTabProps)
{
    const { language, t } = useLanguage();

    const [invDateSearch, setInvDateSearch] = useState<string>("");
    const [invCodeSearch, setInvCodeSearch] = useState<string>("");
    const [expandedInventorySeries, setExpandedInventorySeries] = useState<string | null>(null);

    const [editingSeriesId, setEditingSeriesId] = useState<number | null>(null);
    const [editCode, setEditCode] = useState("");
    const [editTitle, setEditTitle] = useState("");
    const [editPrice, setEditPrice] = useState("");

    const inventoryAnalytics = useMemo(() =>
    {
        const grandTotal = inventoryGroups.reduce((sum, g) => sum + (g.total_count || 0), 0);

        const filteredGroups = inventoryGroups.filter(group =>
            (!invCodeSearch || group.code.includes(invCodeSearch)) &&
            (!invDateSearch || group.first_added === invDateSearch)
        );

        const filteredTotal = filteredGroups.reduce((sum, g) => sum + (g.total_count || 0), 0);

        return {
            grandTotal,
            filteredTotal,
            hasSearchFilter: Boolean(invCodeSearch || invDateSearch)
        };
    }, [inventoryGroups, invCodeSearch, invDateSearch]);

    const toggleInventoryFolder = async (code: string) =>
    {
        if (expandedInventorySeries === code)
        {
            setExpandedInventorySeries(null);
            return;
        }
        try
        {
            const res = await dressService.getDressesBySeriesCode(code);
            setInventoryGroups(prev => prev.map(item => item.code === code ? { ...item, dresses: res } : item));
            setExpandedInventorySeries(code);
        }
        catch (err)
        {
            console.error(err);
        }
    };

    const handleStartEditSeries = (group: InventoryGroup) =>
    {
        setEditingSeriesId(group.series_id);
        setEditCode(group.code);
        setEditTitle(group.title);
        setEditPrice(group.price.toString());
    };

    const handleSaveSeriesEdit = async () =>
    {
        if (!editCode.trim() || !editPrice || parseFloat(editPrice) <= 0 || editingSeriesId === null) return;
        try
        {
            await seriesService.updateSeries(editingSeriesId, editCode, editTitle, parseFloat(editPrice));
            setEditingSeriesId(null);
            setExpandedInventorySeries(null);
            await onRefreshAll();
        }
        catch (err)
        {
            console.error("Помилка редагування серії:", err);
        }
    };

    const handleDeleteSeriesCompletely = async (seriesId: number) =>
    {
        if (!window.confirm(t.inventory.confirmDeleteSeries)) return;
        try
        {
            await seriesService.deleteSeriesCompletely(seriesId);
            setExpandedInventorySeries(null);
            await onRefreshAll();
        }
        catch (err)
        {
            console.error("Помилка видалення серії:", err);
        }
    };

    const handleDeleteSingleDress = async (dressId: number, code: string) =>
    {
        if (!window.confirm(t.inventory.confirmDeleteDress)) return;
        try
        {
            await dressService.deleteDress(dressId);
            await onRefreshAll();
            const updatedDresses = await dressService.getDressesBySeriesCode(code);
            setInventoryGroups(prev => prev.map(item => item.code === code ? { ...item, dresses: updatedDresses } : item));
        }
        catch (err)
        {
            console.error("Помилка видалення сукні:", err);
        }
    };

    const filteredList = inventoryGroups.filter(
        (group) =>
            (!invCodeSearch || group.code.includes(invCodeSearch)) &&
            (!invDateSearch || group.first_added === invDateSearch)
    );

    return (
        <div className="space-y-4 max-w-4xl mx-auto">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                            <span>{t.inventory.title}</span>
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.inventory.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-2 bg-indigo-50/70 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900/60 px-4 py-2 rounded-xl self-start sm:self-auto">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t.inventory.totalInStock}</span>
                        <span className="font-mono font-black text-indigo-600 dark:text-indigo-400 text-base">
                            {inventoryAnalytics.hasSearchFilter ? (
                                <>
                                    {inventoryAnalytics.filteredTotal}{" "}
                                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                                        {interpolate(t.inventory.ofTotal, { total: inventoryAnalytics.grandTotal })}
                                    </span>
                                </>
                            ) : (
                                inventoryAnalytics.grandTotal
                            )}
                        </span>
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{t.common.pcs}</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                    <div className="sm:col-span-2">
                        <input
                            type="text"
                            value={invCodeSearch}
                            onChange={(e) => setInvCodeSearch(e.target.value.replace(/\D/g, ""))}
                            placeholder={t.inventory.searchCodePlaceholder}
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-sm focus:outline-none focus:border-indigo-500 text-black dark:text-white font-mono shadow-sm"
                        />
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="date"
                            value={invDateSearch}
                            onChange={(e) => setInvDateSearch(e.target.value)}
                            className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-sm focus:outline-none focus:border-indigo-500 dark:text-white shadow-sm dark:[&::-webkit-calendar-picker-indicator]:invert"
                        />
                        {(invCodeSearch || invDateSearch) && (
                            <button
                                type="button"
                                onClick={() =>
                                {
                                    setInvCodeSearch("");
                                    setInvDateSearch("");
                                }}
                                className="bg-rose-50 dark:bg-rose-955/40 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 px-3 rounded-xl text-sm hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
                            >
                                ❌
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {inventoryGroups.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 text-center shadow-sm">
                    <p className="text-slate-400 dark:text-slate-500 text-sm">{t.inventory.emptyStock}</p>
                </div>
            ) : (
                <div className="space-y-2.5">
                    {filteredList.map((group) =>
                    {
                        const isExpanded = expandedInventorySeries === group.code;
                        const colorGroups: Record<string, { id: number; size: string }[]> = {};
                        if (isExpanded && group.dresses)
                        {
                            group.dresses.forEach(d =>
                            {
                                if (!colorGroups[d.color]) colorGroups[d.color] = [];
                                colorGroups[d.color].push({ id: d.id, size: d.size });
                            });
                        }

                        return (
                            <div key={group.series_id} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm transition-all">
                                {editingSeriesId === group.series_id ? (
                                    <div className="p-4 bg-indigo-50/40 dark:bg-indigo-950/20 border-b border-indigo-100 dark:border-indigo-900/60 flex flex-col sm:flex-row items-center justify-between gap-3">
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full sm:w-auto">
                                            <input
                                                type="text"
                                                value={editCode}
                                                onChange={(e) => setEditCode(e.target.value)}
                                                className="p-2 border dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-sm font-mono dark:text-white"
                                                placeholder={t.inventory.editCodePlaceholder}
                                            />
                                            <input
                                                type="text"
                                                value={editTitle}
                                                onChange={(e) => setEditTitle(e.target.value)}
                                                className="p-2 border dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-sm dark:text-white"
                                                placeholder={t.inventory.editTitlePlaceholder}
                                            />
                                            <input
                                                type="number"
                                                value={editPrice}
                                                onChange={(e) => setEditPrice(e.target.value)}
                                                className="p-2 border dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-sm font-mono text-emerald-700 dark:text-emerald-450 font-bold"
                                                placeholder={t.inventory.editPricePlaceholder}
                                            />
                                        </div>
                                        <div className="flex gap-2 shrink-0 w-full sm:w-auto justify-end">
                                            <button
                                                type="button"
                                                onClick={handleSaveSeriesEdit}
                                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold"
                                            >
                                                {t.common.save}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingSeriesId(null)}
                                                className="bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-xl text-xs font-semibold"
                                            >
                                                {t.common.cancel}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between p-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800 last:border-0 gap-3">
                                        <button type="button" onClick={() => toggleInventoryFolder(group.code)} className="flex-1 flex items-center gap-3 text-left">
                                            <span className="text-xl">{isExpanded ? "📂" : "📁"}</span>
                                            <div>
                                                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-base block">
                                                    {t.common.series} {group.code} <span className="font-sans font-normal text-slate-500 dark:text-slate-400 text-sm">— {group.title}</span>
                                                </span>
                                                <span className="text-xs text-slate-400 dark:text-slate-500">
                                                    {t.inventory.addedPrefix} {formatDateUk(group.first_added, language)} • {t.inventory.seriesPricePrefix} ${group.price}
                                                </span>
                                            </div>
                                        </button>

                                        <div className="flex items-center gap-2 justify-end">
                                            <span className="bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 px-2.5 py-1 rounded-full text-xs font-bold border border-emerald-100 dark:border-emerald-900">
                                                {interpolate(t.inventory.inStockBadge, { count: group.total_count })}
                                            </span>

                                            {isEditMode && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStartEditSeries(group)}
                                                        className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 px-2.5 py-1.5 rounded-lg text-slate-600 dark:text-slate-350 font-semibold transition-all"
                                                    >
                                                        {t.inventory.editBtn}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteSeriesCompletely(group.series_id)}
                                                        className="text-xs bg-rose-50 dark:bg-rose-955/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 font-semibold transition-all"
                                                        title={t.inventory.deleteSeriesTitle}
                                                    >
                                                        {t.inventory.deleteSeriesBtn}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {isExpanded && group.dresses && (
                                    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/10 p-4 space-y-3">
                                        {Object.keys(colorGroups).length === 0 ? (
                                            <p className="text-xs text-slate-400 dark:text-slate-500 italic">{t.inventory.allSold}</p>
                                        ) : (
                                            Object.entries(colorGroups).map(([colorName, items]) =>
                                            {
                                                const style = getColorStyle(colorName);

                                                return (
                                                    <div key={colorName} className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center gap-3">
                                                        <span
                                                            className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border border-black/5 shadow-xs min-w-25 text-center drop-shadow-[0_0.5px_1px_rgba(0,0,0,0.1)] font-sans animate-fade"
                                                            style={{
                                                                background: style.bg,
                                                                color: style.text
                                                            }}
                                                        >
                                                            {getColorLabel(colorName, language)}
                                                        </span>

                                                        <div className="flex flex-wrap gap-1.5">
                                                            {items.map((item) => (
                                                                isEditMode ? (
                                                                    <button
                                                                        key={item.id}
                                                                        type="button"
                                                                        onClick={() => handleDeleteSingleDress(item.id, group.code)}
                                                                        title={t.inventory.deleteDressTitle}
                                                                        className="bg-rose-50 dark:bg-rose-955/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 font-mono text-xs font-extrabold px-2.5 py-1 rounded-md flex items-center gap-1 transition-all hover:scale-105"
                                                                    >
                                                                        {item.size} <span className="text-[10px] font-normal text-rose-400">×</span>
                                                                    </button>
                                                                ) : (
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
    );
}