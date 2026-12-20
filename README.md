# Dressè — Облік складу та продажів суконь / Dress Inventory & Sales Management

<p align="center">
  <img src="public/dresse-icon.svg" alt="Dressè Logo" width="96" height="96" />
</p>

<p align="center">
  <a href="#українська">🇺🇦 Українська</a> •
  <a href="#english">🇬🇧 English</a>
</p>

---

<a id="українська"></a>
## 🇺🇦 Українська

**Dressè** — це сучасний десктопний/веб-застосунок для обліку суконь, управління поставками, роздрібних і оптових продажів та аналітики виручки.

### ✨ Основні можливості
- **📦 Склад (`InventoryTab`):** перегляд усіх суконь у наявності, згрупованих за серіями, кольорами та розмірами; пошук за кодом серії та датою додавання; загальний лічильник залишків.
- **🔍 Каталог та облік (`SearchTab`):** швидкий каскадний пошук (Серія → Колір → Розмір) серед наявних або проданих позицій; оформлення роздрібного продажу (1 шт.) або формування **оптового чека** з гнучким вибором валюти (UAH/USD) для кожної серії.
- **💵 Продажі та аналітика (`SalesTab`):** календарна історія продажів по днях, фільтрація за конкретною датою або діапазоном дат, автоматичний підрахунок каси в гривнях та доларах.
- **➕ Нова поставка (`AddSupplyTab`):** швидке пакетне додавання серії та варіантів (колір/розмір) із блокуванням полів (🔒) та підказками кольорів.
- **⚙️ Панель керування:**
  - Автоматичне завантаження та ручне коригування курсу **USD → UAH**.
  - **Режим редагування бази** (коригування серій, цін продажу, поштучне видалення або скасування продажу).
  - Перемикання теми (**☀️ Світла / 🌙 Темна**) із збереженням у `localStorage`.
  - Повна локалізація інтерфейсу (**🇺🇦 Українська / 🇬🇧 English**).

### 🛠 Технології
- **Frontend:** React, TypeScript, Tailwind CSS
- **Desktop / DB:** Tauri, SQLite
- **Тестування:** Vitest, React Testing Library (**100% покриття коду**)

### 🚀 Встановлення та запуск

```bash
# 1. Встановити залежності
npm install

# 2. Запустити в режимі розробки (веб)
npm run dev

# 3. Запустити десктопний застосунок (Tauri)
npm run tauri dev

# 4. Зібрати проєкт
npm run build
```

### 🧪 Тести та покриття

```bash
# Запустити тести
npm test

# Запустити тести з перевіркою покриття (поріг 100%)
npm run coverage
```

### 📁 Структура проєкту

```text
src/
├── components/tabs/   # Основні вкладки: InventoryTab, SalesTab, SearchTab, AddSupplyTab
├── hooks/             # Кастомні хуки (useCurrencyRate)
├── i18n/              # Контекст мови та словник перекладів (UK / EN)
├── services/          # Робота з БД (database, dressService, seriesService)
├── types/             # TypeScript інтерфейси та типи
└── utils/             # Палітра кольорів і форматери дат/валют
```

---

<a id="english"></a>
## 🇬🇧 English

**Dressè** is a modern desktop/web application designed for dress inventory tracking, supply management, retail & wholesale checkout, and sales analytics.

### ✨ Key Features
- **📦 Inventory (`InventoryTab`):** browse all in-stock dresses grouped by series, colors, and sizes; filter by series code and date added; live stock counter.
- **🔍 Catalog & Search (`SearchTab`):** cascading search (Series → Color → Size) across in-stock or sold items; single-item retail checkout or **wholesale bulk cart** with per-series currency selection (UAH/USD).
- **💵 Sales & Analytics (`SalesTab`):** daily sales history, filtering by specific date or date range, automatic revenue calculation in UAH and USD.
- **➕ New Supply (`AddSupplyTab`):** fast batch creation of series and dress variants (color/size) with field locking (🔒) and color suggestions.
- **⚙️ Control Panel:**
  - Automatic fetching and manual override of the **USD → UAH** exchange rate.
  - **Database Edit Mode** (edit series details, adjust sale prices, remove individual dresses, or cancel sales).
  - Theme switcher (**☀️ Light / 🌙 Dark**) persisted in `localStorage`.
  - Full UI internationalization (**🇺🇦 Ukrainian / 🇬🇧 English**).

### 🛠 Tech Stack
- **Frontend:** React, TypeScript, Tailwind CSS
- **Desktop / DB:** Tauri, SQLite
- **Testing:** Vitest, React Testing Library (**100% test coverage**)

### 🚀 Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Run in development mode (Web)
npm run dev

# 3. Run desktop app (Tauri)
npm run tauri dev

# 4. Build for production
npm run build
```

### 🧪 Testing & Coverage

```bash
# Run unit tests
npm test

# Run tests with coverage report (100% threshold)
npm run coverage
```

### 📁 Project Structure

```text
src/
├── components/tabs/   # Main tabs: InventoryTab, SalesTab, SearchTab, AddSupplyTab
├── hooks/             # Custom hooks (useCurrencyRate)
├── i18n/              # Language context and translation dictionary (UK / EN)
├── services/          # Database layer (database, dressService, seriesService)
├── types/             # TypeScript interfaces and types
└── utils/             # Color mapping and date/currency formatters
```