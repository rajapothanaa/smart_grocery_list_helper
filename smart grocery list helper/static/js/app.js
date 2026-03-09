/* ══════════════════════════════════════════════════
   SMART GROCERY LIST HELPER - Frontend Logic
   ══════════════════════════════════════════════════ */

// ──────────────── STATE ────────────────
let allItems = [];
let allCategories = [];
let categoryChart = null;
let stockChart = null;
let locationWatchId = null;
let nearbyStoreCache = null;
let lastNearbyAlertTime = 0;

// ──────────────── INITIALIZATION ────────────────
document.addEventListener("DOMContentLoaded", () => {
    initNavigation();
    initTheme();
    initSearch();
    initInventorySidebar();
    loadDashboard();
    loadCategories();
    loadItems();
    loadNotifications();
    loadOrderBadge();
    initLocationTracking();
});

// ──────────────── NAVIGATION ────────────────
function initNavigation() {
    const navItems = document.querySelectorAll(".nav-item");
    navItems.forEach((item) => {
        item.addEventListener("click", () => {
            const page = item.dataset.page;
            switchPage(page);
            navItems.forEach((n) => n.classList.remove("active"));
            item.classList.add("active");
        });
    });
}

function switchPage(page) {
    document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
    const target = document.getElementById(`page-${page}`);
    if (target) {
        // Remove and re-add to retrigger animation
        target.style.animation = "none";
        void target.offsetWidth; // reflow
        target.style.animation = "";
        target.classList.add("active");
    }

    // Refresh data on page switch
    if (page === "dashboard") loadDashboard();
    else if (page === "items") loadItems();
    else if (page === "shopping") loadRecommendations();
    else if (page === "categories") loadCategoriesPage();
    else if (page === "history") loadHistory();
    else if (page === "orders") loadOrders();
}

// ──────────────── THEME TOGGLE ────────────────
const darkDialogues = [
    "🌙 Dark mode enabled. Easy on the eyes!",
    "🌙 Switched to dark mode.",
    "🌙 Dark mode activated. Enjoy the night view!",
];

const lightDialogues = [
    "☀️ Light mode enabled. Bright and clear!",
    "☀️ Switched to light mode.",
    "☀️ Light mode activated. Let's get things done!",
];

function initTheme() {
    const saved = localStorage.getItem("theme") || "light";
    document.documentElement.setAttribute("data-theme", saved);
    updateThemeIcon(saved);

    document.getElementById("themeToggle").addEventListener("click", (e) => {
        const current = document.documentElement.getAttribute("data-theme");
        const next = current === "dark" ? "light" : "dark";
        performThemeSwitch(next, e);
    });
}

function performThemeSwitch(next, clickEvent) {
    const toggleBtn = document.getElementById("themeToggle");
    const isDark = next === "dark";

    // 1. Get click coordinates for radial effect
    const rect = toggleBtn.getBoundingClientRect();
    const tx = ((clickEvent?.clientX || rect.left + rect.width / 2) / window.innerWidth * 100).toFixed(1);
    const ty = ((clickEvent?.clientY || rect.top + rect.height / 2) / window.innerHeight * 100).toFixed(1);

    // 2. Add transitioning class for smooth color changes
    document.documentElement.classList.add("theme-transitioning");

    // 3. Spin the icon
    toggleBtn.classList.add("spinning");

    // 4. Create radial overlay
    const overlay = document.createElement("div");
    overlay.className = `theme-transition-overlay ${isDark ? "to-dark" : "to-light"}`;
    overlay.style.setProperty("--tx", tx + "%");
    overlay.style.setProperty("--ty", ty + "%");
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("active"));

    // 5. Create particle effects
    if (isDark) {
        createStars();
    } else {
        createSunburst(clickEvent?.clientX || rect.left + 20, clickEvent?.clientY || rect.top + 20);
    }

    // 6. Switch the actual theme after a short delay
    setTimeout(() => {
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("theme", next);
        updateThemeIcon(next);
    }, 200);

    // 7. Show theme switch notification
    const dialogues = isDark ? darkDialogues : lightDialogues;
    const msg = dialogues[Math.floor(Math.random() * dialogues.length)];
    showThemeDialogue(msg, isDark);

    // 8. Cleanup
    setTimeout(() => {
        overlay.classList.remove("active");
        setTimeout(() => overlay.remove(), 400);
        toggleBtn.classList.remove("spinning");
        document.documentElement.classList.remove("theme-transitioning");
    }, 700);
}

function createStars() {
    const container = document.createElement("div");
    container.className = "theme-stars";
    document.body.appendChild(container);

    for (let i = 0; i < 40; i++) {
        const star = document.createElement("div");
        star.className = "theme-star";
        star.style.left = Math.random() * 100 + "%";
        star.style.top = Math.random() * 100 + "%";
        star.style.animationDelay = (Math.random() * 0.5) + "s";
        star.style.width = star.style.height = (Math.random() * 3 + 1) + "px";
        container.appendChild(star);
    }

    setTimeout(() => container.remove(), 1500);
}

function createSunburst(x, y) {
    const sun = document.createElement("div");
    sun.className = "theme-sunburst";
    sun.style.left = x + "px";
    sun.style.top = y + "px";
    document.body.appendChild(sun);
    setTimeout(() => sun.remove(), 800);
}

function showThemeDialogue(message, isDark) {
    // Remove any existing dialogue
    document.querySelectorAll(".theme-dialogue").forEach((d) => d.remove());

    const el = document.createElement("div");
    el.className = `theme-dialogue ${isDark ? "to-dark" : "to-light"}`;
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
}

function updateThemeIcon(theme) {
    const icon = document.querySelector("#themeToggle i");
    icon.className = theme === "dark" ? "fas fa-sun" : "fas fa-moon";
}

