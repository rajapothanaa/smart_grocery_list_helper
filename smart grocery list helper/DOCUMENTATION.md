# Smart Grocery List Helper — Code Documentation

## 1. Project Overview

**Smart Grocery List Helper** is a full-stack single-page web application built with **Flask (Python)** 
 **vanilla JavaScript**. It helps users manage grocery items, track stock levels, monitor expiry dates, get smart shopping recommendations, and record purchases — all through a modern, responsive UI with dark/light theme support and animated particle backgrounds.

---

## 2. Tech Stack

| Layer       | Technology                                      |
|-------------|--------------------------------------------------|
| Backend     | Python 3.13, Flask 3.x                           |
| Database    | SQLite (via `sqlite3` standard library)          |
| Frontend    | Vanilla JavaScript (ES6+), HTML5, CSS3           |
| Charts      | Chart.js 4.x                                     |
| Icons       | Font Awesome 6.5                                 |
| Dependency  | Only `flask>=3.0.0` (in `requirements.txt`)     |

---

## 3. Project Structure

```
smart grocery list helper/
├── app.py                 # Flask application — all API routes
├── database.py            # Database layer — SQLite schema, CRUD, business logic
├── requirements.txt       # Python dependencies (Flask)
├── grocery.db             # SQLite database (auto-created at runtime)
├── templates/
│   └── index.html         # Single-page HTML (all views/modals)
├── static/
│   ├── css/
│   │   └── style.css      # Full application styling (2596 lines)
│   └── js/
│       ├── app.js          # Core frontend logic (1465 lines)
│       └── particles.js    # Floating particle background animation
```

---

## 4. Backend — `app.py` (Main Entry Point)

### 4.1 Application Setup
- Creates a Flask app instance.
- Calls `db.init_db()` on startup to initialize the database schema and seed default categories.
- Runs on `http://127.0.0.1:5000` in debug mode.

### 4.2 API Endpoints

| Method   | Endpoint                                | Purpose                                           |
|----------|------------------------------------------|---------------------------------------------------|
| `GET`    | `/`                                      | Serves the single-page `index.html`               |
| `GET`    | `/api/dashboard`                         | Returns dashboard stats (totals, expiry, charts)  |
| `GET`    | `/api/items`                             | List all grocery items with computed status        |
| `POST`   | `/api/items`                             | Add a new item                                    |
| `PUT`    | `/api/items/<id>`                        | Update an existing item                           |
| `DELETE` | `/api/items/<id>`                        | Delete an item                                    |
| `POST`   | `/api/items/<id>/purchase`               | Mark item as purchased (moves to history)         |
| `POST`   | `/api/items/<id>/offline-purchase`       | Record an offline/in-store purchase (restocks)    |
| `GET`    | `/api/items/search?q=`                   | Search items by name                              |
| `GET`    | `/api/categories`                        | List all categories                               |
| `POST`   | `/api/categories`                        | Add a new category                                |
| `GET`    | `/api/recommendations`                   | Get smart shopping recommendations                |
| `GET`    | `/api/notifications?unread=true`         | Get notifications (unread or all)                 |
| `POST`   | `/api/notifications/<id>/read`           | Mark a notification as read                       |
| `POST`   | `/api/notifications/read-all`            | Mark all notifications as read                    |
| `POST`   | `/api/notifications/nearby`              | Create location-based nearby store notification   |
| `GET`    | `/api/history`                           | Get purchase history (last 50)                    |
| `POST`   | `/api/history/clear`                     | Clear all purchase history                        |
| `GET`    | `/api/orders?status=`                    | Get orders (optionally filtered by status)        |
| `POST`   | `/api/orders`                            | Create a new order                                |
| `POST`   | `/api/orders/<id>/bought`                | Mark order as received/bought                     |
| `POST`   | `/api/orders/<id>/cancel`                | Cancel an order                                   |
| `GET`    | `/api/orders/active-count`               | Get count of active (pending) orders              |
| `POST`   | `/api/reset`                             | Reset ALL data (factory reset)                    |
| `POST`   | `/api/seed`                              | Load sample demo data (15 items + 8 history)      |

### 4.3 Key Design Decisions
- **RESTful JSON API**: All data exchange uses JSON; the frontend is fully decoupled.
- **No authentication**: Designed as a local/personal-use tool.
- **Sample data seeding**: The `/api/seed` endpoint populates realistic demo data for testing.

---

## 5. Database Layer — `database.py`

### 5.1 Schema (5 Tables)

