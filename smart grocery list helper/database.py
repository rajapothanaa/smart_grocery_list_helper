import sqlite3
import random
from datetime import datetime, timedelta

DB_NAME = "grocery.db"


def get_connection():
    """Get a database connection with row factory."""
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """Initialize the database tables and seed default categories."""
    conn = get_connection()
    cursor = conn.cursor()

    # Create categories table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            icon TEXT DEFAULT '📦',
            color TEXT DEFAULT '#2ECC71'
        )
    """)

    # Create grocery items table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category_id INTEGER,
            quantity INTEGER DEFAULT 0,
            unit TEXT DEFAULT 'pcs',
            threshold INTEGER DEFAULT 2,
            expiry_date TEXT,
            price REAL DEFAULT 0.0,
            date_added TEXT DEFAULT (datetime('now')),
            last_updated TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (category_id) REFERENCES categories(id)
        )
    """)

    # Create purchase history table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS purchase_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item_name TEXT NOT NULL,
            category TEXT,
            quantity INTEGER DEFAULT 1,
            price REAL DEFAULT 0.0,
            purchase_date TEXT DEFAULT (datetime('now'))
        )
    """)

    # Create notifications table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            message TEXT NOT NULL,
            type TEXT DEFAULT 'info',
            is_read INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now'))
        )
    """)

    # Create orders table for tracking online orders
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item_name TEXT NOT NULL,
            store TEXT NOT NULL,
            quantity INTEGER DEFAULT 1,
            status TEXT DEFAULT 'ordered',
            ordered_at TEXT DEFAULT (datetime('now')),
            bought_at TEXT
        )
    """)

    # Seed default categories if empty
    cursor.execute("SELECT COUNT(*) FROM categories")
    if cursor.fetchone()[0] == 0:
        default_categories = [
            ("Fruits", "🍎", "#E74C3C"),
            ("Vegetables", "🥦", "#27AE60"),
            ("Dairy", "🥛", "#3498DB"),
            ("Grains & Cereals", "🌾", "#F39C12"),
            ("Meat & Fish", "🥩", "#E67E22"),
            ("Snacks", "🍿", "#9B59B6"),
            ("Beverages", "🥤", "#1ABC9C"),
            ("Bakery", "🍞", "#D35400"),
            ("Frozen Foods", "🧊", "#2980B9"),
            ("Household", "🏠", "#7F8C8D"),
        ]
        cursor.executemany(
            "INSERT INTO categories (name, icon, color) VALUES (?, ?, ?)",
            default_categories,
        )

    conn.commit()
    conn.close()


# ──────────────── CATEGORY OPERATIONS ────────────────


def get_all_categories():
    conn = get_connection()
    categories = conn.execute("SELECT * FROM categories ORDER BY name").fetchall()
    conn.close()
    return [dict(c) for c in categories]


def add_category(name, icon="📦", color="#2ECC71"):
    conn = get_connection()
    try:
        conn.execute(
            "INSERT INTO categories (name, icon, color) VALUES (?, ?, ?)",
            (name, icon, color),
        )
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        return False
    finally:
        conn.close()


# ──────────────── ITEM OPERATIONS ────────────────


def get_all_items():
    conn = get_connection()
    items = conn.execute("""
        SELECT items.*, categories.name as category_name, 
               categories.icon as category_icon, categories.color as category_color
        FROM items
        LEFT JOIN categories ON items.category_id = categories.id
        ORDER BY items.name
    """).fetchall()
    conn.close()
    result = []
    for item in items:
        d = dict(item)
        # Calculate status
        d["status"] = "ok"
        d["status_label"] = "In Stock"
        if d["quantity"] <= 0:
            d["status"] = "out"
            d["status_label"] = "Out of Stock"
        elif d["quantity"] <= d["threshold"]:
            d["status"] = "low"
            d["status_label"] = "Low Stock"

        # Check expiry
        if d["expiry_date"]:
            try:
                exp = datetime.strptime(d["expiry_date"], "%Y-%m-%d")
                today = datetime.now()
                days_left = (exp - today).days
                if days_left < 0:
                    d["expiry_status"] = "expired"
                    d["expiry_label"] = "Expired!"
                elif days_left <= 3:
                    d["expiry_status"] = "expiring"
                    d["expiry_label"] = f"Expires in {days_left}d"
                else:
                    d["expiry_status"] = "ok"
                    d["expiry_label"] = f"{days_left}d left"
            except ValueError:
                d["expiry_status"] = "ok"
                d["expiry_label"] = ""
        else:
            d["expiry_status"] = "none"
            d["expiry_label"] = "No date"
        result.append(d)
    return result


def add_item(name, category_id, quantity, unit, threshold, expiry_date, price):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        """INSERT INTO items (name, category_id, quantity, unit, threshold, expiry_date, price)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (name, category_id, quantity, unit, threshold, expiry_date or None, price),
    )
    conn.commit()
    item_id = cursor.lastrowid
    conn.close()

    # Generate notification if needed
    if quantity <= threshold:
        msg = random.choice(ITEM_ADDED_LOW_DIALOGUES).format(name=name, qty=quantity, unit=unit)
        _create_notification(msg, "warning")

    return item_id