// ──────────────── SEARCH ────────────────
function initSearch() {
    let debounceTimer;
    document.getElementById("globalSearch").addEventListener("input", (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            const q = e.target.value.trim();
            if (q.length > 0) {
                searchItems(q);
            } else {
                loadItems();
            }
        }, 300);
    });
}

async function searchItems(query) {
    const res = await fetch(`/api/items/search?q=${encodeURIComponent(query)}`);
    const items = await res.json();
    renderItemsTable(items);
    // Switch to items page
    switchPage("items");
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
    document.querySelector('[data-page="items"]').classList.add("active");
}

// ──────────────── DASHBOARD ────────────────
async function loadDashboard() {
    try {
        const res = await fetch("/api/dashboard");
        const data = await res.json();

        // Animate stat cards with stagger
        document.querySelectorAll(".stat-card").forEach((card, i) => {
            card.classList.remove("scale-in");
            void card.offsetWidth; // reflow
            card.classList.add("scale-in");
            card.style.animationDelay = `${i * 0.1}s`;
        });

        // Animate stat numbers
        animateNumber("statTotal", data.total_items);
        animateNumber("statLow", data.low_stock);
        animateNumber("statOut", data.out_of_stock);
        animateNumber("statExpiring", data.expiring + data.expired);

        // Animate chart cards with stagger
        document.querySelectorAll(".chart-card").forEach((card, i) => {
            card.classList.remove("stagger-in");
            void card.offsetWidth;
            card.classList.add("stagger-in");
            card.style.animationDelay = `${0.3 + i * 0.12}s`;
        });

        // Render charts
        renderCategoryChart(data.category_stats);
        renderStockChart(data);

        // Load recommendations
        loadRecommendationsWidget();
    } catch (err) {
        console.error("Error loading dashboard:", err);
    }
}

function animateNumber(elementId, target) {
    const el = document.getElementById(elementId);
    const start = parseInt(el.textContent) || 0;
    const duration = 800;
    const startTime = Date.now();

    el.classList.add("counting");

    function update() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        const current = Math.round(start + (target - start) * eased);
        el.textContent = current;
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            el.classList.remove("counting");
        }
    }
    requestAnimationFrame(update);
}

function renderCategoryChart(categoryStats) {
    const ctx = document.getElementById("categoryChart").getContext("2d");

    if (categoryChart) categoryChart.destroy();

    if (!categoryStats || categoryStats.length === 0) {
        categoryChart = new Chart(ctx, {
            type: "doughnut",
            data: { labels: ["No Data"], datasets: [{ data: [1], backgroundColor: ["#E8ECF0"] }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
        });
        return;
    }

    categoryChart = new Chart(ctx, {
        type: "doughnut",
        data: {
            labels: categoryStats.map((c) => c.name),
            datasets: [{
                data: categoryStats.map((c) => c.count),
                backgroundColor: categoryStats.map((c) => c.color),
                borderWidth: 3,
                borderColor: getComputedStyle(document.documentElement).getPropertyValue('--bg-card').trim(),
                hoverOffset: 8,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "65%",
            plugins: {
                legend: {
                    position: "right",
                    labels: {
                        padding: 16,
                        usePointStyle: true,
                        pointStyleWidth: 12,
                        font: { size: 12, weight: "600" },
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim(),
                    },
                },
            },
        },
    });
}

function renderStockChart(data) {
    const ctx = document.getElementById("stockChart").getContext("2d");

    if (stockChart) stockChart.destroy();

    const inStock = data.total_items - data.low_stock - data.out_of_stock;

    stockChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels: ["In Stock", "Low Stock", "Out of Stock", "Expiring"],
            datasets: [{
                label: "Items",
                data: [Math.max(inStock, 0), data.low_stock, data.out_of_stock, data.expiring + data.expired],
                backgroundColor: ["#2ECC71", "#F39C12", "#E74C3C", "#3498DB"],
                borderRadius: 8,
                borderSkipped: false,
                barPercentage: 0.6,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1, font: { size: 12 }, color: "#7F8C8D" },
                    grid: { color: "rgba(0,0,0,0.05)" },
                },
                x: {
                    ticks: { font: { size: 12, weight: "600" }, color: "#7F8C8D" },
                    grid: { display: false },
                },
            },
        },
    });
}

async function loadRecommendationsWidget() {
    const res = await fetch("/api/recommendations");
    const recs = await res.json();
    const container = document.getElementById("recList");

    if (!recs || recs.length === 0) {
        container.innerHTML = '<p class="empty-text">No recommendations yet. Add some items first!</p>';
        return;
    }

    container.innerHTML = recs.map((r, idx) => `
        <div class="rec-item stagger-in" style="animation-delay: ${idx * 0.06}s">
            <span class="rec-icon">${r.icon}</span>
            <div class="rec-info">
                <strong>${escapeHtml(r.item)}</strong>
                <span>${escapeHtml(r.reason)}</span>
            </div>
            <span class="rec-priority ${r.priority}">${r.priority}</span>
        </div>
    `).join("");
}

// ──────────────── ITEMS ────────────────
async function loadItems() {
    try {
        const res = await fetch("/api/items");
        allItems = await res.json();

        // Apply filters
        let filtered = [...allItems];

        const catFilter = document.getElementById("filterCategory")?.value;
        const statusFilter = document.getElementById("filterStatus")?.value;

        if (catFilter) {
            filtered = filtered.filter((i) => String(i.category_id) === catFilter);
        }
        if (statusFilter) {
            filtered = filtered.filter((i) => i.status === statusFilter);
        }

        renderItemsTable(filtered);
        renderInventorySidebar();
    } catch (err) {
        console.error("Error loading items:", err);
    }
}

