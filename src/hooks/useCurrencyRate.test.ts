import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { useCurrencyRate } from "./useCurrencyRate";

vi.mock("@tauri-apps/plugin-http", () => ({
    fetch: vi.fn(),
}));

describe("useCurrencyRate", () =>
{
    beforeEach(() =>
    {
        vi.clearAllMocks();
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    it("loads and rounds rate from array response", async () =>
    {
        vi.mocked(tauriFetch).mockResolvedValue({
            ok: true,
            json: async () => [{ rate: 42.126 }],
        } as Response);

        const { result } = renderHook(() => useCurrencyRate());

        expect(result.current.isRateLoading).toBe(true);
        expect(result.current.usdRate).toBe(41.5);

        await waitFor(() =>
        {
            expect(result.current.isRateLoading).toBe(false);
        });

        expect(result.current.usdRate).toBe(42.13);
        expect(result.current.rateError).toBeNull();
    });

    it("loads rate from object response with data field and supports custom defaultRate", async () =>
    {
        vi.mocked(tauriFetch).mockResolvedValue({
            ok: true,
            json: async () => ({ data: [{ rate: 43.454 }] }),
        } as Response);

        const { result } = renderHook(() => useCurrencyRate(40));

        expect(result.current.usdRate).toBe(40);

        await waitFor(() =>
        {
            expect(result.current.isRateLoading).toBe(false);
        });

        expect(result.current.usdRate).toBe(43.45);
        expect(result.current.rateError).toBeNull();
    });

    it("handles non-ok HTTP status without throwing", async () =>
    {
        vi.mocked(tauriFetch).mockResolvedValue({
            ok: false,
            status: 503,
        } as Response);

        const { result } = renderHook(() => useCurrencyRate());

        await waitFor(() =>
        {
            expect(result.current.isRateLoading).toBe(false);
        });

        expect(result.current.usdRate).toBe(41.5);
        expect(result.current.rateError).toBeNull();
        expect(console.warn).toHaveBeenCalledWith(
            "[useCurrencyRate] Сервер НБУ повернув статус: 503"
        );
    });

    it("sets format error for empty array, missing rate, or negative rate", async () =>
    {
        vi.mocked(tauriFetch)
            .mockResolvedValueOnce({
                ok: true,
                json: async () => [],
            } as Response)
            .mockResolvedValueOnce({
                ok: true,
                json: async () => [{ rate: 0 }],
            } as Response)
            .mockResolvedValueOnce({
                ok: true,
                json: async () => [{ rate: -10 }],
            } as Response);

        const { result } = renderHook(() => useCurrencyRate());

        await waitFor(() =>
        {
            expect(result.current.isRateLoading).toBe(false);
        });
        expect(result.current.rateError).toBe("Некоректний формат відповіді API");

        await act(async () =>
        {
            await result.current.refreshRate();
        });
        expect(result.current.rateError).toBe("Некоректний формат відповіді API");

        await act(async () =>
        {
            await result.current.refreshRate();
        });
        expect(result.current.rateError).toBe("Некоректний формат відповіді API");
    });

    it("handles Error instance and non-Error rejection in catch block", async () =>
    {
        vi.mocked(tauriFetch)
            .mockRejectedValueOnce(new Error("Network down"))
            .mockRejectedValueOnce("Timeout string");

        const { result } = renderHook(() => useCurrencyRate());

        await waitFor(() =>
        {
            expect(result.current.isRateLoading).toBe(false);
        });
        expect(result.current.rateError).toBe("Network down");

        await act(async () =>
        {
            await result.current.refreshRate();
        });
        expect(result.current.rateError).toBe("Timeout string");
    });

    it("allows manual rate update via setUsdRate", async () =>
    {
        vi.mocked(tauriFetch).mockResolvedValue({
            ok: true,
            json: async () => [{ rate: 42 }],
        } as Response);

        const { result } = renderHook(() => useCurrencyRate());

        await waitFor(() =>
        {
            expect(result.current.isRateLoading).toBe(false);
        });

        act(() =>
        {
            result.current.setUsdRate(45.25);
        });

        expect(result.current.usdRate).toBe(45.25);
    });
});