def update_item(item_id, name, category_id, quantity, unit, threshold, expiry_date, price):
    conn = get_connection()
    conn.execute(
        """UPDATE items SET name=?, category_id=?, quantity=?, unit=?, threshold=?, 
           expiry_date=?, price=?, last_updated=datetime('now')
           WHERE id=?""",
        (name, category_id, quantity, unit, threshold, expiry_date or None, price, item_id),
    )
    conn.commit()
    conn.close()

    if quantity <= threshold:
        msg = random.choice(ITEM_UPDATE_LOW_DIALOGUES).format(name=name, qty=quantity, unit=unit)
        _create_notification(msg, "warning")

    return True


def delete_item(item_id):
    conn = get_connection()
    # Get item info before deleting
    item = conn.execute("SELECT name FROM items WHERE id=?", (item_id,)).fetchone()
    conn.execute("DELETE FROM items WHERE id=?", (item_id,))
    conn.commit()
    conn.close()
    if item:
        msg = random.choice(ITEM_DELETED_DIALOGUES).format(name=item['name'])
        _create_notification(msg, "info")
    return True


def mark_purchased(item_id):
    """Mark item as purchased - adds to history and resets stock."""
    conn = get_connection()
    item = conn.execute("""
        SELECT items.*, categories.name as category_name 
        FROM items LEFT JOIN categories ON items.category_id = categories.id
        WHERE items.id=?
    """, (item_id,)).fetchone()

    if item:
        conn.execute(
            """INSERT INTO purchase_history (item_name, category, quantity, price)
               VALUES (?, ?, ?, ?)""",
            (item["name"], item["category_name"], item["quantity"], item["price"]),
        )
        conn.commit()
    conn.close()
    return True


def record_offline_purchase(item_id, quantity, price):
    """Record an offline purchase - restocks item and adds to purchase history."""
    conn = get_connection()
    item = conn.execute("""
        SELECT items.*, categories.name as category_name
        FROM items LEFT JOIN categories ON items.category_id = categories.id
        WHERE items.id=?
    """, (item_id,)).fetchone()

    if not item:
        conn.close()
        return False

    # Update the item stock (add purchased quantity)
    new_qty = item["quantity"] + quantity
    new_price = price if price > 0 else item["price"]
    conn.execute(
        """UPDATE items SET quantity=?, price=?, last_updated=datetime('now') WHERE id=?""",
        (new_qty, new_price, item_id),
    )

    # Add to purchase history
    conn.execute(
        """INSERT INTO purchase_history (item_name, category, quantity, price)
           VALUES (?, ?, ?, ?)""",
        (item["name"], item["category_name"], quantity, new_price),
    )
    conn.commit()
    conn.close()

    # Restock notification
    restock_dialogues = [
        f"📦 '{item['name']}' restocked! +{quantity} {item['unit']} added to inventory.",
        f"📦 Stock updated: '{item['name']}' +{quantity} {item['unit']}.",
        f"📦 '{item['name']}' restocked with {quantity} {item['unit']}. Inventory updated!",
    ]
    _create_notification(random.choice(restock_dialogues), "success")

    return True


# ──────────────── DASHBOARD / STATS ────────────────