function renderItemsTable(items) {
    const tbody = document.getElementById("itemsTableBody");
    const empty = document.getElementById("emptyItems");

    if (!items || items.length === 0) {
        tbody.innerHTML = "";
        if (empty) empty.style.display = "block";
        return;
    }

    if (empty) empty.style.display = "none";

    tbody.innerHTML = items.map((item, idx) => `
        <tr class="stagger-in" style="animation-delay: ${idx * 0.04}s">
            <td>
                <div class="item-name-cell">
                    <span class="item-emoji">${item.category_icon || "📦"}</span>
                    ${escapeHtml(item.name)}
                </div>
            </td>
            <td>
                <span class="category-badge" style="border-left: 3px solid ${item.category_color || '#ccc'}">
                    ${escapeHtml(item.category_name || "Uncategorized")}
                </span>
            </td>
            <td><strong>${item.quantity}</strong></td>
            <td>${escapeHtml(item.unit)}</td>
            <td>
                <span class="expiry-badge ${item.expiry_status}">
                    ${item.expiry_date ? item.expiry_date : "—"}
                    ${item.expiry_label ? `<br><small>${item.expiry_label}</small>` : ""}
                </span>
            </td>
            <td>₹${parseFloat(item.price).toFixed(2)}</td>
            <td>
                <span class="status-badge ${item.status}">
                    ${item.status === "ok" ? "✓ In Stock" : item.status === "low" ? "⚠ Low" : "✕ Out"}
                </span>
            </td>
            <td>
                <div class="action-btns">
                    <button class="btn-icon edit" onclick="openEditModal(${item.id})" title="Edit">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button class="btn-icon restock" onclick="openPurchaseModal(${item.id})" title="Purchased Offline - Restock">
                        <i class="fas fa-bag-shopping"></i>
                    </button>
                    <button class="btn-icon purchase" onclick="markPurchased(${item.id})" title="Mark Purchased">
                        <i class="fas fa-shopping-cart"></i>
                    </button>
                    ${item.status === "out" || item.status === "low" ? `
                    <button class="btn-icon buy-online" onclick="buyOnline('${escapeHtml(item.name).replace(/'/g, "\\'")}')"
                        title="Buy Online">
                        <i class="fas fa-cart-arrow-down"></i>
                    </button>` : ""}
                    <button class="btn-icon delete" onclick="deleteItem(${item.id})" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join("");
}

// ──────────────── CATEGORIES ────────────────
async function loadCategories() {
    const res = await fetch("/api/categories");
    allCategories = await res.json();

    // Fill category dropdowns
    const dropdowns = ["itemCategory", "filterCategory"];
    dropdowns.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;

        const firstOption = id === "filterCategory"
            ? '<option value="">All Categories</option>'
            : '<option value="">Select Category</option>';

        el.innerHTML = firstOption + allCategories.map((c) =>
            `<option value="${c.id}">${c.icon} ${c.name}</option>`
        ).join("");
    });
}

async function loadCategoriesPage() {
    await loadCategories();
    const grid = document.getElementById("categoriesGrid");

    // Get item counts per category
    const items = allItems.length > 0 ? allItems : await (await fetch("/api/items")).json();

    grid.innerHTML = allCategories.map((cat, idx) => {
        const catItems = items.filter((i) => i.category_id === cat.id);
        const count = catItems.length;
        return `
            <div class="category-card scale-in" style="border-color: ${cat.color}; animation-delay: ${idx * 0.08}s" onclick="toggleCategoryCard(this)">
                <div class="cat-header-row">
                    <span class="cat-icon">${cat.icon}</span>
                    <div>
                        <div class="cat-name">${escapeHtml(cat.name)}</div>
                        <div class="cat-count">${count} item${count !== 1 ? "s" : ""}</div>
                    </div>
                    <i class="fas fa-chevron-down cat-toggle-icon"></i>
                </div>
                <div class="cat-items-panel">
                    ${count === 0 ? `<div class="cat-items-empty">No items in this category</div>` : `
                    <div class="cat-items-list">
                        ${catItems.map((item) => `
                            <div class="cat-item-row">
                                <span class="cat-item-name">${escapeHtml(item.name)}</span>
                                <span class="cat-item-qty ${item.status}">${item.quantity} ${escapeHtml(item.unit)}</span>
                                <span class="cat-item-status ${item.status}">
                                    ${item.status === "ok" ? "In Stock" : item.status === "low" ? "Low" : "Out"}
                                </span>
                                ${item.status === "out" || item.status === "low" ? `
                                <button class="cat-item-buy" onclick="event.stopPropagation(); buyOnline('${escapeHtml(item.name).replace(/'/g, "\\\'")}')" title="Buy Online">
                                    <i class="fas fa-cart-arrow-down"></i>
                                </button>` : ""}
                            </div>
                        `).join("")}
                    </div>`}
                </div>
            </div>
        `;
    }).join("");
}

function toggleCategoryCard(card) {
    card.classList.toggle("expanded");
}

// ──────────────── SHOPPING LIST (Recommendations Page) ────────────────
async function loadRecommendations() {
    const res = await fetch("/api/recommendations");
    const recs = await res.json();
    const container = document.getElementById("shoppingList");

    if (!recs || recs.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-cart-shopping"></i>
                <p>Your smart shopping list is empty! All items are well-stocked.</p>
            </div>`;
        return;
    }

    container.innerHTML = recs.map((r, idx) => `
        <div class="shopping-item slide-in-left" style="animation-delay: ${idx * 0.07}s">
            <div class="shop-icon">${r.icon}</div>
            <div class="shop-info">
                <h4>${escapeHtml(r.item)}</h4>
                <p>${escapeHtml(r.reason)}</p>
            </div>
            <span class="shop-priority ${r.priority}">${r.priority}</span>
            <button class="btn btn-buy" onclick="buyOnline('${escapeHtml(r.item).replace(/'/g, "\\'")}')">
                <i class="fas fa-cart-arrow-down"></i> Buy Now
            </button>
        </div>
    `).join("");
}

