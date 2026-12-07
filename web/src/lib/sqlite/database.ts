import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import type { Category, CustomerProfile, Product } from "@/lib/types";
import {
  additionalCategories,
  bakeryItemPrices,
  extendedMenuCategories,
  hotDrinkFullCupPrices,
  legacyBottleVariants,
  oneTimePriceUpdates,
  pricedProducts,
} from "./catalog-pricing";
import { readMenuCatalogCsv } from "./catalog-import";
import { seedCategories, seedProducts } from "./seed";

type SqlRow = Record<string, SQLOutputValue>;
type OrderStatus = "new" | "accepted" | "ready_for_pickup" | "picked_up" | "cancelled";
type PaymentMethod = "cash_at_pickup" | "upi_at_pickup";

export class PickupOrderValidationError extends Error {}

declare global {
  var sriSamardhDatabase: DatabaseSync | undefined;
}

function initializeDatabase(database: DatabaseSync) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      sort_order INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category_id TEXT NOT NULL REFERENCES categories(id),
      brand TEXT NOT NULL DEFAULT '',
      variant TEXT NOT NULL DEFAULT '',
      price_cents INTEGER CHECK (price_cents IS NULL OR price_cents >= 0),
      size_variant TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT 'piece',
      image_url TEXT,
      in_stock INTEGER NOT NULL DEFAULT 0 CHECK (in_stock IN (0, 1)),
      is_signature INTEGER NOT NULL DEFAULT 0 CHECK (is_signature IN (0, 1)),
      description TEXT,
      synonyms TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'accepted', 'ready_for_pickup', 'picked_up', 'cancelled')),
      payment_method TEXT NOT NULL
        CHECK (payment_method IN ('cash_at_pickup', 'upi_at_pickup')),
      total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      variant TEXT NOT NULL DEFAULT '',
      size_variant TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0)
    );
    CREATE TABLE IF NOT EXISTS chat_rate_limits (
      key_hash TEXT PRIMARY KEY,
      window_started_at INTEGER NOT NULL,
      request_count INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_login_attempts (
      key_hash TEXT PRIMARY KEY,
      window_started_at INTEGER NOT NULL,
      attempt_count INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_login_attempts (
      key_hash TEXT PRIMARY KEY,
      window_started_at INTEGER NOT NULL,
      attempt_count INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_secrets (
      name TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS catalog_migrations (
      name TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  ensureColumn(database, "products", "brand", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(database, "products", "variant", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(database, "orders", "customer_id", "TEXT REFERENCES customers(id) ON DELETE SET NULL");
  ensureColumn(database, "order_items", "brand", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(database, "order_items", "variant", "TEXT NOT NULL DEFAULT ''");
  ensureProductSkuIndex(database);

  const secretExists = database
    .prepare("SELECT 1 FROM app_secrets WHERE name = 'rate_limit_salt'")
    .get();
  if (!secretExists) {
    database
      .prepare("INSERT OR IGNORE INTO app_secrets (name, value) VALUES ('rate_limit_salt', ?)")
      .run(randomUUID());
  }

  database.exec("BEGIN IMMEDIATE");
  try {
    const categoryCount = Number(
      (database.prepare("SELECT COUNT(*) AS count FROM categories").get() as SqlRow).count,
    );
    if (categoryCount === 0) {
      const insertCategory = database.prepare(
        "INSERT INTO categories (id, name, slug, description, sort_order) VALUES (?, ?, ?, ?, ?)",
      );
      const categoryIds = new Map<string, string>();
      for (const [name, slug, description, sortOrder] of seedCategories) {
        const id = randomUUID();
        insertCategory.run(id, name, slug, description, sortOrder);
        categoryIds.set(slug, id);
      }

      const insertProduct = database.prepare(
        `INSERT INTO products
          (id, name, category_id, size_variant, unit, is_signature, description, synonyms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const [
        name,
        categorySlug,
        sizeVariant,
        unit,
        isSignature,
        description,
        synonyms,
      ] of seedProducts) {
        const categoryId = categoryIds.get(categorySlug);
        if (!categoryId) throw new Error(`Unknown catalog category: ${categorySlug}`);
        insertProduct.run(
          randomUUID(),
          name,
          categoryId,
          sizeVariant,
          unit,
          Number(isSignature),
          description,
          JSON.stringify(synonyms),
        );
      }
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }

  applyCatalogPricingMigration(database);
  applyHotDrinkFullCupPricingMigration(database);
  applyExtendedMenuCategoryMigration(database);
  applyCsvCatalogMigration(database);
  applyExtendedMenuCatalogMigration(database);
  applyBakeryItemPriceMigration(database);
}

function applyCsvCatalogMigration(database: DatabaseSync) {
  const migrationName = "menu-catalog-csv-2026-12-05";
  const migrationApplied = database
    .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
    .get(migrationName);
  if (migrationApplied) return;

  const products = readMenuCatalogCsv().filter(
    (product) =>
      product.category !== "Water" &&
      product.category !== "Ice Cream" &&
      !(product.category === "Cool Drinks" &&
        ["250ml", "500ml", "1 Litre", "2 Litre"].includes(product.packSize)),
  );
  database.exec("BEGIN IMMEDIATE");
  try {
    const alreadyApplied = database
      .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
      .get(migrationName);
    if (alreadyApplied) {
      database.exec("COMMIT");
      return;
    }

    database
      .prepare("UPDATE categories SET name = 'Cool Drinks' WHERE slug = 'cool-drinks-water'")
      .run();
    database
      .prepare(
        `INSERT OR IGNORE INTO categories (id, name, slug, description, sort_order)
         VALUES (?, 'Loose Chocolates', 'loose-chocolates', ?, 13)`,
      )
      .run(randomUUID(), "Loose chocolates, candies, and single-piece sweets.");

    const categories = database
      .prepare("SELECT id, slug FROM categories")
      .all() as SqlRow[];
    const categoryIds = new Map(
      categories.map((row) => [valueAsString(row.slug), valueAsString(row.id)]),
    );
    const categoryId = (slug: string) => {
      const id = categoryIds.get(slug);
      if (!id) throw new Error(`Unknown menu CSV category: ${slug}`);
      return id;
    };

    database
      .prepare(
        `UPDATE products SET price_cents = 1000
         WHERE category_id = ? AND unit = 'packet' AND in_stock = 1`,
      )
      .run(categoryId("biscuits"));

    const existingProducts = new Map<string, SqlRow[]>();
    for (const [slug, id] of categoryIds) {
      existingProducts.set(
        slug,
        database
          .prepare(
            `SELECT id, name, brand, variant, price_cents, size_variant, unit, synonyms
             FROM products WHERE category_id = ?`,
          )
          .all(id) as SqlRow[],
      );
    }
    const usedIds = new Set<string>();
    const updateExisting = database.prepare(
      `UPDATE products
       SET name = ?, brand = ?, variant = ?, price_cents = ?, size_variant = ?,
           unit = ?, in_stock = 1, description = NULL, synonyms = ?
       WHERE id = ?`,
    );
    const insertProduct = database.prepare(
      `INSERT INTO products
       (id, name, category_id, brand, variant, price_cents, size_variant, unit,
        in_stock, is_signature, description, synonyms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, NULL, ?)`,
    );

    for (const product of products) {
      const categoryIdValue = categoryId(product.categorySlug);
      const candidates = (existingProducts.get(product.categorySlug) ?? []).filter((row) => {
        const rowId = valueAsString(row.id);
        if (usedIds.has(rowId) || valueAsString(row.unit) !== product.unit) return false;
        const name = normalizedCatalogName(valueAsString(row.name));
        const aliases = JSON.parse(valueAsString(row.synonyms)) as string[];
        return (
          name === normalizedCatalogName(product.name) ||
          aliases.some((alias) => normalizedCatalogName(alias) === normalizedCatalogName(product.name))
        );
      });
      const targetPrice = product.price * 100;
      const existing =
        candidates.find((row) => Number(row.price_cents) === targetPrice) ??
        candidates.find((row) => valueAsString(row.size_variant) === product.packSize) ??
        candidates[0];
      const synonyms = JSON.stringify([product.brand, product.variant]);
      if (existing) {
        const id = valueAsString(existing.id);
        updateExisting.run(
          product.name,
          product.brand,
          product.variant,
          targetPrice,
          product.packSize,
          product.unit,
          synonyms,
          id,
        );
        usedIds.add(id);
      } else {
        insertProduct.run(
          randomUUID(),
          product.name,
          categoryIdValue,
          product.brand,
          product.variant,
          targetPrice,
          product.packSize,
          product.unit,
          synonyms,
        );
      }
    }

    database
      .prepare("INSERT INTO catalog_migrations (name, applied_at) VALUES (?, ?)")
      .run(migrationName, new Date().toISOString());
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function applyExtendedMenuCatalogMigration(database: DatabaseSync) {
  const migrationName = "menu-catalog-expansion-2026-12-07";
  const alreadyApplied = database
    .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
    .get(migrationName);
  if (alreadyApplied) return;

  const products = readMenuCatalogCsv().filter(
    (product) =>
      product.category === "Water" ||
      product.category === "Ice Cream" ||
      (product.category === "Cool Drinks" &&
        ["250ml", "500ml", "1 Litre", "2 Litre"].includes(product.packSize)),
  );
  database.exec("BEGIN IMMEDIATE");
  try {
    const migrationApplied = database
      .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
      .get(migrationName);
    if (migrationApplied) {
      database.exec("COMMIT");
      return;
    }

    const categories = database
      .prepare("SELECT id, slug FROM categories")
      .all() as SqlRow[];
    const categoryIds = new Map(
      categories.map((row) => [valueAsString(row.slug), valueAsString(row.id)]),
    );
    const existingProducts = new Map<string, SqlRow[]>();
    for (const [slug, id] of categoryIds) {
      existingProducts.set(
        slug,
        database
          .prepare(
            `SELECT id, name, brand, variant, size_variant, unit
             FROM products WHERE category_id = ?`,
          )
          .all(id) as SqlRow[],
      );
    }

    const updateProduct = database.prepare(
      `UPDATE products
       SET name = ?, brand = ?, variant = ?, price_cents = ?, size_variant = ?,
           unit = ?, in_stock = 1, description = ?, synonyms = ?
       WHERE id = ?`,
    );
    const insertProduct = database.prepare(
      `INSERT INTO products
       (id, name, category_id, brand, variant, price_cents, size_variant, unit,
        in_stock, is_signature, description, synonyms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    );
    const usedIds = new Set<string>();

    for (const product of products) {
      const categoryId = categoryIds.get(product.categorySlug);
      if (!categoryId) {
        throw new Error(`Unknown menu CSV category: ${product.categorySlug}`);
      }
      const candidates = (existingProducts.get(product.categorySlug) ?? []).filter(
        (row) =>
          !usedIds.has(valueAsString(row.id)) &&
          normalizedCatalogName(valueAsString(row.name)) ===
            normalizedCatalogName(product.name) &&
          normalizedPackSize(valueAsString(row.size_variant)) ===
            normalizedPackSize(product.packSize) &&
          valueAsString(row.unit).toLocaleLowerCase() === product.unit.toLocaleLowerCase(),
      );
      const exactVariant = candidates.find(
        (row) =>
          normalizedCatalogName(valueAsString(row.brand)) ===
            normalizedCatalogName(product.brand) &&
          normalizedCatalogName(valueAsString(row.variant)) ===
            normalizedCatalogName(product.variant),
      );
      const existing = exactVariant ?? candidates[0];
      const priceCents = product.price * 100;
      const description = `${product.variant} · ${product.packSize} ${product.unit}`;
      const synonyms = JSON.stringify([product.brand, product.variant]);

      if (existing) {
        const id = valueAsString(existing.id);
        updateProduct.run(
          product.name,
          product.brand,
          product.variant,
          priceCents,
          product.packSize,
          product.unit,
          description,
          synonyms,
          id,
        );
        usedIds.add(id);
      } else {
        insertProduct.run(
          randomUUID(),
          product.name,
          categoryId,
          product.brand,
          product.variant,
          priceCents,
          product.packSize,
          product.unit,
          description,
          synonyms,
        );
      }
    }

    database
      .prepare("INSERT INTO catalog_migrations (name, applied_at) VALUES (?, ?)")
      .run(migrationName, new Date().toISOString());
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function applyBakeryItemPriceMigration(database: DatabaseSync) {
  const migrationName = "bakery-item-prices-2026-12-07";
  database.exec("BEGIN IMMEDIATE");
  try {
    const alreadyApplied = database
      .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
      .get(migrationName);
    if (alreadyApplied) {
      database.exec("COMMIT");
      return;
    }

    const category = database
      .prepare("SELECT id FROM categories WHERE slug = 'bakery'")
      .get() as SqlRow | undefined;
    if (!category) throw new Error("Bakery category is missing.");
    const categoryId = valueAsString(category.id);
    const findProduct = database.prepare(
      "SELECT id FROM products WHERE category_id = ? AND name = ? LIMIT 1",
    );
    const updateProduct = database.prepare(
      `UPDATE products
       SET price_cents = ?, size_variant = 'Per piece', unit = 'piece',
           in_stock = 1, description = ?, synonyms = ?
       WHERE id = ?`,
    );
    const insertProduct = database.prepare(
      `INSERT INTO products
       (id, name, category_id, price_cents, size_variant, unit, in_stock,
        is_signature, description, synonyms)
       VALUES (?, ?, ?, ?, 'Per piece', 'piece', 1, 0, ?, ?)`,
    );

    for (const product of bakeryItemPrices) {
      const existing = findProduct.get(categoryId, product.name) as SqlRow | undefined;
      const priceCents = product.price * 100;
      const synonyms = JSON.stringify(product.synonyms);
      if (existing) {
        updateProduct.run(
          priceCents,
          product.description,
          synonyms,
          valueAsString(existing.id),
        );
      } else {
        insertProduct.run(
          randomUUID(),
          product.name,
          categoryId,
          priceCents,
          product.description,
          synonyms,
        );
      }
    }

    database
      .prepare("INSERT INTO catalog_migrations (name, applied_at) VALUES (?, ?)")
      .run(migrationName, new Date().toISOString());
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function normalizedCatalogName(value: string) {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "").replace(/s$/, "");
}

function normalizedPackSize(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/\s+/g, "")
    .replace(/litres?$/, "l")
    .replace(/liters?$/, "l");
}

function ensureColumn(
  database: DatabaseSync,
  table: string,
  column: string,
  definition: string,
) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as SqlRow[];
  if (columns.some((row) => valueAsString(row.name) === column)) return;
  database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

function ensureProductSkuIndex(database: DatabaseSync) {
  const index = database
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'products_sku_unique'")
    .get();
  if (!index) {
    const indexes = database.prepare("PRAGMA index_list(products)").all() as SqlRow[];
    const hasLegacyConstraint = indexes.some((entry) => {
      if (Number(entry.unique) !== 1) return false;
      const columns = database
        .prepare(`PRAGMA index_info(${valueAsString(entry.name)})`)
        .all() as SqlRow[];
      return columns.map((column) => valueAsString(column.name)).join(",") ===
        "category_id,name,size_variant";
    });

    if (hasLegacyConstraint) rebuildProductsForSkuVariants(database);
    database.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS products_sku_unique
      ON products (
        category_id,
        name,
        size_variant,
        brand,
        variant,
        COALESCE(price_cents, -1)
      )
    `);
  }
}

function rebuildProductsForSkuVariants(database: DatabaseSync) {
  database.exec("PRAGMA foreign_keys = OFF");
  try {
    database.exec("BEGIN IMMEDIATE");
    database.exec(`
      CREATE TABLE products_catalog_v2 (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category_id TEXT NOT NULL REFERENCES categories(id),
        brand TEXT NOT NULL DEFAULT '',
        variant TEXT NOT NULL DEFAULT '',
        price_cents INTEGER CHECK (price_cents IS NULL OR price_cents >= 0),
        size_variant TEXT NOT NULL DEFAULT '',
        unit TEXT NOT NULL DEFAULT 'piece',
        image_url TEXT,
        in_stock INTEGER NOT NULL DEFAULT 0 CHECK (in_stock IN (0, 1)),
        is_signature INTEGER NOT NULL DEFAULT 0 CHECK (is_signature IN (0, 1)),
        description TEXT,
        synonyms TEXT NOT NULL DEFAULT '[]'
      );
      INSERT INTO products_catalog_v2
        (id, name, category_id, brand, variant, price_cents, size_variant, unit,
         image_url, in_stock, is_signature, description, synonyms)
      SELECT id, name, category_id, brand, variant, price_cents, size_variant, unit,
             image_url, in_stock, is_signature, description, synonyms
      FROM products;
      DROP TABLE products;
      ALTER TABLE products_catalog_v2 RENAME TO products;
    `);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  } finally {
    database.exec("PRAGMA foreign_keys = ON");
  }
  const violations = database.prepare("PRAGMA foreign_key_check").all();
  if (violations.length > 0) {
    throw new Error("The product catalog migration found invalid database references.");
  }
}

function applyCatalogPricingMigration(database: DatabaseSync) {
  const migrationName = "catalog-pricing-2026-12-05";
  database.exec("BEGIN IMMEDIATE");
  try {
    const alreadyApplied = database
      .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
      .get(migrationName);
    if (alreadyApplied) {
      database.exec("COMMIT");
      return;
    }

    const insertCategory = database.prepare(
      `INSERT OR IGNORE INTO categories (id, name, slug, description, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
    );
    for (const [name, slug, description, sortOrder] of additionalCategories) {
      insertCategory.run(randomUUID(), name, slug, description, sortOrder);
    }

    const categoryRows = database
      .prepare("SELECT id, slug FROM categories")
      .all() as SqlRow[];
    const categoryIds = new Map(
      categoryRows.map((row) => [valueAsString(row.slug), valueAsString(row.id)]),
    );
    const categoryId = (slug: string) => {
      const id = categoryIds.get(slug);
      if (!id) throw new Error(`Unknown catalog category: ${slug}`);
      return id;
    };

    const renameVariant = database.prepare(
      `UPDATE products SET size_variant = '500 ml', unit = 'bottle'
       WHERE category_id = ? AND name = ? AND size_variant = ?`,
    );
    for (const entry of legacyBottleVariants) {
      renameVariant.run(categoryId(entry.categorySlug), entry.name, entry.variant);
    }

    database
      .prepare(
        `UPDATE products
         SET price_cents = 2000, size_variant = '1 packet', unit = 'packet', in_stock = 1
         WHERE category_id = ?`,
      )
      .run(categoryId("biscuits"));

    const updateExisting = database.prepare(
      `UPDATE products
       SET size_variant = ?, unit = ?, price_cents = ?, in_stock = 1
       WHERE category_id = ? AND name = ? AND size_variant = ?`,
    );
    for (const product of oneTimePriceUpdates) {
      const result = updateExisting.run(
        product.sizeVariant,
        product.unit,
        Math.round(product.price * 100),
        categoryId(product.categorySlug),
        product.name,
        product.oldVariant,
      );
      if (Number(result.changes) !== 1) {
        throw new Error(`Could not apply the confirmed price for ${product.name}.`);
      }
    }

    const insertProduct = database.prepare(
      `INSERT OR IGNORE INTO products
       (id, name, category_id, price_cents, size_variant, unit, in_stock,
        is_signature, description, synonyms)
       VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    );
    const updateProductPrice = database.prepare(
      `UPDATE products
       SET price_cents = ?, unit = ?, in_stock = 1, description = ?, synonyms = ?
       WHERE category_id = ? AND name = ? AND size_variant = ?`,
    );
    for (const product of pricedProducts) {
      const id = categoryId(product.categorySlug);
      insertProduct.run(
        randomUUID(),
        product.name,
        id,
        Math.round(product.price * 100),
        product.sizeVariant,
        product.unit,
        product.description,
        JSON.stringify(product.synonyms ?? []),
      );
      updateProductPrice.run(
        Math.round(product.price * 100),
        product.unit,
        product.description,
        JSON.stringify(product.synonyms ?? []),
        id,
        product.name,
        product.sizeVariant,
      );
    }

    database
      .prepare("INSERT INTO catalog_migrations (name, applied_at) VALUES (?, ?)")
      .run(migrationName, new Date().toISOString());
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function applyHotDrinkFullCupPricingMigration(database: DatabaseSync) {
  const migrationName = "hot-drinks-full-cup-prices-2026-12-07";
  database.exec("BEGIN IMMEDIATE");
  try {
    const alreadyApplied = database
      .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
      .get(migrationName);
    if (alreadyApplied) {
      database.exec("COMMIT");
      return;
    }

    const category = database
      .prepare("SELECT id FROM categories WHERE slug = 'hot-drinks'")
      .get() as SqlRow | undefined;
    if (!category) throw new Error("Hot Drinks category is missing.");
    const categoryId = valueAsString(category.id);
    const findExisting = database.prepare(
      `SELECT id FROM products
       WHERE category_id = ? AND name = ? AND size_variant IN ('Cup', '1 full cup')
       LIMIT 1`,
    );
    const updateExisting = database.prepare(
      `UPDATE products
       SET price_cents = ?, size_variant = '1 full cup', unit = 'cup',
           in_stock = 1, description = ?, synonyms = ?
       WHERE id = ?`,
    );
    const insertProduct = database.prepare(
      `INSERT INTO products
       (id, name, category_id, price_cents, size_variant, unit, in_stock,
        is_signature, description, synonyms)
       VALUES (?, ?, ?, ?, '1 full cup', 'cup', 1, 0, ?, ?)`,
    );

    for (const product of hotDrinkFullCupPrices) {
      const existing = findExisting.get(categoryId, product.name) as SqlRow | undefined;
      const priceCents = Math.round(product.price * 100);
      const synonyms = JSON.stringify(product.synonyms);
      if (existing) {
        updateExisting.run(
          priceCents,
          product.description,
          synonyms,
          valueAsString(existing.id),
        );
      } else {
        insertProduct.run(
          randomUUID(),
          product.name,
          categoryId,
          priceCents,
          product.description,
          synonyms,
        );
      }
    }

    database
      .prepare("INSERT INTO catalog_migrations (name, applied_at) VALUES (?, ?)")
      .run(migrationName, new Date().toISOString());
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function applyExtendedMenuCategoryMigration(database: DatabaseSync) {
  const migrationName = "menu-categories-water-ice-cream-2026-12-07";
  database.exec("BEGIN IMMEDIATE");
  try {
    const alreadyApplied = database
      .prepare("SELECT 1 FROM catalog_migrations WHERE name = ?")
      .get(migrationName);
    if (alreadyApplied) {
      database.exec("COMMIT");
      return;
    }

    const insertCategory = database.prepare(
      `INSERT OR IGNORE INTO categories (id, name, slug, description, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
    );
    for (const [name, slug, description, sortOrder] of extendedMenuCategories) {
      insertCategory.run(randomUUID(), name, slug, description, sortOrder);
    }

    const updateSortOrder = database.prepare(
      "UPDATE categories SET sort_order = ? WHERE slug = ?",
    );
    for (const [slug, sortOrder] of [
      ["dairy-frozen", 9],
      ["mouth-fresheners-gums", 10],
      ["household", 11],
      ["chocolates", 12],
      ["loose-chocolates", 13],
    ] as const) {
      updateSortOrder.run(sortOrder, slug);
    }

    database
      .prepare("INSERT INTO catalog_migrations (name, applied_at) VALUES (?, ?)")
      .run(migrationName, new Date().toISOString());
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function getDatabase() {
  if (globalThis.sriSamardhDatabase) return globalThis.sriSamardhDatabase;
  const path = join(process.cwd(), ".data", "sri-samardh.sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  initializeDatabase(database);
  globalThis.sriSamardhDatabase = database;
  return database;
}

function valueAsString(value: SQLOutputValue) {
  return value === null ? "" : String(value);
}

function mapCategory(row: SqlRow): Category {
  return {
    id: valueAsString(row.id),
    name: valueAsString(row.name),
    slug: valueAsString(row.slug),
    description: row.description === null ? null : valueAsString(row.description),
    sort_order: Number(row.sort_order),
  };
}

function mapProduct(row: SqlRow): Product {
  return {
    id: valueAsString(row.id),
    name: valueAsString(row.name),
    category_id: valueAsString(row.category_id),
    brand: valueAsString(row.brand) || null,
    variant: valueAsString(row.variant) || null,
    price: row.price_cents === null ? null : Number(row.price_cents) / 100,
    size_variant: valueAsString(row.size_variant),
    unit: valueAsString(row.unit),
    image_url: row.image_url === null ? null : valueAsString(row.image_url),
    in_stock: Number(row.in_stock) === 1,
    is_signature: Number(row.is_signature) === 1,
    description: row.description === null ? null : valueAsString(row.description),
    synonyms: JSON.parse(valueAsString(row.synonyms)) as string[],
  };
}

function mapCustomer(row: SqlRow): CustomerProfile {
  return {
    id: valueAsString(row.id),
    full_name: valueAsString(row.full_name),
    email: valueAsString(row.email),
    phone: valueAsString(row.phone),
    address: valueAsString(row.address),
  };
}

export type CustomerAuthRecord = CustomerProfile & { password_hash: string };

export function createCustomer(input: {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  passwordHash: string;
}) {
  const id = randomUUID();
  const row = getDatabase()
    .prepare(
      `INSERT INTO customers
       (id, full_name, email, phone, address, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(email) DO NOTHING
       RETURNING id`,
    )
    .get(
      id,
      input.fullName,
      input.email,
      input.phone,
      input.address,
      input.passwordHash,
      new Date().toISOString(),
    ) as SqlRow | undefined;
  return row ? getCustomerById(valueAsString(row.id)) : null;
}

export function findCustomerByEmail(email: string): CustomerAuthRecord | null {
  const row = getDatabase()
    .prepare("SELECT * FROM customers WHERE email = ?")
    .get(email) as SqlRow | undefined;
  if (!row) return null;
  return { ...mapCustomer(row), password_hash: valueAsString(row.password_hash) };
}

export function getCustomerById(id: string): CustomerProfile | null {
  const row = getDatabase()
    .prepare("SELECT id, full_name, email, phone, address FROM customers WHERE id = ?")
    .get(id) as SqlRow | undefined;
  return row ? mapCustomer(row) : null;
}

export function updateCustomerProfile(
  id: string,
  input: { fullName: string; phone: string; address: string },
) {
  const result = getDatabase()
    .prepare(
      "UPDATE customers SET full_name = ?, phone = ?, address = ? WHERE id = ?",
    )
    .run(input.fullName, input.phone, input.address, id);
  if (Number(result.changes) === 0) return null;
  return getCustomerById(id);
}

export function listCategories() {
  return (
    getDatabase()
      .prepare("SELECT * FROM categories ORDER BY sort_order")
      .all() as SqlRow[]
  ).map(mapCategory);
}

export function listProducts() {
  return (
    getDatabase()
      .prepare("SELECT * FROM products ORDER BY name")
      .all() as SqlRow[]
  ).map(mapProduct);
}

export function listCatalogProducts() {
  const rows = getDatabase()
    .prepare(
      `SELECT products.*, categories.name AS category_name
       FROM products JOIN categories ON categories.id = products.category_id
       ORDER BY products.name`,
    )
    .all() as SqlRow[];
  return rows.map((row) => ({
    ...mapProduct(row),
    category_name: valueAsString(row.category_name),
  }));
}

function indiaDayBounds() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const getPart = (type: string) => parts.find((part) => part.type === type)?.value;
  const today = `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
  const tomorrowDate = new Date(`${today}T00:00:00Z`);
  tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);
  const tomorrow = tomorrowDate.toISOString().slice(0, 10);
  return {
    start: new Date(`${today}T00:00:00+05:30`).toISOString(),
    end: new Date(`${tomorrow}T00:00:00+05:30`).toISOString(),
  };
}

function listActiveOrders() {
  const database = getDatabase();
  const orders = database
    .prepare(
      `SELECT * FROM orders
       WHERE status IN ('new', 'accepted', 'ready_for_pickup')
       ORDER BY created_at ASC LIMIT 500`,
    )
    .all() as SqlRow[];
  const items = database.prepare(
    `SELECT id, product_name, brand, variant, size_variant, quantity, unit_price_cents
     FROM order_items WHERE order_id = ? ORDER BY rowid`,
  );
  return orders.map((order) => ({
    id: valueAsString(order.id),
    customer_name: valueAsString(order.customer_name),
    email: valueAsString(order.email),
    phone: valueAsString(order.phone),
    notes: order.notes === null ? null : valueAsString(order.notes),
    status: valueAsString(order.status) as OrderStatus,
    payment_method: valueAsString(order.payment_method) as PaymentMethod,
    total: Number(order.total_cents) / 100,
    created_at: valueAsString(order.created_at),
    order_items: (items.all(order.id) as SqlRow[]).map((item) => ({
      id: valueAsString(item.id),
      product_name: valueAsString(item.product_name),
      brand: valueAsString(item.brand),
      variant: valueAsString(item.variant),
      size_variant: valueAsString(item.size_variant),
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price_cents) / 100,
    })),
  }));
}

export function getAdminDashboard() {
  const database = getDatabase();
  const { start, end } = indiaDayBounds();
  const ordersToday = database
    .prepare("SELECT COUNT(*) AS count FROM orders WHERE created_at >= ? AND created_at < ?")
    .get(start, end) as SqlRow;
  const salesToday = database
    .prepare(
      `SELECT COALESCE(SUM(total_cents), 0) AS total FROM orders
       WHERE status = 'picked_up' AND updated_at >= ? AND updated_at < ?`,
    )
    .get(start, end) as SqlRow;
  return {
    categories: listCategories(),
    products: listProducts(),
    orders: listActiveOrders(),
    ordersToday: Number(ordersToday.count),
    pickupSalesToday: Number(salesToday.total) / 100,
  };
}

export function setOrderStatus(orderId: string, status: OrderStatus) {
  const result = getDatabase()
    .prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?")
    .run(status, new Date().toISOString(), orderId);
  if (Number(result.changes) === 0) throw new Error("Order not found.");
}

export function updateProduct(
  productId: string,
  input: { name: string; price: number | null; size_variant: string; in_stock: boolean },
) {
  const priceCents = input.price === null ? null : Math.round(input.price * 100);
  const result = getDatabase()
    .prepare(
      `UPDATE products
       SET name = ?, price_cents = ?, size_variant = ?, in_stock = ?
       WHERE id = ?`,
    )
    .run(input.name, priceCents, input.size_variant, Number(input.in_stock), productId);
  if (Number(result.changes) === 0) throw new Error("Product not found.");
}

export function createProduct(input: {
  name: string;
  category_id: string;
  price: number | null;
  size_variant: string;
  unit: string;
  description: string | null;
}) {
  const id = randomUUID();
  const priceCents = input.price === null ? null : Math.round(input.price * 100);
  getDatabase()
    .prepare(
      `INSERT INTO products
       (id, name, category_id, price_cents, size_variant, unit, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.name,
      input.category_id,
      priceCents,
      input.size_variant,
      input.unit,
      input.description,
    );
  return id;
}

export function deleteProduct(productId: string) {
  const result = getDatabase().prepare("DELETE FROM products WHERE id = ?").run(productId);
  if (Number(result.changes) === 0) throw new Error("Product not found.");
}

type PickupOrderInput = {
  customerId: string;
  customerName: string;
  email: string;
  phone: string;
  notes: string | null;
  paymentMethod: PaymentMethod;
  items: { productId: string; quantity: number }[];
};

export function placePickupOrder(input: PickupOrderInput) {
  const database = getDatabase();
  const orderId = randomUUID();
  const createdAt = new Date().toISOString();
  const productQuery = database.prepare(
    `SELECT id, name, brand, variant, price_cents, size_variant, unit, in_stock
     FROM products WHERE id = ?`,
  );
  const validatedItems = input.items.map((item) => {
    const product = productQuery.get(item.productId) as SqlRow | undefined;
    if (!product || Number(product.in_stock) !== 1 || product.price_cents === null) {
      throw new PickupOrderValidationError("An item is unavailable or its price is not confirmed.");
    }
    return {
      id: valueAsString(product.id),
      name: valueAsString(product.name),
      brand: valueAsString(product.brand) || null,
      variant: valueAsString(product.variant) || null,
      size_variant: valueAsString(product.size_variant),
      unit: valueAsString(product.unit),
      price_cents: Number(product.price_cents),
      quantity: item.quantity,
    };
  });
  const totalCents = validatedItems.reduce(
    (total, item) => total + item.price_cents * item.quantity,
    0,
  );

  database.exec("BEGIN IMMEDIATE");
  try {
    database
      .prepare(
        `INSERT INTO orders
         (id, customer_id, customer_name, email, phone, notes, payment_method,
          total_cents, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        orderId,
        input.customerId,
        input.customerName,
        input.email,
        input.phone,
        input.notes,
        input.paymentMethod,
        totalCents,
        createdAt,
        createdAt,
      );
    const insertItem = database.prepare(
      `INSERT INTO order_items
         (id, order_id, product_id, product_name, brand, variant, size_variant,
          quantity, unit_price_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const item of validatedItems) {
      insertItem.run(
        randomUUID(),
        orderId,
        item.id,
        item.name,
        item.brand ?? "",
        item.variant ?? "",
        item.size_variant,
        item.quantity,
        item.price_cents,
      );
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }

  return {
    id: orderId,
    items: validatedItems.map((item) => ({
      id: item.id,
      name: item.name,
      brand: item.brand,
      variant: item.variant,
      price: item.price_cents / 100,
      size_variant: item.size_variant,
      unit: item.unit,
      quantity: item.quantity,
    })),
  };
}

export function trackPickupOrder(orderId: string, email: string, phone: string) {
  const database = getDatabase();
  const order = database
    .prepare(
      `SELECT id, status, total_cents FROM orders
       WHERE id = ? AND lower(email) = lower(?) AND phone = ?`,
    )
    .get(orderId, email, phone) as SqlRow | undefined;
  if (!order) return null;
  const items = database
    .prepare(
      `SELECT product_name, brand, variant, size_variant, quantity FROM order_items
       WHERE order_id = ? ORDER BY rowid`,
    )
    .all(orderId) as SqlRow[];
  return {
    status: valueAsString(order.status),
    total: Number(order.total_cents) / 100,
    items: items.map((item) => ({
      name: valueAsString(item.product_name),
      variant: [
        valueAsString(item.brand),
        valueAsString(item.variant),
        valueAsString(item.size_variant),
      ].filter(Boolean).join(" · "),
      quantity: Number(item.quantity),
    })),
  };
}

function hashRateLimitKey(value: string) {
  const database = getDatabase();
  const saltRow = database
    .prepare("SELECT value FROM app_secrets WHERE name = 'rate_limit_salt'")
    .get() as SqlRow;
  return createHash("sha256")
    .update(`${value}:${valueAsString(saltRow.value)}`)
    .digest("hex");
}

export function getAppSecret(name: string) {
  const database = getDatabase();
  database
    .prepare("INSERT OR IGNORE INTO app_secrets (name, value) VALUES (?, ?)")
    .run(name, randomBytes(32).toString("base64url"));
  const row = database
    .prepare("SELECT value FROM app_secrets WHERE name = ?")
    .get(name) as SqlRow;
  return valueAsString(row.value);
}

export function consumeChatRateLimit(ip: string) {
  const database = getDatabase();
  const now = Date.now();
  const keyHash = hashRateLimitKey(ip);
  const result = database
    .prepare(
      `INSERT INTO chat_rate_limits (key_hash, window_started_at, request_count)
       VALUES (?, ?, 1)
       ON CONFLICT(key_hash) DO UPDATE SET
         request_count = CASE
           WHEN chat_rate_limits.window_started_at <= ? - 60000 THEN 1
           ELSE chat_rate_limits.request_count + 1
         END,
         window_started_at = CASE
           WHEN chat_rate_limits.window_started_at <= ? - 60000 THEN ?
           ELSE chat_rate_limits.window_started_at
         END
       RETURNING request_count`,
    )
    .get(keyHash, now, now, now, now) as SqlRow;
  return Number(result.request_count) <= 20;
}

export function consumeAdminLoginAttempt(ip: string) {
  const database = getDatabase();
  const now = Date.now();
  const keyHash = hashRateLimitKey(`admin:${ip}`);
  const result = database
    .prepare(
      `INSERT INTO admin_login_attempts (key_hash, window_started_at, attempt_count)
       VALUES (?, ?, 1)
       ON CONFLICT(key_hash) DO UPDATE SET
         attempt_count = CASE
           WHEN admin_login_attempts.window_started_at <= ? - 900000 THEN 1
           ELSE admin_login_attempts.attempt_count + 1
         END,
         window_started_at = CASE
           WHEN admin_login_attempts.window_started_at <= ? - 900000 THEN ?
           ELSE admin_login_attempts.window_started_at
         END
       RETURNING attempt_count`,
    )
    .get(keyHash, now, now, now, now) as SqlRow;
  database
    .prepare("DELETE FROM admin_login_attempts WHERE window_started_at <= ? - 86400000")
    .run(now);
  return { allowed: Number(result.attempt_count) <= 5, keyHash };
}

export function clearAdminLoginAttempts(keyHash: string) {
  getDatabase().prepare("DELETE FROM admin_login_attempts WHERE key_hash = ?").run(keyHash);
}

export function consumeCustomerLoginAttempt(ip: string, email: string) {
  const database = getDatabase();
  const now = Date.now();
  const keyHash = hashRateLimitKey(`customer:${ip}:${email.toLocaleLowerCase()}`);
  const result = database
    .prepare(
      `INSERT INTO customer_login_attempts (key_hash, window_started_at, attempt_count)
       VALUES (?, ?, 1)
       ON CONFLICT(key_hash) DO UPDATE SET
         attempt_count = CASE
           WHEN customer_login_attempts.window_started_at <= ? - 900000 THEN 1
           ELSE customer_login_attempts.attempt_count + 1
         END,
         window_started_at = CASE
           WHEN customer_login_attempts.window_started_at <= ? - 900000 THEN ?
           ELSE customer_login_attempts.window_started_at
         END
       RETURNING attempt_count`,
    )
    .get(keyHash, now, now, now, now) as SqlRow;
  database
    .prepare("DELETE FROM customer_login_attempts WHERE window_started_at <= ? - 86400000")
    .run(now);
  return { allowed: Number(result.attempt_count) <= 5, keyHash };
}

export function clearCustomerLoginAttempts(keyHash: string) {
  getDatabase().prepare("DELETE FROM customer_login_attempts WHERE key_hash = ?").run(keyHash);
}
