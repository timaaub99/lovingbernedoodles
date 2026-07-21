const express = require("express");
const path = require("path");
const fsp = require("fs/promises");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const { createClient: createLibsqlClient } = require("@libsql/client");
const { createClient: createSupabaseClient } = require("@supabase/supabase-js");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const compression = require("compression");

const PROJECT_ROOT = __dirname;
const PUBLIC_DIR = path.join(PROJECT_ROOT, "public");
const PUBLIC_PAGES_DIR = path.join(PUBLIC_DIR, "pages");
const PUBLIC_ASSETS_DIR = path.join(PUBLIC_DIR, "assets");
const DATA_DIR = path.join(PROJECT_ROOT, "data");
const UPLOADS_DIR = path.join(PROJECT_ROOT, "uploads");
const DB_PATH = path.join(DATA_DIR, "content.db");
const CONTENT_MODEL_PATH = path.join(PUBLIC_DIR, "data", "content-model.json");

const IS_PRODUCTION = process.env.NODE_ENV === "production";
const DATABASE_BACKEND = (
  process.env.DATABASE_BACKEND || (IS_PRODUCTION ? "turso" : "sqlite")
)
  .trim()
  .toLowerCase();
const TURSO_DATABASE_URL = (process.env.TURSO_DATABASE_URL || "").trim();
const TURSO_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || "").trim();
const UPLOAD_STORAGE_BACKEND = (
  process.env.UPLOAD_STORAGE_BACKEND || (IS_PRODUCTION ? "supabase" : "disk")
)
  .trim()
  .toLowerCase();
const SUPABASE_URL = (process.env.SUPABASE_URL || "").trim();
const SUPABASE_SERVICE_ROLE_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || ""
).trim();
const SUPABASE_STORAGE_BUCKET = (
  process.env.SUPABASE_STORAGE_BUCKET || "uploads"
).trim();

const JWT_SECRET =
  process.env.JWT_SECRET || "replace-this-secret-in-production";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "2h";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@lovingbernedoodles.com")
  .trim()
  .toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "ChangeMe123!";
const ADMIN_RESET_PASSWORD = process.env.ADMIN_RESET_PASSWORD === "true";
const PORT = Number(process.env.PORT || 3000);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const IMAGE_MIME_TYPE_BY_EXTENSION = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};
const CONTENT_SECURITY_POLICY_DIRECTIVES = {
  ...helmet.contentSecurityPolicy.getDefaultDirectives(),
  "connect-src": ["'self'"],
  "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
  "img-src": ["'self'", "data:", "blob:", "https:", "http:"],
  "script-src": ["'self'"],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  "upgrade-insecure-requests": IS_PRODUCTION ? [] : null,
};

if (IS_PRODUCTION) {
  if (JWT_SECRET === "replace-this-secret-in-production") {
    console.error(
      "FATAL: JWT_SECRET must be set in production. Refusing to start.",
    );
    process.exit(1);
  }
  if (ADMIN_PASSWORD === "ChangeMe123!") {
    console.error(
      "FATAL: ADMIN_PASSWORD must be changed in production. Refusing to start.",
    );
    process.exit(1);
  }
}

const app = express();
let db;
let supabaseClient;

const dbRun = async (sql, params = []) => {
  if (DATABASE_BACKEND === "sqlite") {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function onRun(error) {
        if (error) {
          reject(error);
          return;
        }
        resolve({ lastID: this.lastID, changes: this.changes });
      });
    });
  }

  const result = await db.execute({ sql, args: params });
  return {
    lastID:
      result.lastInsertRowid === null ||
      typeof result.lastInsertRowid === "undefined"
        ? 0
        : Number(result.lastInsertRowid),
    changes: result.rowsAffected || 0,
  };
};

const dbGet = async (sql, params = []) => {
  if (DATABASE_BACKEND === "sqlite") {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (error, row) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(row);
      });
    });
  }

  const result = await db.execute({ sql, args: params });
  if (!Array.isArray(result.rows) || result.rows.length === 0) {
    return undefined;
  }
  return result.rows[0];
};

const dbAll = async (sql, params = []) => {
  if (DATABASE_BACKEND === "sqlite") {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (error, rows) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(rows);
      });
    });
  }

  const result = await db.execute({ sql, args: params });
  return Array.isArray(result.rows) ? result.rows : [];
};