def get_dashboard_stats():
    conn = get_connection()

    total = conn.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    low_stock = conn.execute(
        "SELECT COUNT(*) FROM items WHERE quantity <= threshold AND quantity > 0"
    ).fetchone()[0]
    out_of_stock = conn.execute(
        "SELECT COUNT(*) FROM items WHERE quantity <= 0"
    ).fetchone()[0]

    # Expiring items (within 3 days)
    today = datetime.now().strftime("%Y-%m-%d")
    three_days = (datetime.now() + timedelta(days=3)).strftime("%Y-%m-%d")
    expiring = conn.execute(
        "SELECT COUNT(*) FROM items WHERE expiry_date IS NOT NULL AND expiry_date <= ? AND expiry_date >= ?",
        (three_days, today),
    ).fetchone()[0]

    expired = conn.execute(
        "SELECT COUNT(*) FROM items WHERE expiry_date IS NOT NULL AND expiry_date < ?",
        (today,),
    ).fetchone()[0]

    # Category breakdown
    category_stats = conn.execute("""
        SELECT categories.name, categories.color, COUNT(items.id) as count
        FROM categories
        LEFT JOIN items ON categories.id = items.category_id
        GROUP BY categories.id
        HAVING count > 0
        ORDER BY count DESC
    """).fetchall()

    # Recent purchases
    recent_purchases = conn.execute("""
        SELECT * FROM purchase_history ORDER BY purchase_date DESC LIMIT 10
    """).fetchall()

    conn.close()

    return {
        "total_items": total,
        "low_stock": low_stock,
        "out_of_stock": out_of_stock,
        "expiring": expiring,
        "expired": expired,
        "category_stats": [dict(c) for c in category_stats],
        "recent_purchases": [dict(p) for p in recent_purchases],
    }


# ──────────────── SMART RECOMMENDATIONS ────────────────


def get_recommendations():
    """Generate smart shopping recommendations."""
    conn = get_connection()
    recommendations = []

    # Low stock items
    low_items = conn.execute("""
        SELECT items.name, items.quantity, items.unit, items.threshold, categories.name as category
        FROM items 
        LEFT JOIN categories ON items.category_id = categories.id
        WHERE items.quantity <= items.threshold AND items.quantity > 0
    """).fetchall()
    for item in low_items:
        recommendations.append({
            "item": item["name"],
            "reason": f"Low stock ({item['quantity']} {item['unit']} left, threshold: {item['threshold']})",
            "priority": "medium",
            "icon": "⚠️",
        })

    # Out of stock items
    out_items = conn.execute("""
        SELECT items.name, items.unit, categories.name as category
        FROM items 
        LEFT JOIN categories ON items.category_id = categories.id
        WHERE items.quantity <= 0
    """).fetchall()
    for item in out_items:
        recommendations.append({
            "item": item["name"],
            "reason": "Out of stock!",
            "priority": "high",
            "icon": "🔴",
        })

    # Expiring items
    today = datetime.now().strftime("%Y-%m-%d")
    three_days = (datetime.now() + timedelta(days=3)).strftime("%Y-%m-%d")
    expiring = conn.execute("""
        SELECT items.name, items.expiry_date, items.unit
        FROM items
        WHERE items.expiry_date IS NOT NULL AND items.expiry_date <= ? AND items.expiry_date >= ?
    """, (three_days, today)).fetchall()
    for item in expiring:
        recommendations.append({
            "item": item["name"],
            "reason": f"Expiring on {item['expiry_date']}",
            "priority": "high",
            "icon": "⏰",
        })

    # Frequently purchased items not in current inventory
    frequent = conn.execute("""
        SELECT item_name, COUNT(*) as purchase_count
        FROM purchase_history
        WHERE item_name NOT IN (SELECT name FROM items WHERE quantity > 0)
        GROUP BY item_name
        HAVING purchase_count >= 2
        ORDER BY purchase_count DESC
        LIMIT 5
    """).fetchall()
    for item in frequent:
        recommendations.append({
            "item": item["item_name"],
            "reason": f"Frequently bought ({item['purchase_count']} times)",
            "priority": "low",
            "icon": "🔄",
        })

    conn.close()

    # Sort by priority
    priority_order = {"high": 0, "medium": 1, "low": 2}
    recommendations.sort(key=lambda x: priority_order.get(x["priority"], 3))

    return recommendations


# ──────────────── NOTIFICATIONS ────────────────

# Notification message templates for alerts
LOW_STOCK_DIALOGUES = [
    "⚠️ '{name}' is running low — only {qty} {unit} left.",
    "⚠️ Low stock alert: '{name}' has {qty} {unit} remaining.",
    "⚠️ '{name}' stock is below threshold ({qty} {unit} left). Time to restock!",
]

OUT_OF_STOCK_DIALOGUES = [
    "🚨 '{name}' is out of stock! Please reorder soon.",
    "🚨 Out of stock: '{name}'. Add it to your shopping list!",
    "🚨 '{name}' has run out. Time to buy more!",
]

