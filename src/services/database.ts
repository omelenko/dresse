import Database from "@tauri-apps/plugin-sql";

let dbInstance: Database | null = null;

export async function getDatabase(): Promise<Database>
{
    if (dbInstance) return dbInstance;

    // Завантажуємо локальну базу даних. Файл dresses.db створиться автоматично
    // в папці AppData користувача (розумне і безпечне місце для Windows)
    dbInstance = await Database.load("sqlite:dresses.db");

    // Ініціалізуємо таблиці, якщо їх ще немає
    await dbInstance.execute(`
        CREATE TABLE IF NOT EXISTS batches (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           delivery_date TEXT NOT NULL,
           supplier TEXT
        );
    `);

    await dbInstance.execute(`
    CREATE TABLE IF NOT EXISTS series (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      title TEXT,
      price REAL NOT NULL,
      batch_id INTEGER,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

    await dbInstance.execute(`
    CREATE TABLE IF NOT EXISTS dresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      series_id INTEGER NOT NULL,
      color TEXT NOT NULL,
      size TEXT NOT NULL,
      is_sold INTEGER DEFAULT 0,
      photo_path TEXT,
      sold_price REAL DEFAULT NULL,
      sale_date TEXT DEFAULT NULL,
      FOREIGN KEY (series_id) REFERENCES series(id)
    );
  `);

    console.log("База даних успішно ініціалізована!");
    return dbInstance;
}

export async function initDatabase(): Promise<void>
{
    const db = await getDatabase();
    try { await db.execute("ALTER TABLE dresses ADD COLUMN sold_price REAL DEFAULT NULL"); } catch(e){}
    try { await db.execute("ALTER TABLE dresses ADD COLUMN sale_date TEXT DEFAULT NULL"); } catch(e){}
}