```
┌─────────────────────┐    ┌─────────────────────────┐
│     categories       │    │         items            │
├─────────────────────┤    ├─────────────────────────┤
│ id (PK, AUTO)       │◄───│ category_id (FK)        │
│ name (UNIQUE)       │    │ id (PK, AUTO)           │
│ icon (emoji)        │    │ name                    │
│ color (hex)         │    │ quantity                │
└─────────────────────┘    │ unit                    │
                           │ threshold               │
                           │ expiry_date             │
                           │ price                   │
                           │ date_added              │
                           │ last_updated            │
                           └─────────────────────────┘

┌─────────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐
│   purchase_history       │  │   notifications      │  │      orders          │
├─────────────────────────┤  ├─────────────────────┤  ├─────────────────────┤
│ id (PK)                 │  │ id (PK)             │  │ id (PK)             │
│ item_name               │  │ message             │  │ item_name           │
│ category                │  │ type                │  │ store               │
│ quantity                │  │ is_read             │  │ quantity            │
│ price                   │  │ created_at          │  │ status (ordered/    │
│ purchase_date           │  └─────────────────────┘  │         bought)     │
└─────────────────────────┘                           │ ordered_at          │
                                                      │ bought_at           │
                                                      └─────────────────────┘
```

### 5.2 Default Categories (Seeded on First Run)
Fruits 🍎, Vegetables 🥦, Dairy 🥛, Grains & Cereals 🌾, Meat & Fish 🥩, Snacks 🍿, Beverages 🥤, Bakery 🍞, Frozen Foods 🧊, Household 🏠

### 5.3 Core Business Logic

#### Stock Status Computation (`get_all_items`)
Each item gets a computed status based on quantity vs threshold:
- **`out`** → quantity ≤ 0 → "Out of Stock"
- **`low`** → quantity ≤ threshold → "Low Stock"  
- **`ok`** → otherwise → "In Stock"

#### Expiry Status Computation
Each item with an expiry date gets:
- **`expired`** → past the date
- **`expiring`** → within 3 days
- **`ok`** → more than 3 days left

#### Smart Recommendations (`get_recommendations`)
Generates prioritized shopping suggestions from 4 sources:
1. **Out-of-stock items** → High priority 🔴
2. **Low-stock items** → Medium priority ⚠️
3. **Expiring-soon items** → High priority ⏰
4. **Frequently purchased items** not in current inventory (≥2 past purchases) → Low priority 🔄

Results are sorted by priority: `high → medium → low`.

#### Offline Purchase (`record_offline_purchase`)
When a user buys an item in-store:
- Adds purchased quantity to current stock
- Updates price if a new price is given
- Records the purchase in `purchase_history`
- Generates a restock notification

#### Dashboard Stats (`get_dashboard_stats`)
Returns aggregated data:
- Total items, low stock count, out-of-stock count
- Expiring (within 3 days) and expired counts
- Category breakdown with item counts and colors
- 10 most recent purchases

### 5.4 Notification System
- **Auto-generated alerts**: When items are added/updated with low stock, deleted, restocked, or when orders change status.
- **Randomized messages**: Each notification type picks from a pool of 2–3 dialogue templates for natural variety.
- **Notification types**: `info`, `warning`, `danger`, `success`, `order`, `nearby`
- **Alert scanning** (`check_and_generate_alerts`): Scans all items for low stock, expired, and expiring-soon conditions.

### 5.5 Order Tracking
Supports a simple order lifecycle:
- **Create** → status = `ordered`
- **Mark bought** → status = `bought`, timestamp recorded
- **Cancel** → order deleted from database

---

## 6. Frontend — `templates/index.html`

### 6.1 Single-Page Architecture
All 6 pages are rendered as `<section class="page">` elements within the same HTML file. Only one page is visible at a time via the `.active` class. Navigation is handled client-side with no page reloads.

### 6.2 Pages
| Page         | Purpose                                                  |
|--------------|----------------------------------------------------------|
| **Dashboard** | Stats cards, category pie chart, stock bar chart, recommendations |
| **My Items** | Full item table with category/status filters and CRUD actions |
| **Shopping List** | Auto-generated list of items to buy (from recommendations engine) |
| **Categories** | View all categories as a visual grid                     |
| **History**  | Chronological purchase history log                       |
| **Orders**   | Track online/app grocery orders with status filtering    |

### 6.3 Modals
- **Add/Edit Item Modal**: Full form with name, category, quantity, unit, threshold, expiry date, and price fields.
- **Add Category Modal**: Name, emoji icon, and color picker.
- **Offline Purchase Modal**: Record in-store purchases with quantity and price.

### 6.4 UI Components
- **Navbar**: Logo, global search bar, notification bell with badge, location toggle, theme toggle.
- **Sidebar** (left): Page navigation menu + "Add Item" button.
- **Inventory Sidebar** (right): Real-time inventory grouped by category with item filtering.
- **Nearby Store Banner**: Shown when geolocation detects a nearby grocery store.
- **Toast Notifications**: Temporary pop-up messages for user feedback.

