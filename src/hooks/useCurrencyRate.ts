import { useState, useEffect, useCallback } from "react";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

interface NbuRateResponse {
    rate: number;
    [key: string]: unknown;
}

export function useCurrencyRate(defaultRate = 41.5) {
    const [usdRate, setUsdRate] = useState<number>(defaultRate);
    const [isRateLoading, setIsRateLoading] = useState<boolean>(true);
    const [rateError, setRateError] = useState<string | null>(null);

    const fetchRate = useCallback(async () => {
        try {
            setIsRateLoading(true);
            const response = await tauriFetch(
                "https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&type=json",
                {
                    method: "GET",
                    headers: { Accept: "application/json" }
                }
            );

            if (!response.ok) {
                const errMsg = `Сервер НБУ повернув статус: ${response.status}`
                console.warn(`[useCurrencyRate] ${errMsg}`);
                return;
            }

            const resData = await response.json();
            const data: NbuRateResponse[] = Array.isArray(resData)
                ? resData
                : (resData as { data: NbuRateResponse[] }).data;

            if (data && data.length > 0) {
                const rawRate = data[0].rate;
                if (rawRate) {
                    const officialRate = rawRate;
                    if (!isNaN(officialRate) && officialRate > 0) {
                        const roundedRate = Math.round(officialRate * 100) / 100;
                        setUsdRate(roundedRate);
                        return;
                    }
                }
            }
            const formatError = "Некоректний формат відповіді API"
            console.warn(`[useCurrencyRate] ${formatError}`);
            setRateError(formatError);
        }
        catch (err)
        {
            const networkError = err instanceof Error ? err.message : String(err);
            console.warn(`[useCurrencyRate] Мережева помилка при отриманні курсу: ${networkError}`);
            setRateError(networkError);
        }
        finally
        {
            setIsRateLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchRate();
    }, [fetchRate]);

    return {
        usdRate,
        setUsdRate,
        isRateLoading,
        rateError,
        refreshRate: fetchRate
    };
}