// ──────────────── HISTORY ────────────────
async function loadHistory() {
    const res = await fetch("/api/history");
    const history = await res.json();
    const container = document.getElementById("historyList");

    if (!history || history.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-clock-rotate-left"></i>
                <p>No purchase history yet.</p>
            </div>`;
        return;
    }

    container.innerHTML = history.map((h, idx) => `
        <div class="history-item slide-in-right" style="animation-delay: ${idx * 0.05}s">
            <div class="hist-icon"><i class="fas fa-bag-shopping"></i></div>
            <div class="hist-info">
                <h4>${escapeHtml(h.item_name)}</h4>
                <p>${escapeHtml(h.category || "—")} • Qty: ${h.quantity} • ${h.purchase_date}</p>
            </div>
            <div class="hist-price">₹${parseFloat(h.price).toFixed(2)}</div>
        </div>
    `).join("");
}

// ──────────────── NOTIFICATIONS ────────────────
async function loadNotifications() {
    const res = await fetch("/api/notifications");
    const notifs = await res.json();
    const badge = document.getElementById("notifBadge");
    const list = document.getElementById("notifList");

    if (notifs.length > 0) {
        badge.textContent = notifs.length;
        badge.classList.add("show");
    } else {
        badge.classList.remove("show");
    }

    list.innerHTML = notifs.length > 0
        ? notifs.map((n, idx) => `
            <div class="notif-item ${n.type} stagger-in" style="animation-delay: ${idx * 0.05}s" onclick="markNotifRead(${n.id})">
                <div>${n.message}</div>
                <div class="notif-time">${n.created_at}</div>
            </div>
        `).join("")
        : '<p class="empty-text">No new notifications</p>';

    // Toggle panel
    document.getElementById("notifBell").onclick = () => {
        document.getElementById("notifPanel").classList.toggle("open");
    };

    // Close panel on outside click
    document.addEventListener("click", (e) => {
        const panel = document.getElementById("notifPanel");
        const bell = document.getElementById("notifBell");
        if (!panel.contains(e.target) && !bell.contains(e.target)) {
            panel.classList.remove("open");
        }
    });
}

async function markNotifRead(id) {
    await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    loadNotifications();
}

async function markAllRead() {
    await fetch("/api/notifications/read-all", { method: "POST" });
    loadNotifications();
    showToast("📬 All notifications marked as read.", "success");
}

// ──────────────── MODALS ────────────────
function openAddModal() {
    document.getElementById("modalTitle").innerHTML = '<i class="fas fa-plus-circle"></i> Add New Item';
    document.getElementById("itemForm").reset();
    document.getElementById("editItemId").value = "";
    document.getElementById("itemQuantity").value = 1;
    document.getElementById("itemThreshold").value = 2;
    document.getElementById("itemPrice").value = 0;
    openModal("itemModal");
}

function openEditModal(itemId) {
    const item = allItems.find((i) => i.id === itemId);
    if (!item) return;

    document.getElementById("modalTitle").innerHTML = '<i class="fas fa-pen"></i> Edit Item';
    document.getElementById("editItemId").value = item.id;
    document.getElementById("itemName").value = item.name;
    document.getElementById("itemCategory").value = item.category_id || "";
    document.getElementById("itemQuantity").value = item.quantity;
    document.getElementById("itemUnit").value = item.unit;
    document.getElementById("itemThreshold").value = item.threshold;
    document.getElementById("itemExpiry").value = item.expiry_date || "";
    document.getElementById("itemPrice").value = item.price;
    openModal("itemModal");
}

function openCategoryModal() {
    document.getElementById("catName").value = "";
    document.getElementById("catIcon").value = "📦";
    document.getElementById("catColor").value = "#2ECC71";
    openModal("categoryModal");
}

function openModal(id) {
    document.getElementById(id).classList.add("open");
    document.body.style.overflow = "hidden";
}

function closeModal(id) {
    document.getElementById(id).classList.remove("open");
    document.body.style.overflow = "";
}

// Close modal on ESC
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay.open").forEach((m) => {
            m.classList.remove("open");
        });
        document.body.style.overflow = "";
    }
});

// ──────────────── SAVE ITEM ────────────────
async function saveItem(e) {
    e.preventDefault();

    const editId = document.getElementById("editItemId").value;
    const data = {
        name: document.getElementById("itemName").value.trim(),
        category_id: document.getElementById("itemCategory").value || null,
        quantity: document.getElementById("itemQuantity").value,
        unit: document.getElementById("itemUnit").value,
        threshold: document.getElementById("itemThreshold").value,
        expiry_date: document.getElementById("itemExpiry").value || null,
        price: document.getElementById("itemPrice").value,
    };

    if (!data.name) {
        showToast("Please enter an item name before saving.", "error");
        return;
    }

    try {
        if (editId) {
            await fetch(`/api/items/${editId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });
            showToast(getToastMessage("update", data.name), "success");
        } else {
            await fetch("/api/items", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });
            showToast(getToastMessage("add", data.name), "success");
        }

        closeModal("itemModal");
        loadItems();
        loadDashboard();
        loadNotifications();
    } catch (err) {
        showToast("Failed to save item. Please try again.", "error");
    }
}

