import { formatCurrency, getCurrency, getExchangeRate } from "./summary.js";

let selectedMonth = getCurrentMonthKey();
let monthlyChartInstance = null;

export function getCurrentMonthKey() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
}

export function getSelectedMonth() {
    return selectedMonth;
}

export function setSelectedMonth(monthKey) {
    selectedMonth = monthKey || getCurrentMonthKey();
}

export function getMonthKeyFromDate(dateStr) {
    if (!dateStr || typeof dateStr !== "string") return null;
    const match = dateStr.match(/^(\d{4})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}` : null;
}

export function formatMonthLabel(monthKey) {
    if (!monthKey || monthKey === "all") return "Todo el histórico";
    const parts = monthKey.split("-");
    if (parts.length !== 2) return monthKey;
    const year = Number(parts[0]);
    const monthIndex = Number(parts[1]) - 1;
    if (Number.isNaN(year) || Number.isNaN(monthIndex)) return monthKey;

    const dateObj = new Date(year, monthIndex, 1);
    const formatted = dateObj.toLocaleDateString("es-CL", {
        month: "long",
        year: "numeric"
    });
    // Capitalizar primera letra y limpiar "de " si aparece (ej: "diciembre de 2026" -> "Diciembre 2026")
    const cleaned = formatted.replace(/\s+de\s+/i, " ");
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function formatShortMonthLabel(monthKey) {
    if (!monthKey || monthKey === "all") return "Todos";
    const parts = monthKey.split("-");
    if (parts.length !== 2) return monthKey;
    const year = Number(parts[0]);
    const monthIndex = Number(parts[1]) - 1;
    const dateObj = new Date(year, monthIndex, 1);
    const shortMonth = dateObj.toLocaleDateString("es-CL", { month: "short" }).replace(".", "");
    const capMonth = shortMonth.charAt(0).toUpperCase() + shortMonth.slice(1);
    return `${capMonth} ${String(year).slice(-2)}`;
}

export function shiftMonth(monthKey, delta) {
    const baseKey = (!monthKey || monthKey === "all") ? getCurrentMonthKey() : monthKey;
    const [yearStr, monthStr] = baseKey.split("-");
    const dateObj = new Date(Number(yearStr), Number(monthStr) - 1 + delta, 1);
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
}

export function filterTransactionsByMonth(transactions = [], monthKey = selectedMonth) {
    if (!monthKey || monthKey === "all") {
        return transactions;
    }
    return transactions.filter(t => getMonthKeyFromDate(t.date) === monthKey);
}

export function getAvailableMonths(transactions = []) {
    const monthSet = new Set();
    monthSet.add(getCurrentMonthKey());
    if (selectedMonth && selectedMonth !== "all") {
        monthSet.add(selectedMonth);
    }

    transactions.forEach(t => {
        const key = getMonthKeyFromDate(t.date);
        if (key) monthSet.add(key);
    });

    return Array.from(monthSet).sort((a, b) => b.localeCompare(a));
}

export function buildMonthlySummaries(transactions = []) {
    const map = new Map();

    transactions.forEach(t => {
        const key = getMonthKeyFromDate(t.date);
        if (!key) return;

        if (!map.has(key)) {
            map.set(key, {
                monthKey: key,
                label: formatMonthLabel(key),
                shortLabel: formatShortMonthLabel(key),
                income: 0,
                expense: 0,
                savingsNet: 0,
                balance: 0,
                count: 0
            });
        }

        const entry = map.get(key);
        const amt = Number(t.amount) || 0;
        entry.count += 1;

        if (t.type === "ingreso") {
            entry.income += amt;
            entry.balance += amt;
        } else if (t.type === "egreso") {
            entry.expense += amt;
            entry.balance -= amt;
        } else if (t.type === "ahorro" || t.type === "deposito_ahorro") {
            entry.savingsNet += amt;
            entry.balance -= amt;
        } else if (t.type === "retiro_ahorro") {
            entry.savingsNet -= amt;
            entry.balance += amt;
        }
    });

    return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

export function updateMonthNavigatorUI(allViewTransactions = []) {
    const monthSelect = document.getElementById("monthSelect");
    const btnAllMonths = document.getElementById("btnAllMonths");
    const btnCurrentMonth = document.getElementById("btnCurrentMonth");
    const movementsPeriodBadge = document.getElementById("movementsPeriodBadge");
    const categoryPeriodBadge = document.getElementById("categoryPeriodBadge");

    const availableMonths = getAvailableMonths(allViewTransactions);
    const currentKey = getCurrentMonthKey();

    if (monthSelect) {
        monthSelect.innerHTML = "";

        const allOpt = document.createElement("option");
        allOpt.value = "all";
        allOpt.textContent = "📚 Todo el histórico";
        monthSelect.appendChild(allOpt);

        availableMonths.forEach(key => {
            const opt = document.createElement("option");
            opt.value = key;
            opt.textContent = key === currentKey
                ? `${formatMonthLabel(key)} (Actual)`
                : formatMonthLabel(key);
            monthSelect.appendChild(opt);
        });

        monthSelect.value = selectedMonth;
    }

    if (btnAllMonths) {
        btnAllMonths.classList.toggle("active", selectedMonth === "all");
    }

    if (btnCurrentMonth) {
        btnCurrentMonth.classList.toggle("active", selectedMonth === currentKey);
    }

    const periodText = formatMonthLabel(selectedMonth);
    if (movementsPeriodBadge) movementsPeriodBadge.textContent = periodText;
    if (categoryPeriodBadge) categoryPeriodBadge.textContent = periodText;
}

export function renderMonthlyHistory(allViewTransactions = [], onSelectMonthCallback = null) {
    const container = document.getElementById("monthlyHistoryList");
    const summaries = buildMonthlySummaries(allViewTransactions);

    renderMonthlyComparisonChart(summaries);

    if (!container) return;
    container.innerHTML = "";

    if (summaries.length === 0) {
        container.innerHTML = `
            <div class="monthly-empty-state">
                Aún no hay movimientos registrados en esta vista para agrupar por mes.
            </div>
        `;
        return;
    }

    summaries.forEach(item => {
        const isActive = selectedMonth === item.monthKey;
        const card = document.createElement("button");
        card.type = "button";
        card.className = `monthly-card${isActive ? " active" : ""}`;
        card.setAttribute("aria-pressed", String(isActive));
        card.title = `Ver movimientos de ${item.label}`;

        const balanceClass = item.balance < 0 ? "negative" : "positive";
        const balanceSign = item.balance > 0 ? "+" : (item.balance < 0 ? "-" : "");
        const balanceFormatted = formatCurrency(Math.abs(item.balance));

        const savingsLine = item.savingsNet !== 0
            ? `<div class="monthly-stat">
                    <span class="monthly-stat-label">🏦 Ahorro</span>
                    <strong class="monthly-stat-value saving-text">${item.savingsNet > 0 ? "+" : "-"}${formatCurrency(Math.abs(item.savingsNet))}</strong>
               </div>`
            : "";

        card.innerHTML = `
            <div class="monthly-card-header">
                <span class="monthly-card-title">${item.label}</span>
                <span class="monthly-card-count">${item.count} mov.</span>
            </div>
            <div class="monthly-card-stats">
                <div class="monthly-stat">
                    <span class="monthly-stat-label">💵 Ingresos</span>
                    <strong class="monthly-stat-value income-text">${formatCurrency(item.income)}</strong>
                </div>
                <div class="monthly-stat">
                    <span class="monthly-stat-label">🔴 Egresos</span>
                    <strong class="monthly-stat-value expense-text">${formatCurrency(item.expense)}</strong>
                </div>
                ${savingsLine}
            </div>
            <div class="monthly-card-footer">
                <span>Balance neto</span>
                <strong class="monthly-card-balance ${balanceClass}">${balanceSign}${balanceFormatted}</strong>
            </div>
        `;

        card.addEventListener("click", () => {
            setSelectedMonth(item.monthKey);
            if (typeof onSelectMonthCallback === "function") {
                onSelectMonthCallback(item.monthKey);
            }
            const movementsPanel = document.getElementById("movementsPanel");
            if (movementsPanel) {
                movementsPanel.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        });

        container.appendChild(card);
    });
}

function renderMonthlyComparisonChart(summaries) {
    const ctx = document.getElementById("monthlyChart");
    const chartWrap = ctx?.closest(".monthly-chart-container");
    if (!ctx) return;

    if (monthlyChartInstance) {
        monthlyChartInstance.destroy();
        monthlyChartInstance = null;
    }

    if (!summaries || summaries.length === 0) {
        if (chartWrap) chartWrap.style.display = "none";
        return;
    }

    if (chartWrap) chartWrap.style.display = "block";

    // Mostrar hasta los últimos 12 meses ordenados cronológicamente (izquierda a derecha)
    const chartData = summaries.slice(0, 12).reverse();
    const currency = getCurrency();
    const rate = getExchangeRate();
    const isDecimal = currency === "AUD" || currency === "USD";
    const locale = currency === "AUD" ? "en-AU" : (currency === "USD" ? "en-US" : "es-CL");
    const dec = isDecimal ? 2 : 0;

    const convertVal = (val) => isDecimal ? Number((val / rate).toFixed(2)) : Math.round(val);

    const labels = chartData.map(d => d.shortLabel);
    const incomes = chartData.map(d => convertVal(d.income));
    const expenses = chartData.map(d => convertVal(d.expense));

    const isDarkMode = document.body.classList.contains("dark-mode");
    const textColor = isDarkMode ? "#d1fae5" : "#334155";
    const gridColor = isDarkMode ? "rgba(16, 185, 129, 0.15)" : "rgba(148, 163, 184, 0.22)";

    monthlyChartInstance = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "Ingresos",
                    data: incomes,
                    backgroundColor: "rgba(16, 185, 129, 0.8)",
                    borderRadius: 6,
                    maxBarThickness: 32
                },
                {
                    label: "Egresos",
                    data: expenses,
                    backgroundColor: "rgba(239, 68, 68, 0.8)",
                    borderRadius: 6,
                    maxBarThickness: 32
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: "index",
                intersect: false
            },
            plugins: {
                legend: {
                    position: "top",
                    labels: { color: textColor, font: { size: 12, weight: "600" } }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const val = context.raw || 0;
                            return ` ${context.dataset.label}: $${val.toLocaleString(locale, { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: { color: textColor },
                    grid: { display: false }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: textColor,
                        callback: function(value) {
                            return "$" + Number(value).toLocaleString(locale, { maximumFractionDigits: 0 });
                        }
                    },
                    grid: { color: gridColor }
                }
            }
        }
    });
}