const dbExec = async (sql) => {
  if (DATABASE_BACKEND === "sqlite") {
    return new Promise((resolve, reject) => {
      db.exec(sql, (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }

  await db.execute(sql);
};

const ensureDirectories = async () => {
  if (DATABASE_BACKEND === "sqlite") {
    await fsp.mkdir(DATA_DIR, { recursive: true });
  }
  if (UPLOAD_STORAGE_BACKEND === "disk") {
    await fsp.mkdir(UPLOADS_DIR, { recursive: true });
  }
};

const createDatabaseConnection = () =>
  new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(DB_PATH, (error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(connection);
    });
  });

const createTursoConnection = async () => {
  const clientConfig = {
    url: TURSO_DATABASE_URL,
  };
  if (TURSO_AUTH_TOKEN) {
    clientConfig.authToken = TURSO_AUTH_TOKEN;
  }
  const client = createLibsqlClient(clientConfig);
  await client.execute("SELECT 1");
  return client;
};

const initSchema = async () => {
  await dbExec("PRAGMA foreign_keys = ON;");
  await dbExec(`CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    brand_name TEXT NOT NULL,
    footer_description TEXT NOT NULL,
    phone_display TEXT NOT NULL,
    phone_e164 TEXT NOT NULL,
    email TEXT NOT NULL,
    socials_json TEXT NOT NULL,
    whatsapp_number TEXT DEFAULT ''
  );`);

  await dbExec(`CREATE TABLE IF NOT EXISTS litters (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    status TEXT NOT NULL,
    status_class TEXT NOT NULL DEFAULT '',
    featured_home INTEGER NOT NULL DEFAULT 1,
    summary TEXT NOT NULL,
    cta_label TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    image TEXT NOT NULL,
    image_alt TEXT NOT NULL,
    sort_order INTEGER NOT NULL
  );`);

  await dbExec(`CREATE TABLE IF NOT EXISTS litter_details (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    litter_id TEXT NOT NULL,
    label TEXT NOT NULL,
    value TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    FOREIGN KEY (litter_id) REFERENCES litters(id) ON DELETE CASCADE
  );`);

  await dbExec(`CREATE TABLE IF NOT EXISTS gallery_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('image', 'video')),
    src TEXT NOT NULL,
    alt TEXT NOT NULL,
    caption TEXT NOT NULL,
    video_url TEXT,
    chip_label TEXT,
    sort_order INTEGER NOT NULL
  );`);

  await dbExec(`CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );`);

  await dbExec(`CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
  );`);

  await dbExec(`CREATE TABLE IF NOT EXISTS pricing_cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    price_range TEXT NOT NULL,
    description TEXT NOT NULL,
    sort_order INTEGER NOT NULL
  );`);

  await dbExec(`CREATE TABLE IF NOT EXISTS uploaded_images (
    filename TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    public_path TEXT NOT NULL UNIQUE,
    uploaded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );`);
};

const ensureColumnExists = async (tableName, columnName, definitionSql) => {
  const tableColumns = await dbAll(`PRAGMA table_info(${tableName})`);
  const hasColumn = tableColumns.some((column) => column.name === columnName);
  if (hasColumn) {
    return;
  }

  await dbRun(`ALTER TABLE ${tableName} ADD COLUMN ${definitionSql}`);
};

const runMigrations = async () => {
  await ensureColumnExists(
    "litters",
    "featured_home",
    "featured_home INTEGER NOT NULL DEFAULT 1",
  );
  await dbRun(
    "UPDATE litters SET featured_home = 1 WHERE featured_home IS NULL",
  );
};

const ensureStorageConfiguration = () => {
  if (!new Set(["sqlite", "turso"]).has(DATABASE_BACKEND)) {
    throw new Error(
      `Unsupported DATABASE_BACKEND "${DATABASE_BACKEND}". Use "sqlite" or "turso".`,
    );
  }

  if (DATABASE_BACKEND === "turso" && !TURSO_DATABASE_URL) {
    throw new Error(
      "DATABASE_BACKEND is set to turso, but TURSO_DATABASE_URL is missing.",
    );
  }

  if (!new Set(["disk", "supabase"]).has(UPLOAD_STORAGE_BACKEND)) {
    throw new Error(
      `Unsupported UPLOAD_STORAGE_BACKEND "${UPLOAD_STORAGE_BACKEND}". Use "disk" or "supabase".`,
    );
  }

  if (UPLOAD_STORAGE_BACKEND === "supabase") {
    if (!SUPABASE_URL) {
      throw new Error(
        "UPLOAD_STORAGE_BACKEND is set to supabase, but SUPABASE_URL is missing.",
      );
    }
    if (!SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error(
        "UPLOAD_STORAGE_BACKEND is set to supabase, but SUPABASE_SERVICE_ROLE_KEY is missing.",
      );
    }
    if (!SUPABASE_STORAGE_BUCKET) {
      throw new Error(
        "UPLOAD_STORAGE_BACKEND is set to supabase, but SUPABASE_STORAGE_BUCKET is missing.",
      );
    }
  }
};

const initializeStorageClients = () => {
  if (UPLOAD_STORAGE_BACKEND !== "supabase") {
    return;
  }

  supabaseClient = createSupabaseClient(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
  );
};

const isValidUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_error) {
    return false;
  }
};

const isValidImageReference = (value) => {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!normalized) {
    return false;
  }

  if (isValidUrl(normalized)) {
    return true;
  }

  return normalized.startsWith("/") && !normalized.startsWith("//");
};

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const validateSiteSettingsPayload = (payload) => {
  const errors = [];
  if (!payload || typeof payload !== "object") {
    return ["Payload must be an object."];
  }

  const { brandName, footerDescription, contact, socials } = payload;
  if (typeof brandName !== "string" || !brandName.trim()) {
    errors.push("brandName is required.");
  }
  if (typeof footerDescription !== "string" || !footerDescription.trim()) {
    errors.push("footerDescription is required.");
  }

  if (!contact || typeof contact !== "object") {
    errors.push("contact is required.");
  } else {
    if (
      typeof contact.phoneDisplay !== "string" ||
      !contact.phoneDisplay.trim()
    ) {
      errors.push("contact.phoneDisplay is required.");
    }
    if (typeof contact.phoneE164 !== "string" || !contact.phoneE164.trim()) {
      errors.push("contact.phoneE164 is required.");
    }
    if (
      typeof contact.email !== "string" ||
      !isValidEmail(contact.email.trim())
    ) {
      errors.push("contact.email must be a valid email.");
    }
  }

  if (!Array.isArray(socials) || socials.length === 0) {
    errors.push("socials must contain at least one social link.");
  } else {
    socials.forEach((social, index) => {
      if (!social || typeof social !== "object") {
        errors.push(`socials[${index}] must be an object.`);
        return;
      }
      if (typeof social.name !== "string" || !social.name.trim()) {
        errors.push(`socials[${index}].name is required.`);
      }
      if (typeof social.href !== "string" || !isValidUrl(social.href.trim())) {
        errors.push(`socials[${index}].href must be a valid URL.`);
      }
    });
  }

  // Optional: Validate WhatsApp number if provided
  if (
    typeof payload.whatsappNumber === "string" &&
    payload.whatsappNumber.trim()
  ) {
    const cleaned = payload.whatsappNumber.replace(/[^0-9+]/g, "");
    if (cleaned.length < 10) {
      errors.push("whatsappNumber must contain at least 10 digits.");
    }
  }

  return errors;
};