// ──────────────── SAVE CATEGORY ────────────────
async function saveCategory(e) {
    e.preventDefault();

    const data = {
        name: document.getElementById("catName").value.trim(),
        icon: document.getElementById("catIcon").value || "📦",
        color: document.getElementById("catColor").value,
    };

    if (!data.name) {
        showToast("Please enter a category name.", "error");
        return;
    }

    const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });

    if (res.ok) {
        showToast(`🎉 Category "${data.name}" created successfully!`, "success");
        closeModal("categoryModal");
        loadCategories();
        loadCategoriesPage();
    } else {
        showToast("This category already exists. Try a different name.", "error");
    }
}

// ──────────────── DELETE ITEM ────────────────
async function deleteItem(id) {
    const item = allItems.find((i) => i.id === id);
    if (!confirm(`Delete "${item?.name}"? This cannot be undone.`)) return;

    await fetch(`/api/items/${id}`, { method: "DELETE" });
    showToast(getToastMessage("delete", item?.name), "warning");
    loadItems();
    loadDashboard();
    loadNotifications();
}

// ──────────────── MARK PURCHASED ────────────────
async function markPurchased(id) {
    const item = allItems.find((i) => i.id === id);
    await fetch(`/api/items/${id}/purchase`, { method: "POST" });
    showToast(getToastMessage("purchase", item?.name), "success");
    loadItems();
    loadDashboard();
}

// ──────────────── OFFLINE PURCHASE ────────────────
function openPurchaseModal(itemId) {
    const item = allItems.find((i) => i.id === itemId);
    if (!item) return;

    document.getElementById("purchaseItemId").value = item.id;
    document.getElementById("purchaseQty").value = 1;
    document.getElementById("purchasePrice").value = parseFloat(item.price).toFixed(2);

    document.getElementById("purchaseItemInfo").innerHTML = `
        <div class="purchase-preview">
            <span class="purchase-emoji">${item.category_icon || "📦"}</span>
            <div>
                <strong>${escapeHtml(item.name)}</strong>
                <small>Current stock: ${item.quantity} ${escapeHtml(item.unit)}</small>
            </div>
        </div>
    `;

    openModal("purchaseModal");
}

async function submitOfflinePurchase(e) {
    e.preventDefault();

    const itemId = document.getElementById("purchaseItemId").value;
    const quantity = parseInt(document.getElementById("purchaseQty").value);
    const price = parseFloat(document.getElementById("purchasePrice").value);
    const item = allItems.find((i) => i.id === parseInt(itemId));

    if (quantity <= 0) {
        showToast("Quantity must be greater than zero.", "error");
        return;
    }

    try {
        const res = await fetch(`/api/items/${itemId}/offline-purchase`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ quantity, price }),
        });

        if (res.ok) {
            closeModal("purchaseModal");
            showToast(getToastMessage("restock", item?.name), "success");
            loadItems();
            loadDashboard();
            loadNotifications();
        } else {
            showToast("Item not found.", "error");
        }
    } catch (err) {
        showToast("Something went wrong. Please try again.", "error");
    }
}

// ──────────────── SEED SAMPLE DATA ────────────────
async function seedData() {
    if (!confirm("Load sample grocery data? This will add demo items to your inventory.")) return;

    const res = await fetch("/api/seed", { method: "POST" });
    const data = await res.json();

    if (data.success) {
        showToast("🌟 Sample data loaded successfully!", "success");
        loadDashboard();
        loadItems();
        loadNotifications();
    }
}

// ──────────────── CLEAR HISTORY ────────────────
async function clearHistory() {
    if (!confirm("Are you sure? This will delete all purchase history records!")) return;

    const res = await fetch("/api/history/clear", { method: "POST" });
    const data = await res.json();

    if (data.success) {
        showToast("🧹 Purchase history cleared.", "success");
        loadHistory();
        loadNotifications();
    }
}

// ──────────────── RESET ALL DATA ────────────────
async function resetAllData() {
    if (!confirm("\u26a0\ufe0f WARNING: This will delete ALL items, history, and notifications!\n\nAre you absolutely sure?")) return;
    if (!confirm("Last chance! Cheppanu... motham delete avuthundi! Confirm?")) return;

    const res = await fetch("/api/reset", { method: "POST" });
    const data = await res.json();

    if (data.success) {
        showToast("🆕 All data has been reset.", "success");
        loadDashboard();
        loadItems();
        loadCategories();
        loadHistory();
        loadNotifications();
    }
}