---

## 7. Frontend Logic — `static/js/app.js`

### 7.1 State Management
```javascript
let allItems = [];          // Cached list of all items
let allCategories = [];     // Cached list of all categories
let categoryChart = null;   // Chart.js doughnut instance
let stockChart = null;      // Chart.js bar chart instance
let locationWatchId = null; // Geolocation watch ID
```

### 7.2 Initialization Flow
On `DOMContentLoaded`:
1. `initNavigation()` — Attach click handlers to sidebar nav items
2. `initTheme()` — Load saved theme preference (light/dark)
3. `initSearch()` — Set up debounced (300ms) global search
4. `initInventorySidebar()` — Initialize right-side inventory panel
5. `loadDashboard()` — Fetch and render dashboard stats + charts
6. `loadCategories()` — Fetch categories for dropdown menus
7. `loadItems()` — Fetch and render all grocery items
8. `loadNotifications()` — Fetch unread notifications, update badge
9. `loadOrderBadge()` — Show active order count in nav
10. `initLocationTracking()` — Start geolocation-based store detection

### 7.3 Key Frontend Features

#### Theme Switching
- Persisted in `localStorage`
- Smooth radial transition animation from click point
- Star particles (dark mode) or sunburst effect (light mode)
- Random dialogue message displayed

#### Dashboard Charts (Chart.js)
- **Category Doughnut Chart**: Items grouped by category with matching colors
- **Stock Status Bar Chart**: Visual comparison of OK / Low / Out-of-stock counts

#### Animated Stat Numbers
Numbers on dashboard cards animate from current value to target value over 800ms using `requestAnimationFrame`.

#### Search
Global search with 300ms debounce. Fires an API call to `/api/items/search?q=` and renders results in the Items table.

#### Geolocation / Nearby Store Detection
- Uses browser `navigator.geolocation.watchPosition`
- Queries Overpass API (OpenStreetMap) for nearby grocery stores
- Shows a banner when a store is within proximity
- Sends a notification to the backend

---

## 8. Styling — `static/css/style.css`

### 8.1 Design System
- **CSS Custom Properties** for consistent theming (30+ variables)
- **Light and Dark themes** via `[data-theme="dark"]` attribute
- Smooth theme transitions with `0.6s ease` on background, color, border, box-shadow

### 8.2 Layout
- **Navbar** (fixed top, 64px height)
- **Sidebar** (fixed left, 240px width, dark background)
- **Main Content** (scrollable center area)
- **Inventory Sidebar** (collapsible right panel)

### 8.3 Visual Polish
- Card shadows with 3 intensity levels (`sm`, `md`, `lg`)
- Border radius tokens (`8px` to `20px`)
- Cubic-bezier transitions for smooth interactions
- Responsive font stack: Segoe UI, system fonts, Roboto

---

## 9. Particle Background — `static/js/particles.js`

Renders an animated floating particle effect on a full-screen `<canvas>` element behind all content. Creates an ambient, modern visual feel for the application.

---

## 10. How to Run

```bash
# 1. Install dependency
pip install flask

# 2. Run the application
python app.py

# 3. Open in browser
# http://127.0.0.1:5000
```

The SQLite database (`grocery.db`) is created automatically on first run with 10 default categories pre-seeded.

---

## 11. Data Flow Summary

```
User Action (Browser)
       │
       ▼
   app.js (fetch API call)
       │
       ▼
   app.py (Flask route handler)
       │
       ▼
   database.py (SQLite query + business logic)
       │
       ▼
   JSON response → app.js renders UI update
```

---

## 12. Key Code Patterns

| Pattern                  | Where Used                              | Purpose                                     |
|--------------------------|-----------------------------------------|---------------------------------------------|
| Row Factory (`sqlite3.Row`) | `database.py` → `get_connection()`    | Access columns by name instead of index     |
| Foreign Keys (PRAGMA)    | `database.py` → `get_connection()`      | Enforce category–item relationships         |
| Randomized Dialogues     | `database.py` → notification templates  | Natural, varied notification messages       |
| Debounced Search         | `app.js` → `initSearch()`              | Avoid excessive API calls on keystrokes     |
| Animated Number Counter  | `app.js` → `animateNumber()`           | Smooth stat card transitions                |
| CSS Custom Properties    | `style.css` → `:root` / `[data-theme]` | Centralized theming without JS overhead     |
| SPA Pattern              | `index.html` → section toggling         | All pages in one HTML, no page reloads      |