const validateLitterPayload = (payload) => {
  const errors = [];
  if (!payload || typeof payload !== "object") {
    return ["Payload must be an object."];
  }

  const requiredStringFields = [
    "id",
    "name",
    "status",
    "summary",
    "ctaLabel",
    "contactName",
    "image",
    "imageAlt",
  ];

  requiredStringFields.forEach((field) => {
    if (typeof payload[field] !== "string" || !payload[field].trim()) {
      errors.push(`${field} is required.`);
    }
  });

  if (typeof payload.statusClass !== "undefined") {
    const allowedStatusClasses = new Set(["", "pending", "closed"]);
    if (
      typeof payload.statusClass !== "string" ||
      !allowedStatusClasses.has(payload.statusClass.trim())
    ) {
      errors.push("statusClass must be one of: '', 'pending', 'closed'.");
    }
  }

  if (
    typeof payload.image === "string" &&
    !isValidImageReference(payload.image.trim())
  ) {
    errors.push("image must be a valid URL or a site-relative path.");
  }

  if (
    typeof payload.featuredHome !== "undefined" &&
    typeof payload.featuredHome !== "boolean"
  ) {
    errors.push("featuredHome must be a boolean when provided.");
  }

  if (!Array.isArray(payload.details) || payload.details.length === 0) {
    errors.push("details must contain at least one entry.");
  } else {
    payload.details.forEach((detail, index) => {
      if (!detail || typeof detail !== "object") {
        errors.push(`details[${index}] must be an object.`);
        return;
      }
      if (typeof detail.label !== "string" || !detail.label.trim()) {
        errors.push(`details[${index}].label is required.`);
      }
      if (typeof detail.value !== "string" || !detail.value.trim()) {
        errors.push(`details[${index}].value is required.`);
      }
    });
  }

  return errors;
};

const validateGalleryItemPayload = (payload) => {
  const errors = [];
  if (!payload || typeof payload !== "object") {
    return ["Payload must be an object."];
  }

  if (payload.type !== "image" && payload.type !== "video") {
    errors.push("type must be either 'image' or 'video'.");
  }
  if (
    typeof payload.src !== "string" ||
    !isValidImageReference(payload.src.trim())
  ) {
    errors.push("src must be a valid URL or a site-relative path.");
  }
  if (typeof payload.alt !== "string" || !payload.alt.trim()) {
    errors.push("alt is required.");
  }
  if (typeof payload.caption !== "string" || !payload.caption.trim()) {
    errors.push("caption is required.");
  }

  if (payload.type === "video") {
    if (
      typeof payload.videoUrl !== "string" ||
      !isValidUrl(payload.videoUrl.trim())
    ) {
      errors.push("videoUrl must be a valid URL for video entries.");
    }
  }

  return errors;
};

const validatePricingCardPayload = (payload) => {
  const errors = [];
  if (!payload || typeof payload !== "object") {
    return ["Payload must be an object."];
  }
  if (typeof payload.title !== "string" || !payload.title.trim()) {
    errors.push("title is required.");
  }
  if (typeof payload.priceRange !== "string" || !payload.priceRange.trim()) {
    errors.push("priceRange is required.");
  }
  if (typeof payload.description !== "string" || !payload.description.trim()) {
    errors.push("description is required.");
  }
  return errors;
};

const getContentFromDb = async () => {
  const siteSettingsRow = await dbGet(
    "SELECT * FROM site_settings WHERE id = 1",
  );
  const litterRows = await dbAll(
    "SELECT * FROM litters ORDER BY sort_order ASC",
  );
  const detailRows = await dbAll(
    "SELECT * FROM litter_details ORDER BY sort_order ASC",
  );
  const galleryRows = await dbAll(
    "SELECT * FROM gallery_items ORDER BY sort_order ASC",
  );
  const pricingRows = await dbAll(
    "SELECT * FROM pricing_cards ORDER BY sort_order ASC",
  );

  const detailsByLitterId = detailRows.reduce((acc, row) => {
    if (!acc[row.litter_id]) {
      acc[row.litter_id] = [];
    }
    acc[row.litter_id].push({ label: row.label, value: row.value });
    return acc;
  }, {});

  const siteSettings = siteSettingsRow
    ? {
        brandName: siteSettingsRow.brand_name,
        footerDescription: siteSettingsRow.footer_description,
        contact: {
          phoneDisplay: siteSettingsRow.phone_display,
          phoneE164: siteSettingsRow.phone_e164,
          email: siteSettingsRow.email,
        },
        socials: JSON.parse(siteSettingsRow.socials_json),
        whatsappNumber: siteSettingsRow.whatsapp_number || "",
      }
    : null;

  return {
    siteSettings,
    currentLitters: litterRows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      statusClass: row.status_class,
      featuredHome: row.featured_home !== 0,
      summary: row.summary,
      ctaLabel: row.cta_label,
      contactName: row.contact_name,
      image: row.image,
      imageAlt: row.image_alt,
      details: detailsByLitterId[row.id] || [],
    })),
    galleryItems: galleryRows.map((row) => ({
      id: row.id,
      type: row.type,
      src: row.src,
      alt: row.alt,
      caption: row.caption,
      videoUrl: row.video_url || "",
      chipLabel: row.chip_label || "",
    })),
    pricingCards: pricingRows.map((row) => ({
      id: row.id,
      title: row.title,
      priceRange: row.price_range,
      description: row.description,
    })),
  };
};

