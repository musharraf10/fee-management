# Hostel Mess Fee Management System (MERN Stack)

A production-minded Hostel Mess Fee Management System for B.Tech college hostels, built with React (Vite + Tailwind CSS), Node.js/Express, and MongoDB (Mongoose).

## Features

- **Authentication & Role-Based Access Control (RBAC)**:
  - JWT stored in secure `HttpOnly` cookies (with Bearer token fallback).
  - Two roles: **Admin** (full management) and **Viewer** (read-only access).
  - No public admin registration; initial admin created via secure CLI seed script.
  - Login, logout, failed login, and unauthorized access attempt logging.
- **Student Management**:
  - Complete CRUD with unique, indexed Roll Numbers, Year (1–4), Branch, and Active/Inactive status.
  - Search by roll number/name, filter by year/branch/status, pagination, and soft deactivation (financial history is never orphaned or deleted).
- **Excel Import & Export (SheetJS)**:
  - Downloadable `.xlsx` template (`Roll Number`, `Name`, `Year`, `Branch`).
  - Two-step Preview & Confirm import with row-by-row validation, intra-file and DB duplicate detection, separate valid/rejected previews, and persistent `ImportJob` history.
  - Excel exports for Students, Payment History, Pending Dues, and Monthly Collection.
- **Fee Configuration & Monthly Fee Generation**:
  - Configurable default monthly mess fee and due day in Settings.
  - Historical fee preservation: updating the default fee affects only future generated records.
  - Batch monthly fee generation preventing duplicates, plus authorized individual fee adjustments with mandatory audit reasons.
- **Payments, Partial Payments, Reversals & Receipts**:
  - Full and partial payments (`Cash`, `UPI`, `Bank Transfer`) with backend-calculated outstanding balances.
  - MongoDB ACID replica-set transactions wrapping payment/reversal writes, fee balance recalculation, and audit log writes atomically.
  - Idempotency key support preventing duplicate submissions and safe concurrent request handling.
  - Non-destructive payment reversals: original payment is preserved and marked `Reversed`, linked to a `Reversal` record with admin ID and reason.
  - Printable payment receipts and student-wise financial statements.
- **Pending Dues & Overdue Management**:
  - Real-time overdue detection, `daysOverdue` calculation, filters (`All Pending`, `Due Today`, `Due This Week`, `Overdue`, `Paid`, Month, Year, Branch), and sorting.
- **Audit Logs & Financial Reports**:
  - Append-only, immutable `AuditLog` collection with filtering by date range, user, action, and module.
  - 8 backend-aggregated reports (Daily Collection, Monthly Collection, Pending Dues, Overdue Students, Student Statement, Payment Methods, Monthly Fee Generation, Reversed Payments) with printable views and Excel downloads.
- **Live Dashboard**:
  - 6 KPI cards, 6-month collection vs. billed bar chart, payment method distribution chart, recent payments, recent activities, top outstanding dues, and upcoming due dates.

## Architecture Overview

```text
client/   # React 19 + Vite + Tailwind CSS v4 + Recharts + Axios + SheetJS
server/   # Node.js + Express + Mongoose + JWT + Helmet + Rate Limit + Multer + SheetJS
```

## Prerequisites

- **Node.js** v20+ (tested on Node v24.20.0)
- **MongoDB** 6+ or 7+ configured as a **Replica Set** (`rs0`), required for multi-document ACID transactions.

## Local MongoDB Replica Set Setup (Development)

### Option 1: Local `mongod` with `--replSet rs0`
1. Create a local data directory, e.g. `C:\data\rs0` (Windows) or `/data/rs0` (Linux/macOS).
2. Start MongoDB with replica set enabled:
   ```bash
   mongod --replSet rs0 --dbpath C:\data\rs0 --port 27017
   ```
3. Initialize the replica set using `mongosh`:
   ```bash
   mongosh --eval "rs.initiate()"
   ```
4. Verify replica set status:
   ```bash
   mongosh --eval "rs.status()"
   ```

### Option 2: Docker Single-Node Replica Set
```bash
docker run -d --name hostel-mongo -p 27017:27017 mongo:7 --replSet rs0
docker exec -it hostel-mongo mongosh --eval "rs.initiate()"
```

## Environment Variables

Copy `server/.env.example` to `server/.env` and configure values:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hostel_mess_fee_db?replicaSet=rs0
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_chars
JWT_EXPIRES_IN=8h
COOKIE_NAME=hmf_token
CORS_ORIGIN=http://localhost:5173
DEFAULT_MONTHLY_FEE=4500
DEFAULT_DUE_DAY=10
INITIAL_ADMIN_NAME=Hostel Mess Admin
INITIAL_ADMIN_EMAIL=admin@hostel.local
INITIAL_ADMIN_PASSWORD=ChangeThisStrongPassword123!
```

## Running the Application

1. **Install dependencies**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
2. **Create the initial Admin user**
   ```bash
   cd server && npm run seed:admin
   ```
3. **Start backend & frontend**
   ```bash
   # Terminal 1 (Backend - http://localhost:5000)
   cd server && npm run dev

   # Terminal 2 (Frontend - http://localhost:5173)
   cd client && npm run dev
   ```

## Testing & Verification

Backend automated integration tests use `node --test` and `mongodb-memory-server` (`MongoMemoryReplSet`) to exercise real replica-set transactions, concurrency, RBAC, and audit atomicity:

```bash
cd server && npm test
```

Frontend lint and production build:

```bash
cd client && npm run lint && npm run build
```

## API Endpoints Summary

- **Auth**: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET/POST /api/auth/users`, `PATCH /api/auth/users/:id/status`
- **Students**: `GET/POST /api/students`, `GET/PUT /api/students/:id`, `PATCH /api/students/:id/deactivate`
- **Excel Import/Export**: `GET /api/import/template`, `POST /api/import/preview`, `POST /api/import/confirm`, `GET /api/import/history`, `GET /api/export/students`, `GET /api/export/payments`, `GET /api/export/dues`, `GET /api/export/monthly-collection`
- **Fees & Settings**: `GET/POST /api/fees`, `POST /api/fees/generate`, `GET/PUT /api/fees/:id`, `GET /api/fees/student/:studentId`, `GET/PUT /api/settings`
- **Payments**: `GET/POST /api/payments`, `GET /api/payments/:id`, `POST /api/payments/:id/reverse`, `GET /api/payments/student/:studentId`
- **Dues**: `GET /api/dues`, `GET /api/dues/overdue`, `GET /api/dues/upcoming`
- **Reports**: `GET /api/reports/dashboard`, `GET /api/reports/daily`, `GET /api/reports/monthly`, `GET /api/reports/outstanding`, `GET /api/reports/overdue`, `GET /api/reports/payment-methods`, `GET /api/reports/fee-generation`, `GET /api/reports/reversed`, `GET /api/reports/student/:studentId`
- **Audit Logs**: `GET /api/audit-logs`, `GET /api/audit-logs/:id`
