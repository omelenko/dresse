import React, { createContext, useContext, useState, useEffect } from "react";
import { Language, translations, TranslationDict } from "./translations";

interface LanguageContextValue
{
    language: Language;
    setLanguage: (lang: Language) => void;
    t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode })
{
    const [language, setLanguageState] = useState<Language>(() =>
    {
        const saved = localStorage.getItem("language");
        if (saved === "uk" || saved === "en") return saved;
        return "uk";
    });

    useEffect(() =>
    {
        localStorage.setItem("language", language);
        document.documentElement.lang = language;
    }, [language]);

    const setLanguage = (lang: Language) =>
    {
        setLanguageState(lang);
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage, t: translations[language] }}>
    {children}
    </LanguageContext.Provider>
);
}

export function useLanguage(): LanguageContextValue
{
    const ctx = useContext(LanguageContext);
    if (!ctx)
    {
        throw new Error("useLanguage must be used within a LanguageProvider");
    }
    return ctx;
}