const insertLitterWithDetails = async (litter, sortOrder) => {
  await dbRun(
    `INSERT INTO litters
      (id, name, status, status_class, featured_home, summary, cta_label, contact_name, image, image_alt, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      litter.id.trim(),
      litter.name.trim(),
      litter.status.trim(),
      (litter.statusClass || "").trim(),
      litter.featuredHome === false ? 0 : 1,
      litter.summary.trim(),
      litter.ctaLabel.trim(),
      litter.contactName.trim(),
      litter.image.trim(),
      litter.imageAlt.trim(),
      sortOrder,
    ],
  );

  for (let index = 0; index < litter.details.length; index += 1) {
    const detail = litter.details[index];
    await dbRun(
      "INSERT INTO litter_details (litter_id, label, value, sort_order) VALUES (?, ?, ?, ?)",
      [litter.id.trim(), detail.label.trim(), detail.value.trim(), index],
    );
  }
};

const inferMimeTypeFromFilename = (filename) => {
  const extension = path.extname(filename).toLowerCase();
  return IMAGE_MIME_TYPE_BY_EXTENSION[extension] || "image/jpeg";
};

const syncUploadedImagesCatalog = async () => {
  if (UPLOAD_STORAGE_BACKEND !== "disk") {
    return;
  }

  const entries = await fsp.readdir(UPLOADS_DIR, { withFileTypes: true });
  const imageFiles = entries.filter((entry) => entry.isFile());

  for (const imageFile of imageFiles) {
    const filename = imageFile.name;
    const diskPath = path.join(UPLOADS_DIR, filename);
    const stats = await fsp.stat(diskPath);
    await dbRun(
      `INSERT OR IGNORE INTO uploaded_images
        (filename, mime_type, size_bytes, public_path, uploaded_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        filename,
        inferMimeTypeFromFilename(filename),
        stats.size,
        `/uploads/${filename}`,
        stats.birthtime.toISOString(),
      ],
    );
  }
};

