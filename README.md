# Loving Bernedoodles Website

Static marketing site with a lightweight Node.js + Express backend for content and admin authentication, supporting local SQLite in development and Turso + Supabase in production.

## Project structure

```
server.js                       Express API and static route compatibility layer
public/pages/                   HTML pages
public/assets/css/styles.css    Site styles
public/assets/js/script.js      Public site scripts
public/assets/js/admin.js       Admin dashboard scripts
public/data/content-model.json  JSON seed data / content fallback
public/admin/                   Admin path redirect helpers
public/robots.txt               Search engine crawl rules
public/sitemap.xml              XML sitemap (update lastmod on each release)
```

## Requirements

- **Node.js** >= 20 (see `.nvmrc`)
- **npm** >= 10

## Local development setup

```bash
git clone <repo-url>
cd loving-berne-doodles
npm install
cp .env.example .env
npm start
```

Open:

- Website: `http://localhost:3000`
- API health: `http://localhost:3000/api/health`
- Admin login: `http://localhost:3000/admin/login`

### Environment variables

Start from `.env.example` when creating your local `.env` or production `.env` file.

| Variable                     | Default (dev only)                  | Required in production                                                                 |
| ---------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------- |
| `PORT`                       | `3000`                              | No                                                                                     |
| `NODE_ENV`                   | -                                   | Set to `production`                                                                    |
| `JWT_SECRET`                 | `replace-this-secret-in-production` | **Yes** - server refuses to start without it                                           |
| `JWT_EXPIRES_IN`             | `2h`                                | No                                                                                     |
| `ADMIN_EMAIL`                | `admin@lovingbernedoodles.com`      | Recommended                                                                            |
| `ADMIN_PASSWORD`             | `ChangeMe123!`                      | **Yes** - server refuses to start without it                                           |
| `ADMIN_RESET_PASSWORD`       | `false`                             | Set to `true` once to update the seeded password                                       |
| `DATABASE_BACKEND`           | `sqlite` (dev) / `turso` (prod)     | Recommended (`turso` for Render free tier)                                             |
| `TURSO_DATABASE_URL`         | -                                   | **Yes** when `DATABASE_BACKEND=turso`                                                  |
| `TURSO_AUTH_TOKEN`           | -                                   | Recommended (required for most hosted Turso databases)                                 |
| `UPLOAD_STORAGE_BACKEND`     | `disk` (dev) / `supabase` (prod)    | Recommended (`supabase` for Render free tier)                                          |
| `SUPABASE_URL`               | -                                   | **Yes** when `UPLOAD_STORAGE_BACKEND=supabase`                                         |
| `SUPABASE_SERVICE_ROLE_KEY`  | -                                   | **Yes** when `UPLOAD_STORAGE_BACKEND=supabase` (or use `SUPABASE_SECRET_KEY`)          |
| `SUPABASE_STORAGE_BUCKET`    | `uploads`                           | Recommended when `UPLOAD_STORAGE_BACKEND=supabase` (bucket should be public for URLs) |

> **Warning:** The server will **not start** with `NODE_ENV=production` if `JWT_SECRET` or `ADMIN_PASSWORD` are still set to their default values.

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Production build (minified static assets)

```bash
# Linux / macOS
npm run build:bash

# Windows PowerShell
npm run build
```

Generates `dist/` with minified CSS and JS. Both scripts require `npx` (bundled with npm).

---

## Deployment

### Data persistence warning

When using `DATABASE_BACKEND=sqlite` and `UPLOAD_STORAGE_BACKEND=disk`, `data/content.db` and `uploads/` are written to the **local filesystem**. On platforms with ephemeral storage (Render free tier, Railway, Heroku, Fly.io), these directories are wiped on every redeploy or restart.

For Render free tier, use:

- `DATABASE_BACKEND=turso`
- `UPLOAD_STORAGE_BACKEND=supabase`

If you stay on disk-based storage, you must use persistent volumes.

---

### Option A - VPS (Ubuntu/Debian with Nginx + PM2)

**1. Install Node.js**

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**2. Clone and install**

```bash
git clone <repo-url> /var/www/loving-berne-doodles
cd /var/www/loving-berne-doodles
npm install --omit=dev
```

**3. Create environment file**

```bash
cp .env.example .env
nano /var/www/loving-berne-doodles/.env
```

```
NODE_ENV=production
DATABASE_BACKEND=turso
TURSO_DATABASE_URL=<your-turso-url>
TURSO_AUTH_TOKEN=<your-turso-auth-token>
UPLOAD_STORAGE_BACKEND=supabase
SUPABASE_URL=<your-supabase-url>
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>
# or:
# SUPABASE_SECRET_KEY=<your-supabase-secret-key>
SUPABASE_STORAGE_BUCKET=uploads
JWT_SECRET=<your-64-char-random-secret>
ADMIN_EMAIL=you@yourdomain.com
ADMIN_PASSWORD=<your-strong-password>
PORT=3000
```

```bash
chmod 600 /var/www/loving-berne-doodles/.env
```

**4. Install PM2 and start the app**

```bash
npm install -g pm2
cd /var/www/loving-berne-doodles
pm2 start ecosystem.config.js
pm2 save
pm2 startup   # follow the printed command to enable auto-start on reboot
```

**5. Configure Nginx as a reverse proxy with TLS**

