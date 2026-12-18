import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

vi.stubGlobal('alert', vi.fn());
vi.stubGlobal('confirm', vi.fn(() => true));

vi.mock('@tauri-apps/plugin-sql', () => ({
    default: {
        load: vi.fn(() => Promise.resolve({
            execute: vi.fn(() => Promise.resolve({ rowsAffected: 1 })),
            select: vi.fn(() => Promise.resolve([])),
        }))
    }
}));

// Заглушка для window.matchMedia (якої немає в JSDOM)
Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(), // застарілий метод
        removeListener: vi.fn(), // застарілий метод
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
});