from flask import Flask, render_template, request, jsonify
import database as db

app = Flask(__name__)

# Initialize database on startup
db.init_db()


# ──────────────── PAGE ROUTES ────────────────


@app.route("/")
def index():
    """Serve the main single-page application."""
    return render_template("index.html")


# ──────────────── API: DASHBOARD ────────────────


@app.route("/api/dashboard")
def api_dashboard():
    stats = db.get_dashboard_stats()
    return jsonify(stats)


# ──────────────── API: ITEMS ────────────────


@app.route("/api/items")
def api_get_items():
    items = db.get_all_items()
    return jsonify(items)


@app.route("/api/items", methods=["POST"])
def api_add_item():
    data = request.json
    item_id = db.add_item(
        name=data["name"],
        category_id=data.get("category_id"),
        quantity=int(data.get("quantity", 0)),
        unit=data.get("unit", "pcs"),
        threshold=int(data.get("threshold", 2)),
        expiry_date=data.get("expiry_date"),
        price=float(data.get("price", 0)),
    )
    return jsonify({"success": True, "id": item_id})


@app.route("/api/items/<int:item_id>", methods=["PUT"])
def api_update_item(item_id):
    data = request.json
    db.update_item(
        item_id=item_id,
        name=data["name"],
        category_id=data.get("category_id"),
        quantity=int(data.get("quantity", 0)),
        unit=data.get("unit", "pcs"),
        threshold=int(data.get("threshold", 2)),
        expiry_date=data.get("expiry_date"),
        price=float(data.get("price", 0)),
    )
    return jsonify({"success": True})


@app.route("/api/items/<int:item_id>", methods=["DELETE"])
def api_delete_item(item_id):
    db.delete_item(item_id)
    return jsonify({"success": True})


@app.route("/api/items/<int:item_id>/purchase", methods=["POST"])
def api_mark_purchased(item_id):
    db.mark_purchased(item_id)
    return jsonify({"success": True})


@app.route("/api/items/<int:item_id>/offline-purchase", methods=["POST"])
def api_offline_purchase(item_id):
    data = request.json
    quantity = int(data.get("quantity", 1))
    price = float(data.get("price", 0))
    result = db.record_offline_purchase(item_id, quantity, price)
    if result:
        return jsonify({"success": True})
    return jsonify({"success": False, "error": "Item not found"}), 404


@app.route("/api/items/search")
def api_search_items():
    query = request.args.get("q", "")
    items = db.search_items(query)
    return jsonify(items)


# ──────────────── API: CATEGORIES ────────────────


@app.route("/api/categories")
def api_get_categories():
    categories = db.get_all_categories()
    return jsonify(categories)


@app.route("/api/categories", methods=["POST"])
def api_add_category():
    data = request.json
    success = db.add_category(
        name=data["name"],
        icon=data.get("icon", "📦"),
        color=data.get("color", "#2ECC71"),
    )
    if success:
        return jsonify({"success": True})
    return jsonify({"success": False, "error": "Category already exists"}), 400


# ──────────────── API: RECOMMENDATIONS ────────────────


@app.route("/api/recommendations")
def api_recommendations():
    recs = db.get_recommendations()
    return jsonify(recs)


# ──────────────── API: NOTIFICATIONS ────────────────


@app.route("/api/notifications")
def api_get_notifications():
    unread_only = request.args.get("unread", "true").lower() == "true"
    notifs = db.get_notifications(unread_only)
    return jsonify(notifs)


@app.route("/api/notifications/<int:notif_id>/read", methods=["POST"])
def api_mark_notification_read(notif_id):
    db.mark_notification_read(notif_id)
    return jsonify({"success": True})


@app.route("/api/notifications/read-all", methods=["POST"])
def api_mark_all_read():
    db.mark_all_notifications_read()
    return jsonify({"success": True})


@app.route("/api/notifications/nearby", methods=["POST"])
def api_nearby_notification():
    """Create a notification when user is near a grocery store."""
    data = request.json
    store_name = data.get("store_name", "Grocery Store")
    distance = data.get("distance", 0)
    msg = f"📍 You were near '{store_name}' ({distance}m away)! Perfect time for grocery shopping!"
    db.create_nearby_notification(msg, store_name, distance)
    return jsonify({"success": True})


# ──────────────── API: HISTORY ────────────────