Install Certbot:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Create `/etc/nginx/sites-available/loving-berne-doodles`:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    include             /etc/letsencrypt/options-ssl-nginx.conf;

    client_max_body_size 10M;

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection keep-alive;
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/loving-berne-doodles /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

---

### Option B - Docker

```bash
docker build -t loving-berne-doodles .
docker run -d \
  --name loving-berne-doodles \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e DATABASE_BACKEND=turso \
  -e TURSO_DATABASE_URL=<your-turso-url> \
  -e TURSO_AUTH_TOKEN=<your-turso-auth-token> \
  -e UPLOAD_STORAGE_BACKEND=supabase \
  -e SUPABASE_URL=<your-supabase-url> \
  -e SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key> \
  -e SUPABASE_STORAGE_BUCKET=uploads \
  -e JWT_SECRET=<your-secret> \
  -e ADMIN_EMAIL=you@yourdomain.com \
  -e ADMIN_PASSWORD=<your-password> \
  loving-berne-doodles
```

---

### Option C - Render.com

1. Push this repository to GitHub.
2. Create a new **Web Service** on Render, connected to the repo.
3. Set **Build Command**: `npm install --omit=dev`
4. Set **Start Command**: `npm start`
5. Under **Environment**, add:
   - `NODE_ENV` = `production`
   - `DATABASE_BACKEND` = `turso`
   - `TURSO_DATABASE_URL` = your Turso database URL
   - `TURSO_AUTH_TOKEN` = your Turso auth token
   - `UPLOAD_STORAGE_BACKEND` = `supabase`
   - `SUPABASE_URL` = your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase service role key (or `SUPABASE_SECRET_KEY`)
   - `SUPABASE_STORAGE_BUCKET` = `uploads` (or your chosen public bucket)
   - `JWT_SECRET` = (generate with the command above)
   - `ADMIN_EMAIL` = your email
   - `ADMIN_PASSWORD` = your password
6. Ensure the Supabase bucket is configured for public read access if you want direct image URLs to render publicly.

---

## Database backup

If you run local SQLite (`DATABASE_BACKEND=sqlite`), the database is `data/content.db`:

```bash
# Copy to a safe location
cp data/content.db data/content.db.bak

# Or dump to SQL for portability
sqlite3 data/content.db .dump > backup-$(date +%F).sql
```

If you run Turso (`DATABASE_BACKEND=turso`), use Turso backup/export tools from your Turso project (not local file copies).

---

## API reference

### Public endpoints

| Method | Path                    | Description                                                  |
| ------ | ----------------------- | ------------------------------------------------------------ |
| `GET`  | `/api/health`           | Health check                                                 |
| `GET`  | `/api/content`          | All content (settings, litters, gallery, pricing)            |
| `GET`  | `/api/site-settings`    | Site settings only                                           |
| `GET`  | `/api/litters`          | All current litters (homepage filters to featured only)      |
| `GET`  | `/api/gallery`          | Gallery items                                                |
| `GET`  | `/api/pricing`          | Pricing cards                                                |
| `POST` | `/api/contact/whatsapp` | Build a WhatsApp deep-link. Body: `{ name, email, message }` |

### Auth endpoints

| Method | Path               | Description                                                               |
| ------ | ------------------ | ------------------------------------------------------------------------- |
| `POST` | `/api/auth/login`  | Login. Body: `{ email, password }`. Rate limited: 20 attempts per 15 min. |
| `POST` | `/api/auth/logout` | Revoke the current token. Requires `Authorization: Bearer <token>`        |
| `GET`  | `/api/auth/me`     | Get current user info. Requires auth.                                     |

### Protected admin endpoints (require `Authorization: Bearer <token>`)

| Method   | Path                       | Description                                                      |
| -------- | -------------------------- | ---------------------------------------------------------------- |
| `PUT`    | `/api/admin/site-settings` | Update site settings                                             |
| `POST`   | `/api/admin/litters`       | Create a litter                                                  |
| `PUT`    | `/api/admin/litters/:id`   | Update a litter                                                  |
| `DELETE` | `/api/admin/litters/:id`   | Delete a litter                                                  |
| `POST`   | `/api/admin/gallery`       | Add a gallery item                                               |
| `PUT`    | `/api/admin/gallery/:id`   | Update a gallery item                                            |
| `DELETE` | `/api/admin/gallery/:id`   | Delete a gallery item                                            |
| `POST`   | `/api/admin/pricing`       | Add a pricing card                                               |
| `PUT`    | `/api/admin/pricing/:id`   | Update a pricing card                                            |
| `DELETE` | `/api/admin/pricing/:id`   | Delete a pricing card                                            |
| `POST`   | `/api/admin/uploads/image` | Upload image (form-data field: `image`, max 5 MB, JPEG/PNG/WEBP) |
| `GET`    | `/api/admin/uploads/images` | List uploaded images (URL + metadata)                           |
| `DELETE` | `/api/admin/uploads/images/:filename` | Delete an uploaded image and catalog entry           |

---

## Admin dashboard

- Login: `/admin/login`
- Dashboard: `/admin`

Dashboard sections:

- Site settings manager
- Litters manager (add/edit/delete + publish + homepage featured toggle)
- Gallery manager (add/edit/delete + publish)
- Pricing cards manager
- Image upload utility
- Uploaded Image Library (preview, URL copy support, upload date, delete)