EXPIRED_DIALOGUES = [
    "🔴 '{name}' expired on {date}. Please discard it.",
    "🔴 Expired: '{name}' (expired {date}). Remove from inventory.",
    "🔴 '{name}' is past its expiry date ({date}). Do not consume.",
]

EXPIRING_SOON_DIALOGUES = [
    "⏰ '{name}' is expiring soon ({date}). Use it before it goes bad!",
    "⏰ Heads up: '{name}' expires on {date}.",
    "⏰ '{name}' will expire on {date}. Plan to use it soon.",
]

ITEM_ADDED_LOW_DIALOGUES = [
    "⚠️ '{name}' added, but stock is low ({qty} {unit}). Consider ordering more.",
    "⚠️ New item '{name}' has low stock ({qty} {unit}). You may need to restock soon.",
]

ITEM_UPDATE_LOW_DIALOGUES = [
    "⚠️ '{name}' stock is now low ({qty} {unit}). Time to restock.",
    "⚠️ Updated '{name}' is below threshold ({qty} {unit}).",
]

ITEM_DELETED_DIALOGUES = [
    "🗑️ '{name}' has been removed from your inventory.",
    "🗑️ Deleted '{name}' successfully.",
]


def _create_notification(message, notif_type="info"):
    # Convert any surrogate pairs to proper Unicode characters
    message = message.encode('utf-16', 'surrogatepass').decode('utf-16')
    conn = get_connection()
    conn.execute(
        "INSERT INTO notifications (message, type) VALUES (?, ?)",
        (message, notif_type),
    )
    conn.commit()
    conn.close()


def create_nearby_notification(message, store_name, distance):
    """Create a notification for being near a grocery store."""
    nearby_dialogues = [
        f"📍 '{store_name}' is nearby ({distance}m away). Great time to shop!",
        f"📍 You're near '{store_name}' — only {distance}m away!",
        f"📍 Grocery store '{store_name}' detected {distance}m from you.",
    ]
    msg = random.choice(nearby_dialogues)
    _create_notification(msg, "nearby")


def get_notifications(unread_only=True):
    conn = get_connection()
    if unread_only:
        notifs = conn.execute(
            "SELECT * FROM notifications WHERE is_read=0 ORDER BY created_at DESC LIMIT 20"
        ).fetchall()
    else:
        notifs = conn.execute(
            "SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50"
        ).fetchall()
    conn.close()
    return [dict(n) for n in notifs]


def mark_notification_read(notif_id):
    conn = get_connection()
    conn.execute("UPDATE notifications SET is_read=1 WHERE id=?", (notif_id,))
    conn.commit()
    conn.close()


def mark_all_notifications_read():
    conn = get_connection()
    conn.execute("UPDATE notifications SET is_read=1")
    conn.commit()
    conn.close()


def check_and_generate_alerts():
    """Check all items and generate alerts for low stock / expiring items."""
    conn = get_connection()
    today = datetime.now().strftime("%Y-%m-%d")
    three_days = (datetime.now() + timedelta(days=3)).strftime("%Y-%m-%d")

    # Low stock alerts
    low = conn.execute(
        "SELECT name, quantity, unit FROM items WHERE quantity <= threshold AND quantity > 0"
    ).fetchall()
    for item in low:
        msg = random.choice(LOW_STOCK_DIALOGUES).format(
            name=item['name'], qty=item['quantity'], unit=item['unit']
        )
        _create_notification(msg, "warning")

    # Expired alerts
    expired = conn.execute(
        "SELECT name, expiry_date FROM items WHERE expiry_date IS NOT NULL AND expiry_date < ?",
        (today,),
    ).fetchall()
    for item in expired:
        msg = random.choice(EXPIRED_DIALOGUES).format(
            name=item['name'], date=item['expiry_date']
        )
        _create_notification(msg, "danger")

    # Expiring soon
    expiring = conn.execute(
        "SELECT name, expiry_date FROM items WHERE expiry_date IS NOT NULL AND expiry_date <= ? AND expiry_date >= ?",
        (three_days, today),
    ).fetchall()
    for item in expiring:
        msg = random.choice(EXPIRING_SOON_DIALOGUES).format(
            name=item['name'], date=item['expiry_date']
        )
        _create_notification(msg, "warning")

    conn.close()