@app.route("/api/history")
def api_get_history():
    history = db.get_purchase_history()
    return jsonify(history)


@app.route("/api/history/clear", methods=["POST"])
def api_clear_history():
    db.clear_purchase_history()
    return jsonify({"success": True})


# ──────────────── API: ORDERS ────────────────


@app.route("/api/orders")
def api_get_orders():
    status = request.args.get("status")
    orders = db.get_all_orders(status)
    return jsonify(orders)


@app.route("/api/orders", methods=["POST"])
def api_create_order():
    data = request.json
    order_id = db.create_order(
        item_name=data["item_name"],
        store=data["store"],
        quantity=int(data.get("quantity", 1)),
    )
    return jsonify({"success": True, "id": order_id})


@app.route("/api/orders/<int:order_id>/bought", methods=["POST"])
def api_mark_order_bought(order_id):
    result = db.mark_order_bought(order_id)
    if result:
        return jsonify({"success": True})
    return jsonify({"success": False, "error": "Order not found"}), 404


@app.route("/api/orders/<int:order_id>/cancel", methods=["POST"])
def api_cancel_order(order_id):
    db.cancel_order(order_id)
    return jsonify({"success": True})


@app.route("/api/orders/active-count")
def api_active_orders_count():
    count = db.get_active_orders_count()
    return jsonify({"count": count})


@app.route("/api/reset", methods=["POST"])
def api_reset_all():
    db.reset_all_data()
    return jsonify({"success": True})


# ──────────────── API: SEED SAMPLE DATA ────────────────


@app.route("/api/seed", methods=["POST"])
def api_seed_data():
    """Add sample data for demo purposes."""
    sample_items = [
        ("Milk", 3, 2, "liters", 3, "2026-02-20", 4.50),
        ("Apples", 1, 5, "pcs", 3, "2026-02-25", 3.00),
        ("Bread", 8, 1, "loaf", 2, "2026-02-19", 2.50),
        ("Chicken Breast", 5, 0, "kg", 1, "2026-02-22", 8.99),
        ("Rice", 4, 8, "kg", 2, "2026-06-15", 5.00),
        ("Yogurt", 3, 1, "cups", 4, "2026-02-18", 1.50),
        ("Bananas", 1, 6, "pcs", 3, None, 2.00),
        ("Tomatoes", 2, 3, "pcs", 4, "2026-02-23", 1.80),
        ("Orange Juice", 7, 0, "liters", 2, "2026-03-01", 3.50),
        ("Pasta", 4, 4, "packs", 2, "2026-12-01", 1.20),
        ("Eggs", 3, 2, "dozen", 2, "2026-02-28", 3.99),
        ("Frozen Pizza", 9, 1, "pcs", 2, "2026-04-10", 6.00),
        ("Chips", 6, 3, "bags", 2, None, 2.99),
        ("Dish Soap", 10, 1, "bottle", 2, None, 3.50),
        ("Carrots", 2, 0, "kg", 1, "2026-02-21", 1.50),
    ]
    for name, cat_id, qty, unit, thresh, exp, price in sample_items:
        db.add_item(name, cat_id, qty, unit, thresh, exp, price)

    # Add some purchase history
    conn = db.get_connection()
    history_items = [
        ("Milk", "Dairy", 2, 4.50),
        ("Bread", "Bakery", 1, 2.50),
        ("Milk", "Dairy", 1, 4.50),
        ("Apples", "Fruits", 6, 3.00),
        ("Chicken Breast", "Meat & Fish", 2, 8.99),
        ("Rice", "Grains & Cereals", 5, 5.00),
        ("Bread", "Bakery", 1, 2.50),
        ("Eggs", "Dairy", 1, 3.99),
    ]
    for name, cat, qty, price in history_items:
        conn.execute(
            "INSERT INTO purchase_history (item_name, category, quantity, price) VALUES (?, ?, ?, ?)",
            (name, cat, qty, price),
        )
    conn.commit()
    conn.close()

    return jsonify({"success": True, "message": "Sample data added!"})


# ──────────────── RUN SERVER ────────────────

if __name__ == "__main__":
    print("\n[*] Smart Grocery List Helper is running!")
    print("    Open http://127.0.0.1:5000 in your browser\n")
    app.run(debug=True, port=5000)
