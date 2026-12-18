import { SyntheticEvent, useState } from "react";
import { NewDressItem } from "../../types";
import { getColorLabel, getColorStyle, SUPPORTED_COLORS } from "../../utils/colors.ts";
import { seriesService } from "../../services/seriesService.ts";
import { useLanguage } from "../../i18n/LanguageContext";
import { interpolate } from "../../i18n/translations";

interface AddSupplyTabProps
{
    message: { text: string; type: string };
    setMessage: (msg: { text: string; type: string }) => void;
    onRefreshAll: () => Promise<void>;
}

export function AddSupplyTab({
                                 message,
                                 setMessage,
                                 onRefreshAll,
                             } : AddSupplyTabProps)
{
    const { language, t } = useLanguage();

    const [seriesCode, setSeriesCode] = useState("");
    const [seriesPrice, setSeriesPrice] = useState("");
    const [seriesTitle, setSeriesTitle] = useState("");
    const [color, setColor] = useState("");
    const [size, setSize] = useState("");

    const [itemsToCreate, setItemsToCreate] = useState<NewDressItem[]>([]);

    const [isColorLocked, setIsColorLocked] = useState<boolean>(true);
    const [isSizeLocked, setIsSizeLocked] = useState<boolean>(false);

    const [showColorSuggestions, setShowColorSuggestions] = useState<boolean>(false);

    const handleSaveBatch = async () =>
    {
        if (!seriesCode.trim() || itemsToCreate.length === 0)
        {
            const messageText = !seriesCode.trim()
                ? t.addSupply.errorNoCode
                : t.addSupply.errorNoDresses;
            setMessage({ text: messageText, type: "error" });
            return;
        }

        try
        {
            await seriesService.saveBatchSupply(seriesCode, seriesTitle, seriesPrice, itemsToCreate);

            setMessage({
                text: interpolate(t.addSupply.successSaved, {
                    code: seriesCode.trim(),
                    count: itemsToCreate.length,
                }),
                type: "success"
            });
            setSeriesCode("");
            setSeriesPrice("");
            setSeriesTitle("");
            setItemsToCreate([]);
            await onRefreshAll();
        }
        catch (error)
        {
            console.error("Помилка збереження поставки:", error);
            setMessage({
                text: interpolate(t.addSupply.errorPrefix, { error: String(error) }),
                type: "error"
            });
        }
    };

    const handleAddDressToList = (e: SyntheticEvent) =>
    {
        e.preventDefault();
        if (!color.trim() || !size.trim()) return;
        const formattedColor = color.trim().toLowerCase();
        const formattedSize = size.trim().toUpperCase();
        setItemsToCreate([...itemsToCreate, { color: formattedColor, size: formattedSize }]);
        if (!isColorLocked) setColor("");
        if (!isSizeLocked) setSize("");
    };

    return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm transition-colors">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.addSupply.title}</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t.addSupply.subtitle}</p>
            </div>
            {message.text && (
                <div className={`mb-6 p-4 rounded-xl text-sm font-medium ${message.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900" : "bg-rose-50 dark:bg-rose-955/45 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900"}`}>
                    {message.text}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-5">
                    <h2 className="text-lg font-semibold text-slate-800 dark:text-white">{t.addSupply.step1}</h2>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                            {t.addSupply.codeLabel}
                        </label>
                        <input
                            type="text"
                            maxLength={10}
                            value={seriesCode}
                            onChange={(e) => setSeriesCode(e.target.value.replace(/\D/g, ""))}
                            placeholder={t.addSupply.codePlaceholder}
                            className="w-full px-4 py-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 dark:text-white transition-all font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                            {t.addSupply.priceLabel}
                        </label>
                        <input
                            type="number"
                            value={seriesPrice}
                            onChange={(e) => setSeriesPrice(e.target.value)}
                            placeholder="0.00"
                            className="w-full px-4 py-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 dark:text-white transition-all font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                            {t.addSupply.titleLabel}
                        </label>
                        <input
                            type="text"
                            value={seriesTitle}
                            onChange={(e) => setSeriesTitle(e.target.value)}
                            placeholder={t.addSupply.titlePlaceholder}
                            className="w-full px-4 py-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 dark:text-white transition-all"
                        />
                    </div>
                </div>

                <div className="space-y-5 bg-slate-50/50 dark:bg-slate-950/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <h2 className="text-lg font-semibold text-slate-800 dark:text-white">{t.addSupply.step2}</h2>
                    <form onSubmit={handleAddDressToList} className="grid grid-cols-2 gap-3 w-full">
                        <div className="relative">
                            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                {t.addSupply.colorLabel}
                            </label>
                            <div className="grid grid-cols-[1fr_auto] gap-1 w-full">
                                <input
                                    type="text"
                                    value={color}
                                    onChange={(e) =>
                                    {
                                        setColor(e.target.value);
                                        setShowColorSuggestions(true);
                                    }}
                                    onFocus={() => setShowColorSuggestions(true)}
                                    placeholder={t.addSupply.colorPlaceholder}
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

                            {showColorSuggestions && (
                                <>
                                    <div
                                        className="fixed inset-0 z-10"
                                        onClick={() => setShowColorSuggestions(false)}
                                    />

                                    <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg max-h-48 overflow-y-auto z-20 divide-y divide-slate-150 dark:divide-slate-800 transition-colors">
                                        {(() =>
                                        {
                                            const query = color.trim().toLowerCase();
                                            const filteredColors = query === ""
                                                ? SUPPORTED_COLORS
                                                : SUPPORTED_COLORS.filter(supportedColor =>
                                                    supportedColor.toLowerCase().includes(query) ||
                                                    getColorLabel(supportedColor, language).toLowerCase().includes(query)
                                                );

                                            if (filteredColors.length === 0)
                                            {
                                                return (
                                                    <p className="text-[11px] text-slate-400 dark:text-slate-500 p-2.5 italic">
                                                        {t.addSupply.colorNoStyle}
                                                    </p>
                                                );
                                            }

                                            return filteredColors.map((supportedColor) =>
                                            {
                                                const style = getColorStyle(supportedColor);
                                                return (
                                                    <button
                                                        key={supportedColor}
                                                        type="button"
                                                        onClick={() =>
                                                        {
                                                            setColor(supportedColor);
                                                            setShowColorSuggestions(false);
                                                        }}
                                                        className="w-full text-left px-3 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between transition-colors border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-3xs shrink-0"
                                                                style={{ background: style.bg }}
                                                            />
                                                            <span className="capitalize font-medium">
                                                                {getColorLabel(supportedColor, language)}
                                                            </span>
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
                            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                {t.addSupply.sizeLabel}
                            </label>
                            <div className="grid grid-cols-[1fr_auto] gap-1 w-full">
                                <input
                                    type="text"
                                    value={size}
                                    onChange={(e) => setSize(e.target.value)}
                                    placeholder="M"
                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none text-black dark:text-white"
                                />
                                <button
                                    type="button"
                                    onClick={() => setIsSizeLocked(!isSizeLocked)}
                                    className={`px-3 py-2 flex items-center justify-center rounded-lg border text-sm transition-all ${isSizeLocked ? "bg-indigo-50 dark:bg-indigo-950 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 font-bold" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400"}`}
                                >
                                    {isSizeLocked ? "🔒" : "🔓"}
                                </button>
                            </div>
                        </div>
                        <button
                            type="submit"
                            className="col-span-2 mt-2 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-medium py-2 px-4 rounded-xl text-sm transition-all shadow-sm"
                        >
                            {t.addSupply.addVariantBtn}
                        </button>
                    </form>

                    <div className="mt-4">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                            {interpolate(t.addSupply.listCount, { count: itemsToCreate.length })}
                        </label>
                        <div className="max-h-40 overflow-y-auto space-y-2 border border-slate-100 dark:border-slate-800 p-2 rounded-xl bg-white dark:bg-slate-900">
                            {itemsToCreate.length === 0 ? (
                                <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">
                                    {t.addSupply.listEmpty}
                                </p>
                            ) : (
                                itemsToCreate.map((item, index) =>
                                {
                                    const label = getColorLabel(item.color, language);
                                    return (
                                        <div key={index} className="flex justify-between items-center text-sm bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
                                            <span>
                                                {label.charAt(0).toUpperCase() + label.slice(1)} — <strong className="font-semibold text-indigo-600 dark:text-indigo-400">{item.size}</strong>
                                            </span>
                                            <button
                                                onClick={() => setItemsToCreate(itemsToCreate.filter((_, i) => i !== index))}
                                                className="text-xs text-rose-500 hover:text-rose-700 font-medium"
                                            >
                                                {t.common.delete}
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                    onClick={handleSaveBatch}
                    className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-550 dark:hover:bg-indigo-650 text-white font-semibold py-3 px-8 rounded-xl transition-all shadow-md"
                >
                    {t.addSupply.saveBatchBtn}
                </button>
            </div>
        </div>
    );
}