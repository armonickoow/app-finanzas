import { formatCurrency, formatDate } from "./summary.js";

const table = document.getElementById("transactionsTable");
const filterType = document.getElementById("filterType");
const filterCategory = document.getElementById("filterCategory");
const searchInput = document.getElementById("searchTransactions");
const movementsCountBadge = document.getElementById("movementsCountBadge");

function normalizeSearchText(str) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

export function renderTable(transactions, onDeleteCallback, currentUserId, onToggleScopeCallback, onEditCallback) {
    if (!table) return;
    table.innerHTML = "";
    let filtered = [...transactions];

    const activeUserId = typeof currentUserId === 'object' && currentUserId ? currentUserId.id : currentUserId;

    const selectedType = filterType ? filterType.value : "todos";
    const selectedCategory = filterCategory ? filterCategory.value : "todos";
    const query = searchInput ? normalizeSearchText(searchInput.value.trim()) : "";

    if (selectedType !== "todos") {
        filtered = filtered.filter(t => t.type === selectedType);
    }

    if (selectedCategory !== "todos") {
        filtered = filtered.filter(t => t.category === selectedCategory);
    }

    if (query) {
        filtered = filtered.filter(t => {
            const haystack = normalizeSearchText(
                `${t.description || ""} ${t.category || ""} ${t.subcategory || ""} ${t.payment || ""} ${formatDate(t.date)}`
            );
            return haystack.includes(query);
        });
    }

    if (movementsCountBadge) {
        movementsCountBadge.textContent = String(filtered.length);
    }

    if (filtered.length === 0) {
        const emptyRow = document.createElement("tr");
        const emptyCell = document.createElement("td");
        emptyCell.colSpan = 9;
        emptyCell.className = "table-empty-cell";
        const rawQuery = searchInput ? searchInput.value.trim() : "";
        emptyCell.textContent = rawQuery
            ? `No hay movimientos en este período que coincidan con "${rawQuery}".`
            : "No hay movimientos registrados en este período.";
        emptyRow.appendChild(emptyCell);
        table.appendChild(emptyRow);
        return;
    }

    filtered.forEach(transaction => {
        const row = document.createElement("tr");

        let typeText = "";
        let typeClass = "";

        if (transaction.type === "ingreso") {
            typeText = "💵 Ingreso";
            typeClass = "income-text";
        } else if (transaction.type === "egreso") {
            typeText = "🔴 Egreso";
            typeClass = "expense-text";
        } else if (transaction.type === "ahorro") {
            typeText = "💰 Ahorro";
            typeClass = "saving-text";
        } else if (transaction.type === "retiro_ahorro") {
            typeText = "💸 Retiro Ahorro";
            typeClass = "income-text";
        } else if (transaction.type === "deposito_ahorro") {
            typeText = "📥 Depósito Ahorro";
            typeClass = "saving-text";
        } else {
            typeText = "💰 Ahorro";
            typeClass = "saving-text";
        }

        const isOwner = Boolean(activeUserId && transaction.user_id && transaction.user_id === activeUserId);
        const isPersonal = transaction.es_privado === true;
        // Los gastos de pareja pueden ser editados y gestionados por ambos miembros
        const canManage = isOwner || !isPersonal;

        const scopeBadgeHtml = isPersonal
            ? `<button type="button" class="scope-badge scope-personal" title="${canManage ? 'Gasto Personal. Haz clic para mover a Pareja' : 'Gasto Personal'}" data-id="${transaction.id}">👤 Personal</button>`
            : `<button type="button" class="scope-badge scope-pareja" title="${canManage ? 'Gasto de Pareja. Haz clic para mover a Personal' : 'Gasto de Pareja'}" data-id="${transaction.id}">👥 Pareja</button>`;

        row.innerHTML = `
            <td>${formatDate(transaction.date)}</td>
            <td class="${typeClass}">${typeText}</td>
            <td>${scopeBadgeHtml}</td>
            <td>${transaction.category}</td>
            <td>${transaction.subcategory || "-"}</td>
            <td>${transaction.description}</td>
            <td>${transaction.payment}</td>
            <td class="${typeClass}">${formatCurrency(transaction.amount)}</td>
            <td>
                ${canManage ? `
                    <div style="display: flex; gap: 6px; align-items: center; justify-content: center;">
                        <button type="button" class="edit-btn" data-id="${transaction.id}" title="Editar movimiento">✏️</button>
                        <button type="button" class="delete-btn" data-id="${transaction.id}" title="Eliminar movimiento">🗑️</button>
                    </div>
                ` : ""}
            </td>
        `;

        const deleteBtn = row.querySelector(".delete-btn");
        if (deleteBtn) {
            deleteBtn.addEventListener("click", () => onDeleteCallback(transaction.id));
        }

        const editBtn = row.querySelector(".edit-btn");
        if (editBtn && onEditCallback) {
            editBtn.addEventListener("click", () => onEditCallback(transaction.id));
        }

        if (canManage && onToggleScopeCallback) {
            const scopeBtn = row.querySelector(".scope-badge");
            if (scopeBtn) {
                scopeBtn.addEventListener("click", () => onToggleScopeCallback(transaction.id, isPersonal));
            }
        }

        table.appendChild(row);
    });
}

export function populateCategoryFilter(transactions) {
    if (!filterCategory) return;
    const currentSelected = filterCategory.value;
    const categories = [...new Set(transactions.map(t => t.category))];

    filterCategory.innerHTML = `<option value="todos">Todas las categorías</option>`;

    categories.forEach(categoryName => {
        if (!categoryName) return;
        const option = document.createElement("option");
        option.value = categoryName;
        option.textContent = categoryName;
        filterCategory.appendChild(option);
    });

    // Preservar selección solo si la categoría aún existe en el período actual
    const hasSelected = Array.from(filterCategory.options).some(opt => opt.value === currentSelected);
    filterCategory.value = hasSelected ? currentSelected : "todos";
}