# ──────────────── PURCHASE HISTORY ────────────────


def get_purchase_history():
    conn = get_connection()
    history = conn.execute(
        "SELECT * FROM purchase_history ORDER BY purchase_date DESC LIMIT 50"
    ).fetchall()
    conn.close()
    return [dict(h) for h in history]


def clear_purchase_history():
    """Delete all purchase history records."""
    conn = get_connection()
    conn.execute("DELETE FROM purchase_history")
    conn.commit()
    conn.close()
    _create_notification(
        random.choice([
            "🧹 Purchase history cleared. Starting fresh!",
            "🧹 All history records have been deleted.",
            "🧹 History cleared successfully.",
        ]),
        "info"
    )
    return True


def reset_all_data():
    """Delete ALL data from all tables and start completely fresh."""
    conn = get_connection()
    conn.execute("DELETE FROM purchase_history")
    conn.execute("DELETE FROM notifications")
    conn.execute("DELETE FROM orders")
    conn.execute("DELETE FROM items")
    conn.commit()
    conn.close()
    _create_notification(
        random.choice([
            "🆕 Full reset complete. All data has been cleared.",
            "🆕 Factory reset done. Start fresh!",
            "🆕 All data wiped. Ready for a new beginning.",
        ]),
        "info"
    )
    return True


# ──────────────── ORDERS ────────────────

ORDER_PLACED_DIALOGUES = [
    "🛒 Order placed: '{name}' from {store}. Awaiting delivery.",
    "🛒 '{name}' ordered on {store}. Track it in the Orders page.",
    "🛒 Successfully ordered '{name}' from {store}!",
]

ORDER_BOUGHT_DIALOGUES = [
    "✅ '{name}' delivered from {store}! Order complete.",
    "✅ '{name}' received from {store}. Order complete!",
    "✅ Delivery received: '{name}' from {store}.",
    "✅ '{name}' from {store} has been delivered successfully.",
]


def create_order(item_name, store, quantity=1):
    """Create a new order when user orders from a grocery app."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO orders (item_name, store, quantity) VALUES (?, ?, ?)",
        (item_name, store, quantity),
    )
    conn.commit()
    order_id = cursor.lastrowid
    conn.close()

    msg = random.choice(ORDER_PLACED_DIALOGUES).format(name=item_name, store=store)
    _create_notification(msg, "order")
    return order_id


def mark_order_bought(order_id):
    """Mark an order as bought/received."""
    conn = get_connection()
    order = conn.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone()
    if not order:
        conn.close()
        return False

    conn.execute(
        "UPDATE orders SET status='bought', bought_at=datetime('now') WHERE id=?",
        (order_id,),
    )
    conn.commit()
    conn.close()

    msg = random.choice(ORDER_BOUGHT_DIALOGUES).format(name=order['item_name'], store=order['store'])
    _create_notification(msg, "success")
    return True


def cancel_order(order_id):
    """Cancel/delete an order."""
    conn = get_connection()
    order = conn.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone()
    if order:
        conn.execute("DELETE FROM orders WHERE id=?", (order_id,))
        conn.commit()
        _create_notification(
            f"❌ Order for '{order['item_name']}' from {order['store']} has been cancelled.",
            "warning"
        )
    conn.close()
    return True


def get_all_orders(status_filter=None):
    """Get all orders, optionally filtered by status."""
    conn = get_connection()
    if status_filter:
        orders = conn.execute(
            "SELECT * FROM orders WHERE status=? ORDER BY ordered_at DESC",
            (status_filter,),
        ).fetchall()
    else:
        orders = conn.execute(
            "SELECT * FROM orders ORDER BY ordered_at DESC LIMIT 50"
        ).fetchall()
    conn.close()
    return [dict(o) for o in orders]


def get_active_orders_count():
    """Get count of active (ordered but not bought) orders."""
    conn = get_connection()
    count = conn.execute("SELECT COUNT(*) FROM orders WHERE status='ordered'").fetchone()[0]
    conn.close()
    return count


# ──────────────── SEARCH ────────────────


def search_items(query):
    conn = get_connection()
    items = conn.execute("""
        SELECT items.*, categories.name as category_name,
               categories.icon as category_icon, categories.color as category_color
        FROM items
        LEFT JOIN categories ON items.category_id = categories.id
        WHERE items.name LIKE ?
        ORDER BY items.name
    """, (f"%{query}%",)).fetchall()
    conn.close()
    return [dict(i) for i in items]