// ──────────────── TOAST NOTIFICATIONS ────────────────
function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    const icons = {
        success: "fa-check-circle",
        error: "fa-exclamation-circle",
        warning: "fa-exclamation-triangle",
    };

    toast.innerHTML = `
        <span class="toast-icon"><i class="fas ${icons[type] || icons.success}"></i></span>
        <span class="toast-message">${escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(100px)";
        toast.style.transition = "all 0.3s ease";
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ──────────────── INVENTORY SIDEBAR ────────────────
function initInventorySidebar() {
    const searchInput = document.getElementById("invSearch");
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            renderInventorySidebar(searchInput.value.trim().toLowerCase());
        });
    }
}

function renderInventorySidebar(filter = "") {
    const container = document.getElementById("invCategories");
    const countEl = document.getElementById("invCount");
    if (!container) return;

    // Filter items
    let items = [...allItems];
    if (filter) {
        items = items.filter((i) =>
            i.name.toLowerCase().includes(filter) ||
            (i.category_name || "").toLowerCase().includes(filter)
        );
    }

    if (countEl) countEl.textContent = `${items.length} item${items.length !== 1 ? "s" : ""}`;

    if (items.length === 0) {
        container.innerHTML = `<div class="inv-empty"><i class="fas fa-box-open"></i><p>No items found</p></div>`;
        return;
    }

    // Group by category
    const groups = {};
    items.forEach((item) => {
        const catName = item.category_name || "Uncategorized";
        if (!groups[catName]) {
            groups[catName] = {
                icon: item.category_icon || "📦",
                color: item.category_color || "#95a5a6",
                items: [],
            };
        }
        groups[catName].items.push(item);
    });

    container.innerHTML = Object.entries(groups).map(([catName, group]) => `
        <div class="inv-cat-group">
            <div class="inv-cat-header" onclick="toggleInvCategory(this)">
                <span class="inv-cat-color" style="background:${group.color}"></span>
                <span>${group.icon} ${escapeHtml(catName)}</span>
                <span class="inv-cat-badge">${group.items.length}</span>
                <i class="fas fa-chevron-down inv-chevron"></i>
            </div>
            <div class="inv-cat-items">
                ${group.items.map((item) => `
                    <div class="inv-item" onclick="navigateToItem(${item.id})" title="${escapeHtml(item.name)} — ${item.quantity} ${escapeHtml(item.unit)}">
                        <span class="inv-item-name">${escapeHtml(item.name)}</span>
                        ${item.status === "out" ? `<span class="inv-buy-btn" onclick="event.stopPropagation(); buyOnline('${escapeHtml(item.name).replace(/'/g, "\\'")}')"
                            title="Buy Online"><i class="fas fa-cart-arrow-down"></i></span>` : ""}
                        <span class="inv-item-qty ${item.status}">${item.quantity} ${escapeHtml(item.unit)}</span>
                    </div>
                `).join("")}
            </div>
        </div>
    `).join("");
}

function toggleInvCategory(header) {
    header.classList.toggle("collapsed");
    const itemsDiv = header.nextElementSibling;
    if (itemsDiv) itemsDiv.classList.toggle("collapsed");
}

function navigateToItem(itemId) {
    // Switch to items page and highlight
    switchPage("items");
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
    const itemsNav = document.querySelector('.nav-item[data-page="items"]');
    if (itemsNav) itemsNav.classList.add("active");

    // Brief highlight effect
    setTimeout(() => {
        const row = document.querySelector(`button[onclick="openEditModal(${itemId})"]`);
        if (row) {
            const tr = row.closest("tr");
            if (tr) {
                tr.scrollIntoView({ behavior: "smooth", block: "center" });
                tr.style.background = "var(--primary-light)";
                setTimeout(() => { tr.style.background = ""; }, 1500);
            }
        }
    }, 200);
}

// ──────────────── UTILITY ────────────────
function escapeHtml(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

// ──────────────── TOAST MESSAGES ────────────────
const toastMessages = {
    add: [
        `✅ "{item}" added to your grocery list.`,
        `✅ New item "{item}" added successfully.`,
        `✅ "{item}" is now in your inventory.`,
    ],
    update: [
        `✏️ "{item}" updated successfully.`,
        `✏️ Changes saved for "{item}".`,
        `✏️ "{item}" has been updated.`,
    ],
    delete: [
        `🗑️ "{item}" removed from inventory.`,
        `🗑️ "{item}" has been deleted.`,
        `🗑️ Deleted "{item}" successfully.`,
    ],
    purchase: [
        `🛒 "{item}" marked as purchased.`,
        `🛒 "{item}" purchased successfully.`,
        `🛒 "{item}" added to purchase history.`,
    ],
    restock: [
        `📦 "{item}" restocked successfully.`,
        `📦 Stock updated for "{item}".`,
        `📦 "{item}" has been restocked.`,
    ],
};

function getToastMessage(action, itemName) {
    const lines = toastMessages[action] || toastMessages.add;
    const line = lines[Math.floor(Math.random() * lines.length)];
    return line.replace("{item}", itemName || "Item");
}

// ──────────────── BUY ONLINE ────────────────
const groceryApps = [
    { name: "Blinkit",           icon: "🟡", color: "#F8C300", url: (q) => `https://blinkit.com/s/?q=${encodeURIComponent(q)}` },
    { name: "BigBasket",         icon: "🟢", color: "#84C225", url: (q) => `https://www.bigbasket.com/ps/?q=${encodeURIComponent(q)}` },
    { name: "Zepto",             icon: "🟣", color: "#8B5CF6", url: (q) => `https://www.zeptonow.com/search?query=${encodeURIComponent(q)}` },
    { name: "JioMart",           icon: "🔵", color: "#0078D4", url: (q) => `https://www.jiomart.com/search/${encodeURIComponent(q)}` },
    { name: "Amazon Fresh",      icon: "🟠", color: "#FF9900", url: (q) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}&i=nowstore` },
    { name: "Swiggy Instamart",  icon: "🟤", color: "#FC8019", url: (q) => `https://www.swiggy.com/instamart/search?custom_back=true&query=${encodeURIComponent(q)}` },
];

function buyOnline(itemName) {
    // Remove existing popup if any
    const existing = document.getElementById("buyOnlinePopup");
    if (existing) existing.remove();

    const popup = document.createElement("div");
    popup.className = "modal-overlay active";
    popup.id = "buyOnlinePopup";
    popup.innerHTML = `
        <div class="modal modal-sm buy-modal">
            <div class="modal-header">
                <h2><i class="fas fa-cart-arrow-down"></i> Buy "${escapeHtml(itemName)}" Online</h2>
                <button class="modal-close" onclick="closeBuyPopup()">&times;</button>
            </div>
            <p class="buy-subtitle">Choose a grocery app to order instantly:</p>
            <div class="buy-apps-grid">
                ${groceryApps.map((app) => `
                    <a href="${app.url(itemName)}" target="_blank" rel="noopener noreferrer" class="buy-app-card" style="--app-color: ${app.color}"
                       onclick="trackOrder('${escapeHtml(itemName).replace(/'/g, "\\'")}', '${app.name}')">
                        <span class="buy-app-icon">${app.icon}</span>
                        <span class="buy-app-name">${app.name}</span>
                        <i class="fas fa-external-link-alt buy-app-arrow"></i>
                    </a>
                `).join("")}
            </div>
            <div class="buy-footer">
                <button class="btn btn-outline" onclick="closeBuyPopup()">Close</button>
            </div>
        </div>
    `;

    document.body.appendChild(popup);
    requestAnimationFrame(() => popup.classList.add("show"));

    // Close on backdrop click
    popup.addEventListener("click", (e) => {
        if (e.target === popup) closeBuyPopup();
    });
}

