export function getCurrency() {
    return localStorage.getItem("app_currency") || "CLP";
}

export function getExchangeRate(curr = null) {
    const target = curr || getCurrency();
    if (target === "AUD") {
        const stored = Number(localStorage.getItem("app_exchange_rate_aud"));
        return stored > 0 ? stored : 670;
    } else if (target === "USD") {
        const stored = Number(localStorage.getItem("app_exchange_rate_usd"));
        return stored > 0 ? stored : 950;
    }
    return 1;
}

export function formatCurrency(value) {
    const number = Number(value) || 0;
    const currency = getCurrency();
    const rate = getExchangeRate();
    
    if (currency === "AUD") {
        const converted = number / rate;
        return "$" + converted.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else if (currency === "USD") {
        const converted = number / rate;
        return "$" + converted.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else {
        // Peso chileno sin decimales
        return "$" + Math.round(number).toLocaleString("es-CL");
    }
}

export function formatDate(dateString) {
  if (!dateString) return "-";
  const date = new Date(dateString + "T00:00:00");
  return date.toLocaleDateString("es-CL");
}

function calculateTotals(transactions = []) {
  let income = 0;
  let expense = 0;
  let savings = 0;
  let availableBalance = 0;

  transactions.forEach(t => {
      const amt = Number(t.amount) || 0;
      if (t.type === "ingreso") {
          income += amt;
          availableBalance += amt;
      } else if (t.type === "egreso") {
          expense += amt;
          availableBalance -= amt;
      } else if (t.type === "ahorro") {
          savings += amt;
          availableBalance -= amt;
      } else if (t.type === "retiro_ahorro") {
          savings -= amt;
          availableBalance += amt;
      } else if (t.type === "deposito_ahorro") {
          savings += amt;
          availableBalance -= amt;
      }
  });

  return { income, expense, savings, availableBalance };
}

export function updateSummaryCards(periodTransactions, allViewTransactions = null, selectedMonth = "all", monthLabel = "") {
  const periodTotals = calculateTotals(periodTransactions);
  const allTotals = allViewTransactions ? calculateTotals(allViewTransactions) : periodTotals;
  const isFilteredByMonth = Boolean(selectedMonth && selectedMonth !== "all");

  const totalIncomeEl = document.getElementById("totalIncome");
  const totalExpenseEl = document.getElementById("totalExpense");
  const totalSavingsEl = document.getElementById("totalSavings");
  const balanceEl = document.getElementById("balance");
  const balanceAccumulatedNote = document.getElementById("balanceAccumulatedNote");
  const savingsMonthNote = document.getElementById("savingsMonthNote");

  if (totalIncomeEl) totalIncomeEl.textContent = formatCurrency(periodTotals.income);
  if (totalExpenseEl) totalExpenseEl.textContent = formatCurrency(periodTotals.expense);

  // Fondo de Ahorro: siempre acumulado total + nota con ahorro neto del mes seleccionado
  if (totalSavingsEl) totalSavingsEl.textContent = formatCurrency(allTotals.savings);
  if (savingsMonthNote) {
      if (isFilteredByMonth) {
          const sign = periodTotals.savings > 0 ? "+" : (periodTotals.savings < 0 ? "-" : "");
          const formattedMonthSavings = formatCurrency(Math.abs(periodTotals.savings));
          savingsMonthNote.textContent = `En ${monthLabel || selectedMonth}: ${sign}${formattedMonthSavings}`;
          savingsMonthNote.style.display = "block";
      } else {
          savingsMonthNote.textContent = "";
          savingsMonthNote.style.display = "none";
      }
  }
  
  // Saldo / Balance: muestra el balance del mes seleccionado + acumulado total como dato secundario
  if (balanceEl) {
      balanceEl.textContent = formatCurrency(periodTotals.availableBalance);
      if (periodTotals.availableBalance < 0) {
          balanceEl.style.color = "#ef4444";
      } else {
          balanceEl.style.color = "";
      }
  }

  if (balanceAccumulatedNote) {
      if (isFilteredByMonth) {
          balanceAccumulatedNote.textContent = `Acumulado total: ${formatCurrency(allTotals.availableBalance)}`;
          balanceAccumulatedNote.style.display = "block";
      } else {
          balanceAccumulatedNote.textContent = "Acumulado histórico completo";
          balanceAccumulatedNote.style.display = "block";
      }
  }
}

let expenseChartInstance = null;

export function renderCategorySummary(transactions) {
  const container = document.getElementById("categorySummary");
  if (!container) return;
  container.innerHTML = "";

  const categoryTotals = {};

  transactions
      .filter(t => t.type === "egreso")
      .forEach(t => {
          if (!categoryTotals[t.category]) {
              categoryTotals[t.category] = 0;
          }
          categoryTotals[t.category] += Number(t.amount);
      });

  const entries = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const chartContainer = document.getElementById("expenseChart")?.parentElement;

  if (entries.length === 0) {
      if (expenseChartInstance) {
          expenseChartInstance.destroy();
          expenseChartInstance = null;
      }
      if (chartContainer) chartContainer.style.display = "none";
      container.innerHTML = `<p class="empty-state-text">No hay egresos registrados en este período.</p>`;
      return;
  }

  if (chartContainer) chartContainer.style.display = "block";

  const currency = getCurrency();
  const rate = getExchangeRate();
  const isDecimal = currency === "AUD" || currency === "USD";
  const values = entries.map(e => isDecimal ? Number((e[1] / rate).toFixed(2)) : e[1]);
  const labels = entries.map(e => e[0]);
  const max = values.length ? Math.max(...values) : 1;

  entries.forEach(([categoryName, total]) => {
      const displayTotal = isDecimal ? total / rate : total;
      const percentage = (displayTotal / max) * 100;
      const element = document.createElement("div");
      element.className = "category-item";

      element.innerHTML = `
          <div class="category-info">
              <span>${categoryName}</span>
              <strong>${formatCurrency(total)}</strong>
          </div>
          <div class="progress">
              <div class="progress-bar" style="width:${percentage}%"></div>
          </div>
      `;

      container.appendChild(element);
  });

  // Renderizar Gráfico
  renderChart(labels, values);
}

function renderChart(labels, data) {
    const ctx = document.getElementById('expenseChart');
    if (!ctx) return;
    
    if (expenseChartInstance) {
        expenseChartInstance.destroy();
    }

    // Paleta de colores atractiva
    const backgroundColors = [
        'rgba(16, 185, 129, 0.8)', // Emerald
        'rgba(59, 130, 246, 0.8)', // Blue
        'rgba(245, 158, 11, 0.8)', // Amber
        'rgba(139, 92, 246, 0.8)', // Violet
        'rgba(236, 72, 153, 0.8)', // Pink
        'rgba(14, 165, 233, 0.8)', // Sky
        'rgba(244, 63, 94, 0.8)',  // Rose
        'rgba(168, 85, 247, 0.8)'  // Purple
    ];

    const isDarkMode = document.body.classList.contains('dark-mode');
    const textColor = isDarkMode ? '#e2e8f0' : '#334155';
    const currency = getCurrency();

    expenseChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: backgroundColors.slice(0, data.length),
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: textColor, font: { size: 12 } }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const val = context.raw || 0;
                            const isDecimal = currency === 'AUD' || currency === 'USD';
                            const locale = currency === 'AUD' ? 'en-AU' : (currency === 'USD' ? 'en-US' : 'es-CL');
                            const dec = isDecimal ? 2 : 0;
                            return ` ${context.label}: $${val.toLocaleString(locale, { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
                        }
                    }
                }
            }
        }
    });
}