const insertGalleryItem = async (item, sortOrder) => {
  const result = await dbRun(
    `INSERT INTO gallery_items (type, src, alt, caption, video_url, chip_label, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      item.type,
      item.src.trim(),
      item.alt.trim(),
      item.caption.trim(),
      item.type === "video" ? item.videoUrl.trim() : null,
      item.type === "video" && typeof item.chipLabel === "string"
        ? item.chipLabel.trim()
        : null,
      sortOrder,
    ],
  );

  return result.lastID;
};

const seedContentData = async () => {
  const existingSiteSettings = await dbGet(
    "SELECT id FROM site_settings WHERE id = 1",
  );
  const existingLitterCount = await dbGet(
    "SELECT COUNT(*) AS count FROM litters",
  );
  const existingGalleryCount = await dbGet(
    "SELECT COUNT(*) AS count FROM gallery_items",
  );

  let seed = null;
  const needsSeedFile =
    !existingSiteSettings ||
    existingLitterCount.count === 0 ||
    existingGalleryCount.count === 0;
  if (needsSeedFile) {
    const rawContent = await fsp.readFile(CONTENT_MODEL_PATH, "utf8");
    seed = JSON.parse(rawContent);
  }

  if (!existingSiteSettings && seed && seed.siteSettings) {
    await dbRun(
      `INSERT INTO site_settings
        (id, brand_name, footer_description, phone_display, phone_e164, email, socials_json)
       VALUES (1, ?, ?, ?, ?, ?, ?)`,
      [
        seed.siteSettings.brandName,
        seed.siteSettings.footerDescription,
        seed.siteSettings.contact.phoneDisplay,
        seed.siteSettings.contact.phoneE164,
        seed.siteSettings.contact.email,
        JSON.stringify(seed.siteSettings.socials),
      ],
    );
  }

  if (
    existingLitterCount.count === 0 &&
    seed &&
    Array.isArray(seed.currentLitters)
  ) {
    for (let index = 0; index < seed.currentLitters.length; index += 1) {
      await insertLitterWithDetails(seed.currentLitters[index], index);
    }
  }

  if (
    existingGalleryCount.count === 0 &&
    seed &&
    Array.isArray(seed.galleryItems)
  ) {
    for (let index = 0; index < seed.galleryItems.length; index += 1) {
      await insertGalleryItem(seed.galleryItems[index], index);
    }
  }

  const existingPricingCount = await dbGet(
    "SELECT COUNT(*) AS count FROM pricing_cards",
  );
  if (existingPricingCount.count === 0) {
    const defaultPricingCards = [
      {
        title: "Mini Bernedoodles",
        priceRange: "$4,500 - $7,500",
        description:
          "Popular for families wanting a smaller, manageable Bernedoodle companion.",
      },
      {
        title: "Standard Bernedoodles",
        priceRange: "$3,500 - $6,500",
        description:
          "Classic Bernedoodle size with balanced temperament and family-friendly traits.",
      },
      {
        title: "Munchkin/Premium Lines",
        priceRange: "$5,000 - $10,000+",
        description:
          "Rarer lines and premium selections with limited availability and unique traits.",
      },
    ];
    for (let index = 0; index < defaultPricingCards.length; index += 1) {
      const card = defaultPricingCards[index];
      await dbRun(
        "INSERT INTO pricing_cards (title, price_range, description, sort_order) VALUES (?, ?, ?, ?)",
        [card.title, card.priceRange, card.description, index],
      );
    }
  }
};

const seedAdminUser = async () => {
  const existingAdmin = await dbGet(
    "SELECT id FROM admin_users WHERE email = ?",
    [ADMIN_EMAIL],
  );

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await dbRun(
      "INSERT INTO admin_users (email, password_hash) VALUES (?, ?)",
      [ADMIN_EMAIL, hashedPassword],
    );
    return;
  }

  if (ADMIN_RESET_PASSWORD) {
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await dbRun("UPDATE admin_users SET password_hash = ? WHERE id = ?", [
      hashedPassword,
      existingAdmin.id,
    ]);
  }
};

const pruneRevokedTokens = async () => {
  const currentEpoch = Math.floor(Date.now() / 1000);
  await dbRun("DELETE FROM revoked_tokens WHERE expires_at <= ?", [
    currentEpoch,
  ]);
};

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res
        .status(401)
        .json({ error: "Missing or invalid Authorization header." });
      return;
    }

    const token = authHeader.slice("Bearer ".length).trim();
    const payload = jwt.verify(token, JWT_SECRET);

    const revoked = await dbGet(
      "SELECT jti FROM revoked_tokens WHERE jti = ?",
      [payload.jti],
    );
    if (revoked) {
      res.status(401).json({ error: "Token is no longer valid." });
      return;
    }

    req.auth = payload;
    req.token = token;
    next();
  } catch (error) {
    res.status(401).json({ error: "Unauthorized.", details: error.message });
  }
};

const generateUploadFilename = (originalname) => {
  const extension = path.extname(originalname || "").toLowerCase();
  const safeExtension = extension || ".jpg";
  return `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${safeExtension}`;
};

const uploadImageToSupabase = async (file) => {
  const filename = generateUploadFilename(file.originalname);
  const bucket = supabaseClient.storage.from(SUPABASE_STORAGE_BUCKET);
  const uploadResult = await bucket.upload(filename, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
    cacheControl: "3600",
  });

  if (uploadResult.error) {
    throw new Error(
      `Supabase upload failed: ${uploadResult.error.message || "unknown error"}`,
    );
  }

  const { data: publicUrlData } = bucket.getPublicUrl(filename);
  if (!publicUrlData || !publicUrlData.publicUrl) {
    throw new Error("Supabase upload succeeded but no public URL was returned.");
  }

  return {
    filename,
    mimeType: file.mimetype,
    size: file.size,
    publicPath: publicUrlData.publicUrl,
  };
};

const storage =
  UPLOAD_STORAGE_BACKEND === "disk"
    ? multer.diskStorage({
        destination: (_req, _file, cb) => {
          cb(null, UPLOADS_DIR);
        },
        filename: (_req, file, cb) => {
          cb(null, generateUploadFilename(file.originalname));
        },
      })
    : multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new Error("Only JPEG, PNG, and WEBP images are allowed."));
      return;
    }
    cb(null, true);
  },
});

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again later." },
});

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: CONTENT_SECURITY_POLICY_DIRECTIVES,
    },
  }),
);
app.use(compression());
app.use(express.json({ limit: "1mb" }));
if (UPLOAD_STORAGE_BACKEND === "disk") {
  app.use("/uploads", express.static(UPLOADS_DIR));
}
app.use("/assets", express.static(PUBLIC_ASSETS_DIR));
app.use("/data", express.static(path.join(PUBLIC_DIR, "data")));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/content", async (_req, res, next) => {
  try {
    const content = await getContentFromDb();
    res.json(content);
  } catch (error) {
    next(error);
  }
});

app.get("/api/site-settings", async (_req, res, next) => {
  try {
    const content = await getContentFromDb();
    res.json(content.siteSettings);
  } catch (error) {
    next(error);
  }
});

app.get("/api/litters", async (_req, res, next) => {
  try {
    const content = await getContentFromDb();
    res.json(content.currentLitters);
  } catch (error) {
    next(error);
  }
});

app.get("/api/gallery", async (_req, res, next) => {
  try {
    const content = await getContentFromDb();
    res.json(content.galleryItems);
  } catch (error) {
    next(error);
  }
});

app.post("/api/contact/whatsapp", async (req, res, next) => {
  try {
    const { name, email, message } = req.body || {};

    // Validate inputs
    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "name is required." });
      return;
    }
    if (typeof email !== "string" || !email.trim()) {
      res.status(400).json({ error: "email is required." });
      return;
    }
    if (typeof message !== "string" || !message.trim()) {
      res.status(400).json({ error: "message is required." });
      return;
    }

    // Get WhatsApp number from site settings
    const settings = await dbGet(
      "SELECT whatsapp_number FROM site_settings WHERE id = 1",
    );
    const whatsappNumber = settings?.whatsapp_number?.trim();

    if (!whatsappNumber) {
      res
        .status(500)
        .json({ error: "WhatsApp contact number not configured." });
      return;
    }

    // Format the message with user details
    const formattedMessage = `*New Contact Request*\n\n*Name:* ${name.trim()}\n*Email:* ${email.trim()}\n\n*Message:*\n${message.trim()}`;

    // Encode message for WhatsApp URL
    const encodedMessage = encodeURIComponent(formattedMessage);

    // Return WhatsApp link that user can click
    const whatsappUrl = `https://wa.me/${whatsappNumber.replace(/[^0-9]/g, "")}?text=${encodedMessage}`;

    res.json({
      success: true,
      whatsappUrl,
      message: "Contact message ready to send via WhatsApp",
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/login", loginRateLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      res.status(400).json({ error: "email and password are required." });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await dbGet(
      "SELECT id, email, password_hash FROM admin_users WHERE email = ?",
      [normalizedEmail],
    );
    if (!user) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    const tokenPayload = {
      sub: String(user.id),
      email: user.email,
      jti: crypto.randomUUID(),
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });
    const decoded = jwt.decode(token);

    res.json({
      token,
      tokenType: "Bearer",
      expiresAtEpoch: decoded.exp,
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/logout", authMiddleware, async (req, res, next) => {
  try {
    if (typeof req.auth.jti === "string" && typeof req.auth.exp === "number") {
      await dbRun(
        "INSERT OR REPLACE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)",
        [req.auth.jti, req.auth.exp],
      );
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.get("/api/auth/me", authMiddleware, async (_req, res, next) => {
  try {
    const user = await dbGet(
      "SELECT id, email, created_at FROM admin_users WHERE id = ?",
      [_req.auth.sub],
    );
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.json(user);
  } catch (error) {
    next(error);
  }
});

app.put("/api/admin/site-settings", authMiddleware, async (req, res, next) => {
  try {
    const errors = validateSiteSettingsPayload(req.body);
    if (errors.length > 0) {
      res.status(400).json({ errors });
      return;
    }

    await dbRun(
      `UPDATE site_settings
       SET brand_name = ?, footer_description = ?, phone_display = ?, phone_e164 = ?, email = ?, socials_json = ?, whatsapp_number = ?
       WHERE id = 1`,
      [
        req.body.brandName.trim(),
        req.body.footerDescription.trim(),
        req.body.contact.phoneDisplay.trim(),
        req.body.contact.phoneE164.trim(),
        req.body.contact.email.trim(),
        JSON.stringify(
          req.body.socials.map((social) => ({
            name: social.name.trim(),
            href: social.href.trim(),
          })),
        ),
        (req.body.whatsappNumber || "").trim(),
      ],
    );

    const content = await getContentFromDb();
    res.json(content.siteSettings);
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/litters", authMiddleware, async (req, res, next) => {
  try {
    const errors = validateLitterPayload(req.body);
    if (errors.length > 0) {
      res.status(400).json({ errors });
      return;
    }

    const existing = await dbGet("SELECT id FROM litters WHERE id = ?", [
      req.body.id.trim(),
    ]);
    if (existing) {
      res.status(409).json({ error: "A litter with this id already exists." });
      return;
    }

    const row = await dbGet(
      "SELECT COALESCE(MAX(sort_order), -1) AS maxSortOrder FROM litters",
    );
    await insertLitterWithDetails(req.body, row.maxSortOrder + 1);

    const content = await getContentFromDb();
    res
      .status(201)
      .json(
        content.currentLitters.find(
          (litter) => litter.id === req.body.id.trim(),
        ),
      );
  } catch (error) {
    next(error);
  }
});

app.put("/api/admin/litters/:id", authMiddleware, async (req, res, next) => {
  try {
    const errors = validateLitterPayload(req.body);
    if (errors.length > 0) {
      res.status(400).json({ errors });
      return;
    }

    const routeId = req.params.id.trim();
    if (routeId !== req.body.id.trim()) {
      res.status(400).json({ error: "Route id and payload id must match." });
      return;
    }

    const existing = await dbGet(
      "SELECT id, sort_order FROM litters WHERE id = ?",
      [routeId],
    );
    if (!existing) {
      res.status(404).json({ error: "Litter not found." });
      return;
    }

    await dbRun(
      `UPDATE litters
       SET name = ?, status = ?, status_class = ?, featured_home = ?, summary = ?, cta_label = ?, contact_name = ?, image = ?, image_alt = ?
       WHERE id = ?`,
      [
        req.body.name.trim(),
        req.body.status.trim(),
        (req.body.statusClass || "").trim(),
        req.body.featuredHome === false ? 0 : 1,
        req.body.summary.trim(),
        req.body.ctaLabel.trim(),
        req.body.contactName.trim(),
        req.body.image.trim(),
        req.body.imageAlt.trim(),
        routeId,
      ],
    );

    await dbRun("DELETE FROM litter_details WHERE litter_id = ?", [routeId]);
    for (let index = 0; index < req.body.details.length; index += 1) {
      const detail = req.body.details[index];
      await dbRun(
        "INSERT INTO litter_details (litter_id, label, value, sort_order) VALUES (?, ?, ?, ?)",
        [routeId, detail.label.trim(), detail.value.trim(), index],
      );
    }

    const content = await getContentFromDb();
    res.json(content.currentLitters.find((litter) => litter.id === routeId));
  } catch (error) {
    next(error);
  }
});

app.delete("/api/admin/litters/:id", authMiddleware, async (req, res, next) => {
  try {
    const routeId = req.params.id.trim();
    const existing = await dbGet("SELECT id FROM litters WHERE id = ?", [
      routeId,
    ]);
    if (!existing) {
      res.status(404).json({ error: "Litter not found." });
      return;
    }

    await dbRun("DELETE FROM litters WHERE id = ?", [routeId]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/gallery", authMiddleware, async (req, res, next) => {
  try {
    const errors = validateGalleryItemPayload(req.body);
    if (errors.length > 0) {
      res.status(400).json({ errors });
      return;
    }

    const row = await dbGet(
      "SELECT COALESCE(MAX(sort_order), -1) AS maxSortOrder FROM gallery_items",
    );
    const insertedId = await insertGalleryItem(req.body, row.maxSortOrder + 1);
    const insertedItem = await dbGet(
      "SELECT * FROM gallery_items WHERE id = ?",
      [insertedId],
    );

    res.status(201).json({
      id: insertedItem.id,
      type: insertedItem.type,
      src: insertedItem.src,
      alt: insertedItem.alt,
      caption: insertedItem.caption,
      videoUrl: insertedItem.video_url || "",
      chipLabel: insertedItem.chip_label || "",
    });
  } catch (error) {
    next(error);
  }
});

app.put("/api/admin/gallery/:id", authMiddleware, async (req, res, next) => {
  try {
    const errors = validateGalleryItemPayload(req.body);
    if (errors.length > 0) {
      res.status(400).json({ errors });
      return;
    }

    const galleryId = Number(req.params.id);
    if (!Number.isInteger(galleryId) || galleryId <= 0) {
      res.status(400).json({ error: "Invalid gallery item id." });
      return;
    }

    const existing = await dbGet("SELECT id FROM gallery_items WHERE id = ?", [
      galleryId,
    ]);
    if (!existing) {
      res.status(404).json({ error: "Gallery item not found." });
      return;
    }

    await dbRun(
      "UPDATE gallery_items SET type = ?, src = ?, alt = ?, caption = ?, video_url = ?, chip_label = ? WHERE id = ?",
      [
        req.body.type,
        req.body.src.trim(),
        req.body.alt.trim(),
        req.body.caption.trim(),
        req.body.type === "video" ? req.body.videoUrl.trim() : null,
        req.body.type === "video" && typeof req.body.chipLabel === "string"
          ? req.body.chipLabel.trim()
          : null,
        galleryId,
      ],
    );

    const updatedItem = await dbGet(
      "SELECT * FROM gallery_items WHERE id = ?",
      [galleryId],
    );
    res.json({
      id: updatedItem.id,
      type: updatedItem.type,
      src: updatedItem.src,
      alt: updatedItem.alt,
      caption: updatedItem.caption,
      videoUrl: updatedItem.video_url || "",
      chipLabel: updatedItem.chip_label || "",
    });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/admin/gallery/:id", authMiddleware, async (req, res, next) => {
  try {
    const galleryId = Number(req.params.id);
    if (!Number.isInteger(galleryId) || galleryId <= 0) {
      res.status(400).json({ error: "Invalid gallery item id." });
      return;
    }

    const existing = await dbGet("SELECT id FROM gallery_items WHERE id = ?", [
      galleryId,
    ]);
    if (!existing) {
      res.status(404).json({ error: "Gallery item not found." });
      return;
    }

    await dbRun("DELETE FROM gallery_items WHERE id = ?", [galleryId]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.get("/api/pricing", async (_req, res, next) => {
  try {
    const rows = await dbAll(
      "SELECT * FROM pricing_cards ORDER BY sort_order ASC",
    );
    res.json(
      rows.map((row) => ({
        id: row.id,
        title: row.title,
        priceRange: row.price_range,
        description: row.description,
      })),
    );
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/pricing", authMiddleware, async (req, res, next) => {
  try {
    const errors = validatePricingCardPayload(req.body);
    if (errors.length > 0) {
      res.status(400).json({ errors });
      return;
    }
    const row = await dbGet(
      "SELECT COALESCE(MAX(sort_order), -1) AS maxSortOrder FROM pricing_cards",
    );
    const result = await dbRun(
      "INSERT INTO pricing_cards (title, price_range, description, sort_order) VALUES (?, ?, ?, ?)",
      [
        req.body.title.trim(),
        req.body.priceRange.trim(),
        req.body.description.trim(),
        row.maxSortOrder + 1,
      ],
    );
    const inserted = await dbGet("SELECT * FROM pricing_cards WHERE id = ?", [
      result.lastID,
    ]);
    res
      .status(201)
      .json({
        id: inserted.id,
        title: inserted.title,
        priceRange: inserted.price_range,
        description: inserted.description,
      });
  } catch (error) {
    next(error);
  }
});

app.put("/api/admin/pricing/:id", authMiddleware, async (req, res, next) => {
  try {
    const errors = validatePricingCardPayload(req.body);
    if (errors.length > 0) {
      res.status(400).json({ errors });
      return;
    }
    const cardId = Number(req.params.id);
    if (!Number.isInteger(cardId) || cardId <= 0) {
      res.status(400).json({ error: "Invalid pricing card id." });
      return;
    }
    const existing = await dbGet("SELECT id FROM pricing_cards WHERE id = ?", [
      cardId,
    ]);
    if (!existing) {
      res.status(404).json({ error: "Pricing card not found." });
      return;
    }
    await dbRun(
      "UPDATE pricing_cards SET title = ?, price_range = ?, description = ? WHERE id = ?",
      [
        req.body.title.trim(),
        req.body.priceRange.trim(),
        req.body.description.trim(),
        cardId,
      ],
    );
    const updated = await dbGet("SELECT * FROM pricing_cards WHERE id = ?", [
      cardId,
    ]);
    res.json({
      id: updated.id,
      title: updated.title,
      priceRange: updated.price_range,
      description: updated.description,
    });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/admin/pricing/:id", authMiddleware, async (req, res, next) => {
  try {
    const cardId = Number(req.params.id);
    if (!Number.isInteger(cardId) || cardId <= 0) {
      res.status(400).json({ error: "Invalid pricing card id." });
      return;
    }
    const existing = await dbGet("SELECT id FROM pricing_cards WHERE id = ?", [
      cardId,
    ]);
    if (!existing) {
      res.status(404).json({ error: "Pricing card not found." });
      return;
    }
    await dbRun("DELETE FROM pricing_cards WHERE id = ?", [cardId]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/uploads/image", authMiddleware, (req, res, next) => {
  upload.single("image")(req, res, async (error) => {
    if (error) {
      next(error);
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "image file is required." });
      return;
    }

    try {
      const uploadResult =
        UPLOAD_STORAGE_BACKEND === "supabase"
          ? await uploadImageToSupabase(req.file)
          : {
              filename: req.file.filename,
              mimeType: req.file.mimetype,
              size: req.file.size,
              publicPath: `/uploads/${req.file.filename}`,
            };

      await dbRun(
        `INSERT OR REPLACE INTO uploaded_images
          (filename, mime_type, size_bytes, public_path, uploaded_at)
         VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          uploadResult.filename,
          uploadResult.mimeType,
          uploadResult.size,
          uploadResult.publicPath,
        ],
      );

      res.status(201).json({
        filename: uploadResult.filename,
        mimeType: uploadResult.mimeType,
        size: uploadResult.size,
        publicPath: uploadResult.publicPath,
      });
    } catch (uploadError) {
      next(uploadError);
    }
  });
});

app.get("/api/admin/uploads/images", authMiddleware, async (_req, res, next) => {
  try {
    const rows = await dbAll(
      `SELECT filename, mime_type, size_bytes, public_path, uploaded_at
       FROM uploaded_images
       ORDER BY datetime(uploaded_at) DESC`,
    );
    res.json(
      rows.map((row) => ({
        filename: row.filename,
        mimeType: row.mime_type,
        size: row.size_bytes,
        publicPath: row.public_path,
        uploadedAt: row.uploaded_at,
      })),
    );
  } catch (error) {
    next(error);
  }
});

app.delete(
  "/api/admin/uploads/images/:filename",
  authMiddleware,
  async (req, res, next) => {
    try {
      const rawFilename = String(req.params.filename || "").trim();
      const normalizedFilename = path.basename(rawFilename);
      if (!normalizedFilename || normalizedFilename !== rawFilename) {
        res.status(400).json({ error: "Invalid upload filename." });
        return;
      }

      const existing = await dbGet(
        "SELECT filename FROM uploaded_images WHERE filename = ?",
        [normalizedFilename],
      );
      if (!existing) {
        res.status(404).json({ error: "Uploaded image not found." });
        return;
      }

      if (UPLOAD_STORAGE_BACKEND === "supabase") {
        const { error: removeError } = await supabaseClient.storage
          .from(SUPABASE_STORAGE_BUCKET)
          .remove([normalizedFilename]);
        if (removeError) {
          throw new Error(
            `Supabase delete failed: ${removeError.message || "unknown error"}`,
          );
        }
      } else {
        const imagePath = path.join(UPLOADS_DIR, normalizedFilename);
        await fsp.rm(imagePath, { force: true });
      }
      await dbRun("DELETE FROM uploaded_images WHERE filename = ?", [
        normalizedFilename,
      ]);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },
);

const LEGACY_STATIC_FILE_MAP = new Map([
  ["index.html", path.join(PUBLIC_PAGES_DIR, "index.html")],
  ["about.html", path.join(PUBLIC_PAGES_DIR, "about.html")],
  ["gallery.html", path.join(PUBLIC_PAGES_DIR, "gallery.html")],
  ["contact.html", path.join(PUBLIC_PAGES_DIR, "contact.html")],
  ["current-litters.html", path.join(PUBLIC_PAGES_DIR, "current-litters.html")],
  ["pricing.html", path.join(PUBLIC_PAGES_DIR, "pricing.html")],
  ["faq.html", path.join(PUBLIC_PAGES_DIR, "faq.html")],
  ["privacy-policy.html", path.join(PUBLIC_PAGES_DIR, "privacy-policy.html")],
  [
    "terms-of-service.html",
    path.join(PUBLIC_PAGES_DIR, "terms-of-service.html"),
  ],
  ["admin.html", path.join(PUBLIC_PAGES_DIR, "admin.html")],
  ["admin-login.html", path.join(PUBLIC_PAGES_DIR, "admin-login.html")],
  ["styles.css", path.join(PUBLIC_ASSETS_DIR, "css", "styles.css")],
  ["script.js", path.join(PUBLIC_ASSETS_DIR, "js", "script.js")],
  ["admin.js", path.join(PUBLIC_ASSETS_DIR, "js", "admin.js")],
  ["content-model.json", path.join(PUBLIC_DIR, "data", "content-model.json")],
  ["robots.txt", path.join(PUBLIC_DIR, "robots.txt")],
  ["sitemap.xml", path.join(PUBLIC_DIR, "sitemap.xml")],
  ["admin/index.html", path.join(PUBLIC_DIR, "admin", "index.html")],
  [
    "admin/login/index.html",
    path.join(PUBLIC_DIR, "admin", "login", "index.html"),
  ],
]);

app.get(["/admin/login", "/admin/login/"], (_req, res) => {
  res.sendFile(path.join(PUBLIC_PAGES_DIR, "admin-login.html"));
});

app.get(["/admin", "/admin/"], (_req, res) => {
  res.sendFile(path.join(PUBLIC_PAGES_DIR, "admin.html"));
});

app.use((req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
    next();
    return;
  }

  const requestedPath =
    req.path === "/"
      ? "index.html"
      : decodeURIComponent(req.path).replace(/^\/+/, "");
  if (!requestedPath || requestedPath.includes("..")) {
    next();
    return;
  }

  const staticFilePath = LEGACY_STATIC_FILE_MAP.get(requestedPath);
  if (!staticFilePath) {
    next();
    return;
  }

  res.sendFile(staticFilePath);
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({ error: "Not found." });
    return;
  }

  res.status(404).send("Not found.");
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({
        error: `Image exceeds ${MAX_IMAGE_SIZE_BYTES} byte size limit.`,
      });
      return;
    }
    res.status(400).json({ error: error.message });
    return;
  }

  if (
    error &&
    error.message === "Only JPEG, PNG, and WEBP images are allowed."
  ) {
    res.status(400).json({ error: error.message });
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Internal server error." });
});

const initialize = async () => {
  ensureStorageConfiguration();
  initializeStorageClients();
  await ensureDirectories();
  db =
    DATABASE_BACKEND === "turso"
      ? await createTursoConnection()
      : await createDatabaseConnection();
  await initSchema();
  await runMigrations();
  await seedContentData();
  await syncUploadedImagesCatalog();
  await seedAdminUser();

  // Prune expired revoked tokens once an hour instead of on every request.
  pruneRevokedTokens().catch(console.error);
  setInterval(() => pruneRevokedTokens().catch(console.error), 60 * 60 * 1000);
};

const start = async () => {
  await initialize();

  if (!IS_PRODUCTION && JWT_SECRET === "replace-this-secret-in-production") {
    console.warn(
      "WARNING: Using default JWT_SECRET. Set JWT_SECRET before deploying to production.",
    );
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Admin email: ${ADMIN_EMAIL}`);
    if (!IS_PRODUCTION && ADMIN_PASSWORD === "ChangeMe123!") {
      console.warn(
        "WARNING: Default admin password is active. Set ADMIN_PASSWORD before deploying to production.",
      );
    }
  });
};

start().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});

process.on("SIGINT", () => {
  if (db && DATABASE_BACKEND === "sqlite") {
    db.close();
  }
  process.exit(0);
});