async function trackOrder(itemName, storeName) {
    try {
        await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ item_name: itemName, store: storeName }),
        });
        showToast(`📦 '${itemName}' ordered on ${storeName}! Track it in the Orders page.`, "success");
        loadNotifications();
        loadOrderBadge();
        setTimeout(() => closeBuyPopup(), 300);
    } catch (err) {
        console.error("Failed to track order", err);
    }
}

function closeBuyPopup() {
    const popup = document.getElementById("buyOnlinePopup");
    if (popup) {
        popup.classList.remove("show");
        setTimeout(() => popup.remove(), 200);
    }
}

// ──────────────── ORDERS PAGE ────────────────
async function loadOrders() {
    const statusFilter = document.getElementById("filterOrderStatus")?.value || "";
    const url = statusFilter ? `/api/orders?status=${statusFilter}` : "/api/orders";
    const res = await fetch(url);
    const orders = await res.json();
    const container = document.getElementById("ordersList");

    if (!orders || orders.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-truck-fast"></i>
                <p>No orders found. Order items from the Shopping List or Items page!</p>
            </div>`;
        return;
    }

    container.innerHTML = orders.map((order, idx) => `
        <div class="order-item slide-in-left ${order.status}" style="animation-delay: ${idx * 0.06}s">
            <div class="order-status-icon">
                ${order.status === "ordered"
                    ? '<i class="fas fa-clock"></i>'
                    : '<i class="fas fa-circle-check"></i>'}
            </div>
            <div class="order-info">
                <h4>${escapeHtml(order.item_name)}</h4>
                <p>
                    <span class="order-store-badge">
                        <i class="fas fa-store"></i> ${escapeHtml(order.store)}
                    </span>
                    <span class="order-date">
                        <i class="fas fa-calendar"></i> ${order.ordered_at}
                    </span>
                    ${order.bought_at ? `<span class="order-bought-date"><i class="fas fa-check"></i> Received: ${order.bought_at}</span>` : ""}
                </p>
            </div>
            <span class="order-status-badge ${order.status}">
                ${order.status === "ordered" ? "\u23f3 Pending" : "\u2705 Received"}
            </span>
            <div class="order-actions">
                ${order.status === "ordered" ? `
                    <button class="btn btn-sm btn-success" onclick="markOrderBought(${order.id})" title="Mark as Received">
                        <i class="fas fa-check"></i> Received
                    </button>
                    <button class="btn btn-sm btn-danger-outline" onclick="cancelOrder(${order.id})" title="Cancel Order">
                        <i class="fas fa-times"></i>
                    </button>
                ` : `
                    <button class="btn btn-sm btn-outline" onclick="cancelOrder(${order.id})" title="Remove">
                        <i class="fas fa-trash"></i>
                    </button>
                `}
            </div>
        </div>
    `).join("");
}

async function markOrderBought(orderId) {
    const res = await fetch(`/api/orders/${orderId}/bought`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
        showToast("✅ Order received! Item has been delivered.", "success");
        loadOrders();
        loadNotifications();
        loadOrderBadge();
    }
}

async function cancelOrder(orderId) {
    if (!confirm("Are you sure you want to cancel/remove this order?")) return;
    await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
    showToast("❌ Order cancelled.", "warning");
    loadOrders();
    loadNotifications();
    loadOrderBadge();
}

async function loadOrderBadge() {
    try {
        const res = await fetch("/api/orders/active-count");
        const data = await res.json();
        const badge = document.getElementById("orderNavBadge");
        if (badge) {
            if (data.count > 0) {
                badge.textContent = data.count;
                badge.classList.add("show");
            } else {
                badge.classList.remove("show");
                badge.textContent = "";
            }
        }
    } catch (err) {
        // Ignore
    }
}

// ──────────────── NEARBY GROCERY STORE DETECTION ────────────────
const NEARBY_RADIUS_METERS = 500; // alert when within 500m
const NEARBY_SEARCH_RADIUS = 1000; // search within 1km
const NEARBY_COOLDOWN_MS = 5 * 60 * 1000; // 5 min cooldown between alerts

const NEARBY_DIALOGUES = [
    "📍 '{store}' is just {dist}m away! Great time for grocery shopping.",
    "📍 Nearby store detected: '{store}' ({dist}m away).",
    "📍 You're near '{store}' — only {dist}m away. Want to shop?",
];

function initLocationTracking() {
    const toggle = document.getElementById("locationToggle");
    const dot = document.getElementById("locStatusDot");

    // Restore saved state
    const saved = localStorage.getItem("locationTracking");
    if (saved === "on") {
        startLocationTracking();
    }

    toggle.addEventListener("click", () => {
        if (locationWatchId !== null) {
            stopLocationTracking();
            showToast("📍 Location tracking turned off.", "warning");
        } else {
            startLocationTracking();
        }
    });
}

function startLocationTracking() {
    if (!navigator.geolocation) {
        showToast("❌ Your browser does not support location tracking.", "error");
        return;
    }

    const toggle = document.getElementById("locationToggle");
    const dot = document.getElementById("locStatusDot");

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            // Permission granted, now start watching
            toggle.classList.add("active");
            dot.classList.add("active");
            localStorage.setItem("locationTracking", "on");
            showToast("📍 Location tracking enabled! Nearby stores will be detected.", "success");

            // Check immediately
            checkNearbyStores(pos.coords.latitude, pos.coords.longitude);

            // Watch position continuously
            locationWatchId = navigator.geolocation.watchPosition(
                (position) => {
                    checkNearbyStores(position.coords.latitude, position.coords.longitude);
                },
                (err) => {
                    console.warn("Location watch error:", err);
                },
                { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 }
            );
        },
        (err) => {
            if (err.code === 1) {
                showToast("❌ Location permission denied. Please allow it in browser settings.", "error");
            } else {
                showToast("❌ Could not detect location. Please try again.", "error");
            }
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

function stopLocationTracking() {
    if (locationWatchId !== null) {
        navigator.geolocation.clearWatch(locationWatchId);
        locationWatchId = null;
    }
    const toggle = document.getElementById("locationToggle");
    const dot = document.getElementById("locStatusDot");
    toggle.classList.remove("active");
    dot.classList.remove("active");
    localStorage.setItem("locationTracking", "off");
    dismissNearbyBanner();
}

async function checkNearbyStores(lat, lon) {
    const now = Date.now();
    if (now - lastNearbyAlertTime < NEARBY_COOLDOWN_MS) return; // cooldown

    try {
        // Use Overpass API (OpenStreetMap) to find nearby grocery/supermarket stores
        const query = `
            [out:json][timeout:10];
            (
                node["shop"~"supermarket|grocery|convenience|greengrocer|general"](around:${NEARBY_SEARCH_RADIUS},${lat},${lon});
                way["shop"~"supermarket|grocery|convenience|greengrocer|general"](around:${NEARBY_SEARCH_RADIUS},${lat},${lon});
            );
            out center 10;
        `.trim();

        const res = await fetch("https://overpass-api.de/api/interpreter", {
            method: "POST",
            body: "data=" + encodeURIComponent(query),
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });

        const data = await res.json();
        const stores = data.elements || [];

        if (stores.length === 0) return;

        // Find the closest store
        let closest = null;
        let closestDist = Infinity;

        for (const store of stores) {
            const sLat = store.lat || (store.center && store.center.lat);
            const sLon = store.lon || (store.center && store.center.lon);
            if (!sLat || !sLon) continue;

            const dist = haversineDistance(lat, lon, sLat, sLon);
            if (dist < closestDist) {
                closestDist = dist;
                closest = {
                    name: store.tags?.name || "Grocery Store",
                    lat: sLat,
                    lon: sLon,
                    distance: Math.round(dist),
                    type: store.tags?.shop || "grocery",
                };
            }
        }

        if (closest && closest.distance <= NEARBY_RADIUS_METERS) {
            lastNearbyAlertTime = now;
            nearbyStoreCache = closest;
            showNearbyBanner(closest);
            sendNearbyNotification(closest);
        }
    } catch (err) {
        console.warn("Nearby store check failed:", err);
    }
}

function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000; // Earth radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function showNearbyBanner(store) {
    const banner = document.getElementById("nearbyBanner");
    document.getElementById("nearbyStoreName").textContent = store.name;
    document.getElementById("nearbyStoreDistance").textContent = `${store.distance}m away • ${store.type}`;

    // Show low-stock / out-of-stock items hint
    const needItems = allItems.filter(i => i.status === "out" || i.status === "low");
    const hintEl = document.getElementById("nearbyItemsHint");
    if (needItems.length > 0) {
        const names = needItems.slice(0, 5).map(i => i.name).join(", ");
        const extra = needItems.length > 5 ? ` +${needItems.length - 5} more` : "";
        hintEl.innerHTML = `<i class="fas fa-lightbulb"></i> You need: <strong>${names}${extra}</strong>`;
        hintEl.style.display = "block";
    } else {
        hintEl.style.display = "none";
    }

    banner.classList.add("show");

    // Play a subtle sound cue via Audio API
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.5);
    } catch (e) { /* ignore audio errors */ }
}

function dismissNearbyBanner() {
    document.getElementById("nearbyBanner").classList.remove("show");
}

function openNearbyStoreMap() {
    if (nearbyStoreCache) {
        const url = `https://www.google.com/maps/dir/?api=1&destination=${nearbyStoreCache.lat},${nearbyStoreCache.lon}`;
        window.open(url, "_blank");
    }
}

async function sendNearbyNotification(store) {
    // Send notification to backend
    const dialogue = NEARBY_DIALOGUES[Math.floor(Math.random() * NEARBY_DIALOGUES.length)]
        .replace("{store}", store.name)
        .replace("{dist}", store.distance);

    showToast(dialogue, "success");

    try {
        await fetch("/api/notifications/nearby", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                store_name: store.name,
                distance: store.distance,
                lat: store.lat,
                lon: store.lon,
            }),
        });
        loadNotifications();
    } catch (err) {
        console.warn("Failed to save nearby notification", err);
    }

    // Also try browser notification if permission granted
    if ("Notification" in window && Notification.permission === "granted") {
        const needItems = allItems.filter(i => i.status === "out" || i.status === "low");
        const body = needItems.length > 0
            ? `You need: ${needItems.slice(0, 3).map(i => i.name).join(", ")}${needItems.length > 3 ? '...' : ''}`
            : "Check your grocery list!";
        new Notification(`\ud83d\udccd ${store.name} is ${store.distance}m away!`, { body, icon: "/static/css/style.css" });
    } else if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
    }
}
