import { subcategories } from "./data/categories.js";
import { 
    fetchHogarId, 
    fetchMovimientos, 
    insertMovimiento, 
    deleteMovimiento, 
    updateMovimiento,
    updateMovimientoAmbito, 
    bulkUpdateMovimientosAmbito, 
    MI_PERFIL 
} from "./services/supabaseService.js";
import { updateSummaryCards, renderCategorySummary, getCurrency, getExchangeRate } from "./modules/summary.js";
import { renderTable, populateCategoryFilter } from "./modules/ui.js";
import { exportToExcel } from "./modules/excel.js";
import { loginUser, logoutUser, getCurrentUser, onAuthStateChange } from "./modules/auth.js";
import { initTheme } from "./modules/theme.js";
import { cambiarVista, filtrarMovimientos, getVistaActual, actualizarTextosContextuales } from "./modules/views.js";
import {
    getCurrentMonthKey,
    getSelectedMonth,
    setSelectedMonth,
    getMonthKeyFromDate,
    formatMonthLabel,
    shiftMonth,
    filterTransactionsByMonth,
    updateMonthNavigatorUI,
    renderMonthlyHistory
} from "./modules/months.js";
import { supabaseClient } from "./config.js";

let transactions = [];
let currentUser = null;

// Elementos Auth y Navegación
const loginScreen = document.getElementById("loginScreen");
const appContent = document.getElementById("appContent");
const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginError = document.getElementById("loginError");
const logoutBtn = document.getElementById("logoutBtn");
const rememberMe = document.getElementById("rememberMe");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const userGreeting = document.getElementById("userGreeting");
const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const settingsForm = document.getElementById("settingsForm");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const profileName = document.getElementById("profileName");
const profileHogarId = document.getElementById("profileHogarId");
const profileShareSavings = document.getElementById("profileShareSavings");
const profileCurrency = document.getElementById("profileCurrency");
const profileExchangeRateAud = document.getElementById("profileExchangeRateAud");
const profileExchangeRateUsd = document.getElementById("profileExchangeRateUsd");
const btnFetchExchangeRateAud = document.getElementById("btnFetchExchangeRateAud");
const btnFetchExchangeRateUsd = document.getElementById("btnFetchExchangeRateUsd");

// Elementos Modal Edición
const editModal = document.getElementById("editModal");
const editForm = document.getElementById("editForm");
const closeEditModalX = document.getElementById("closeEditModalX");
const closeEditModalBtn = document.getElementById("closeEditModalBtn");
const editTxId = document.getElementById("editTxId");
const editType = document.getElementById("editType");
const editDate = document.getElementById("editDate");
const editCategory = document.getElementById("editCategory");
const editSubcategory = document.getElementById("editSubcategory");
const editDescription = document.getElementById("editDescription");
const editPayment = document.getElementById("editPayment");
const editAmount = document.getElementById("editAmount");
const editAmountLabel = document.getElementById("editAmountLabel");
const editAmountConversionPreview = document.getElementById("editAmountConversionPreview");
const editScopeValue = document.getElementById("editScopeValue");
const editScopePersonal = document.getElementById("editScopePersonal");
const editScopePareja = document.getElementById("editScopePareja");

// Elementos Formulario Principal
const form = document.getElementById("financeForm");
const type = document.getElementById("type");
const date = document.getElementById("date");
const category = document.getElementById("category");
const subcategory = document.getElementById("subcategory");
const description = document.getElementById("description");
const payment = document.getElementById("payment");
const amount = document.getElementById("amount");
const amountInputLabel = document.getElementById("amountInputLabel");
const amountConversionPreview = document.getElementById("amountConversionPreview");
const filterType = document.getElementById("filterType");
const filterCategory = document.getElementById("filterCategory");
const searchTransactions = document.getElementById("searchTransactions");
const exportBtn = document.getElementById("exportExcel");

// Navegador de Meses
const btnPrevMonth = document.getElementById("btnPrevMonth");
const btnNextMonth = document.getElementById("btnNextMonth");
const monthSelect = document.getElementById("monthSelect");
const btnCurrentMonth = document.getElementById("btnCurrentMonth");
const btnAllMonths = document.getElementById("btnAllMonths");

// Selector de Ámbito en Formulario
const scopeBtnPersonal = document.getElementById("scopeBtnPersonal");
const scopeBtnPareja = document.getElementById("scopeBtnPareja");
const movementScope = document.getElementById("movementScope");
const formHeaderTitle = document.getElementById("formHeaderTitle");

// Botones de Vistas / Pestañas
const btnMisGastos = document.getElementById("btn-mis-gastos");
const btnPareja = document.getElementById("btn-pareja");

function getLocalTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

if (date) date.value = getLocalTodayISO();

function refreshTableOnly() {
    const allViewTx = filtrarMovimientos(transactions, currentUser);
    const periodTx = filterTransactionsByMonth(allViewTx, getSelectedMonth());
    renderTable(periodTx, handleDeleteTransaction, currentUser ? currentUser.id : null, handleToggleScope, handleOpenEditModal);
}

if (category) category.addEventListener("change", updateSubcategories);
if (filterType) {
    filterType.addEventListener("change", refreshTableOnly);
}
if (filterCategory) {
    filterCategory.addEventListener("change", refreshTableOnly);
}
if (searchTransactions) {
    searchTransactions.addEventListener("input", refreshTableOnly);
}

// Eventos Navegador de Meses
if (btnPrevMonth) {
    btnPrevMonth.addEventListener("click", () => {
        setSelectedMonth(shiftMonth(getSelectedMonth(), -1));
        renderApp();
    });
}
if (btnNextMonth) {
    btnNextMonth.addEventListener("click", () => {
        setSelectedMonth(shiftMonth(getSelectedMonth(), 1));
        renderApp();
    });
}
if (monthSelect) {
    monthSelect.addEventListener("change", () => {
        setSelectedMonth(monthSelect.value);
        renderApp();
    });
}
if (btnCurrentMonth) {
    btnCurrentMonth.addEventListener("click", () => {
        setSelectedMonth(getCurrentMonthKey());
        renderApp();
    });
}
if (btnAllMonths) {
    btnAllMonths.addEventListener("click", () => {
        setSelectedMonth("all");
        renderApp();
    });
}

// Re-renderizar gráficos cuando cambia el tema (Claro / Oscuro)
window.addEventListener("themeChanged", () => {
    if (currentUser) renderApp();
});
if (exportBtn) exportBtn.addEventListener("click", () => exportToExcel(transactions, currentUser));

export function updateAmountLabels() {
    const currency = getCurrency();
    const rate = getExchangeRate();
    const audRate = getExchangeRate("AUD");
    const usdRate = getExchangeRate("USD");

    if (amountInputLabel) {
        amountInputLabel.textContent = `Monto ($ ${currency})`;
    }
    const savingsAmountLabel = document.getElementById("savingsTransferAmountLabel");
    if (savingsAmountLabel) {
        savingsAmountLabel.textContent = `Monto ($ ${currency}):`;
    }

    if (amount && amountConversionPreview) {
        const val = Number(amount.value);
        if (!val || val <= 0) {
            amountConversionPreview.textContent = "";
            return;
        }
        if (currency === "AUD") {
            const inClp = Math.round(val * rate);
            const inUsd = ((val * rate) / usdRate).toFixed(2);
            amountConversionPreview.textContent = `≈ $${inClp.toLocaleString("es-CL")} CLP | $${Number(inUsd).toLocaleString("en-US", { minimumFractionDigits: 2 })} USD`;
        } else if (currency === "USD") {
            const inClp = Math.round(val * rate);
            const inAud = ((val * rate) / audRate).toFixed(2);
            amountConversionPreview.textContent = `≈ $${inClp.toLocaleString("es-CL")} CLP | $${Number(inAud).toLocaleString("en-AU", { minimumFractionDigits: 2 })} AUD`;
        } else {
            const inAud = (val / audRate).toFixed(2);
            const inUsd = (val / usdRate).toFixed(2);
            amountConversionPreview.textContent = `≈ $${Number(inAud).toLocaleString("en-AU", { minimumFractionDigits: 2 })} AUD | $${Number(inUsd).toLocaleString("en-US", { minimumFractionDigits: 2 })} USD`;
        }
    }
}

if (amount) {
    amount.addEventListener("input", updateAmountLabels);
}

// Configuración de Pestañas (Vistas)
if (btnMisGastos) {
    btnMisGastos.addEventListener("click", () => {
        cambiarVista("mis_gastos", currentUser, transactions, () => renderApp());
    });
}

if (btnPareja) {
    btnPareja.addEventListener("click", () => {
        handleAccesoPareja();
    });
}

// Selector de Ámbito en Formulario Principal
if (scopeBtnPersonal && scopeBtnPareja && movementScope) {
    scopeBtnPersonal.addEventListener("click", () => {
        movementScope.value = "personal";
        scopeBtnPersonal.classList.add("active");
        scopeBtnPareja.classList.remove("active");
        if (formHeaderTitle) formHeaderTitle.textContent = "Registrar movimiento personal";
    });

    scopeBtnPareja.addEventListener("click", () => {
        movementScope.value = "pareja";
        scopeBtnPareja.classList.add("active");
        scopeBtnPersonal.classList.remove("active");
        if (formHeaderTitle) formHeaderTitle.textContent = "Registrar movimiento de pareja";
    });
}



// 1. Mostrar/Ocultar contraseña (Ojito)
if (togglePasswordBtn && loginPassword) {
    togglePasswordBtn.addEventListener("click", () => {
        const isPassword = loginPassword.getAttribute("type") === "password";
        const newType = isPassword ? "text" : "password";
        loginPassword.setAttribute("type", newType);
        togglePasswordBtn.textContent = newType === "password" ? "👁️" : "🙈";
    });
}

// 2. Cargar correo recordado si existe
if (loginEmail && rememberMe) {
    const savedEmail = localStorage.getItem("rememberedEmail");
    if (savedEmail) {
        loginEmail.value = savedEmail;
        rememberMe.checked = true;
    }
}

// 3. Evento Único de Submit del Formulario de Login
if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (loginError) loginError.style.display = "none";

        try {
            const data = await loginUser(loginEmail.value, loginPassword.value);

            // Guardar o borrar correo según el checkbox "Recordar"
            if (rememberMe && rememberMe.checked) {
                localStorage.setItem("rememberedEmail", loginEmail.value);
            } else {
                localStorage.removeItem("rememberedEmail");
            }

            if (data?.user) {
                await loadUserData(data.user);
            }
        } catch (err) {
            if (loginError) {
                loginError.textContent = "Correo o contraseña incorrectos.";
                loginError.style.display = "block";
            }
        }
    });
}

// Evento Cerrar Sesión
if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        await logoutUser();
        handleUserLoggedOut();
    });
}

function updateSubcategories() {
    const selected = category.value;
    subcategory.innerHTML = `<option value="">Seleccionar</option>`;
    if (!selected) return;

    const options = subcategories[selected] || [];
    options.forEach(item => {
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        subcategory.appendChild(option);
    });
}

// Manejo del menú Hamburguesa para vista móvil
const hamburgerBtn = document.getElementById("hamburgerBtn");
const navbarActions = document.getElementById("navbarActions");

if (hamburgerBtn && navbarActions) {
    hamburgerBtn.addEventListener("click", () => {
        navbarActions.classList.toggle("active");
    });
}

function renderApp() {
    const allViewTransactions = filtrarMovimientos(transactions, currentUser);
    const activeMonth = getSelectedMonth();
    const isMonthFiltered = activeMonth !== "all";
    const monthLabel = formatMonthLabel(activeMonth);
    const periodTransactions = filterTransactionsByMonth(allViewTransactions, activeMonth);

    actualizarTextosContextuales(getVistaActual(), isMonthFiltered);
    updateMonthNavigatorUI(allViewTransactions);
    updateSummaryCards(periodTransactions, allViewTransactions, activeMonth, monthLabel);
    populateCategoryFilter(periodTransactions);
    renderTable(periodTransactions, handleDeleteTransaction, currentUser ? currentUser.id : null, handleToggleScope, handleOpenEditModal);
    renderMonthlyHistory(allViewTransactions, () => renderApp());
    renderCategorySummary(periodTransactions);
}

async function handleToggleScope(id, currentIsPersonal) {
    try {
        const newEsPrivado = !currentIsPersonal;
        const updated = await updateMovimientoAmbito(id, newEsPrivado);
        const item = transactions.find(t => t.id === id);
        if (item) {
            item.es_privado = newEsPrivado;
            if (updated && updated.user_id) {
                item.user_id = updated.user_id;
            }
        }
        renderApp();
    } catch (err) {
        alert("No se pudo cambiar el ámbito del movimiento: " + (err.message || ""));
    }
}

async function handleDeleteTransaction(id) {
    const confirmation = confirm("¿Quieres eliminar este movimiento?");
    if (!confirmation) return;

    try {
        await deleteMovimiento(id);
        transactions = transactions.filter(t => t.id !== id);
        renderApp();
    } catch (err) {
        alert(err.message || "No se pudo eliminar el movimiento.");
    }
}

if (form) {
    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const isPersonal = movementScope ? movementScope.value === "personal" : (getVistaActual() === "mis_gastos");
        const rawAmount = Number(amount.value);
        const currency = getCurrency();
        const rate = getExchangeRate();
        const baseAmount = (currency === "AUD" || currency === "USD") ? Math.round(rawAmount * rate) : Math.round(rawAmount);

        const newTransaction = {
            type: type.value,
            date: date.value,
            category: category.value,
            subcategory: subcategory.value,
            description: description.value,
            payment: payment.value,
            amount: baseAmount,
            es_privado: isPersonal
        };

        try {
            const savedItem = await insertMovimiento(newTransaction);
            if (savedItem) {
                transactions.unshift(savedItem);
                // Si se registró un movimiento en otro mes mientras está filtrado por mes, saltar a ese mes para verlo inmediatamente
                const txMonth = getMonthKeyFromDate(savedItem.date);
                if (txMonth && getSelectedMonth() !== "all" && txMonth !== getSelectedMonth()) {
                    setSelectedMonth(txMonth);
                }
                renderApp();
                form.reset();
                if (date) date.value = getLocalTodayISO();
                subcategory.innerHTML = `<option value="">Seleccionar</option>`;
                // Restaurar el selector de ámbito según la vista actual
                if (movementScope) {
                    movementScope.value = getVistaActual() === "mis_gastos" ? "personal" : "pareja";
                }
            }
        } catch (err) {
            alert(err.message || "Hubo un error al guardar el movimiento.");
        }
    });
}

async function loadUserData(user) {
    currentUser = user;
    if (loginScreen) loginScreen.style.display = "none";
    if (appContent) appContent.style.display = "block";

    await fetchHogarId();
    transactions = await fetchMovimientos();
    
    if (userGreeting && MI_PERFIL) {
        userGreeting.textContent = `Hola, ${MI_PERFIL.nombre}`;
    }

    renderApp();
    updateAmountLabels();
    checkLegacyMigration(user, transactions);
}

function handleUserLoggedOut() {
    currentUser = null;
    transactions = [];
    if (loginScreen) loginScreen.style.display = "block";
    if (appContent) appContent.style.display = "none";
}

// ─── MODAL DE AHORROS ───────────────────────────────────────────────────────
const savingsModal        = document.getElementById("savingsModal");
const savingsModalTitle   = document.getElementById("savingsModalTitle");
const savingsModalDesc    = document.getElementById("savingsModalDesc");
const savingsTransferType = document.getElementById("savingsTransferType");
const savingsTransferForm = document.getElementById("savingsTransferForm");
const savingsTransferAmt  = document.getElementById("savingsTransferAmount");
const savingsTransferDesc = document.getElementById("savingsTransferDesc");
const savingsTransferDate = document.getElementById("savingsTransferDate");
const savingsTransferPriv = document.getElementById("savingsTransferPrivado");
const closeSavingsModalBtn = document.getElementById("closeSavingsModal");
const cancelSavingsModalBtn = document.getElementById("cancelSavingsModal");
const btnWithdrawSavings  = document.getElementById("btnWithdrawSavings");
const btnDepositSavings   = document.getElementById("btnDepositSavings");

function openSavingsModal(mode) {
    if (!savingsModal) return;
    if (savingsTransferType) savingsTransferType.value = mode;
    if (savingsTransferDate) savingsTransferDate.value = getLocalTodayISO();
    if (savingsTransferAmt)  savingsTransferAmt.value  = "";
    if (savingsTransferDesc) savingsTransferDesc.value = "";
    if (savingsTransferPriv) savingsTransferPriv.checked = false;

    const isPersonalView = getVistaActual() === "mis_gastos";

    if (mode === "withdraw") {
        if (savingsModalTitle) savingsModalTitle.textContent = isPersonalView ? "💸 Retirar de Ahorro Personal" : "💸 Retirar de Ahorro de Pareja";
        if (savingsModalDesc)  savingsModalDesc.textContent  = isPersonalView
            ? "El dinero retirado se descontará de tu fondo de ahorro personal y se sumará a tus ingresos personales."
            : "El dinero retirado se descontará del fondo de ahorro de la pareja y se sumará a los ingresos de la pareja.";
    } else {
        if (savingsModalTitle) savingsModalTitle.textContent = isPersonalView ? "📥 Depositar en Ahorro Personal" : "📥 Depositar en Ahorro de Pareja";
        if (savingsModalDesc)  savingsModalDesc.textContent  = isPersonalView
            ? "El monto ingresado se descontará de tu saldo disponible personal y pasará a tu fondo de ahorro personal."
            : "El monto ingresado se descontará del saldo disponible de la pareja y pasará al fondo de ahorro de la pareja.";
    }
    savingsModal.style.display = "flex";
}

function closeSavingsModalFn() {
    if (savingsModal) savingsModal.style.display = "none";
}

if (btnWithdrawSavings)   btnWithdrawSavings.addEventListener("click",   () => openSavingsModal("withdraw"));
if (btnDepositSavings)    btnDepositSavings.addEventListener("click",    () => openSavingsModal("deposit"));
if (closeSavingsModalBtn) closeSavingsModalBtn.addEventListener("click", closeSavingsModalFn);
if (cancelSavingsModalBtn) cancelSavingsModalBtn.addEventListener("click", closeSavingsModalFn);
if (savingsModal) {
    savingsModal.addEventListener("click", (e) => { if (e.target === savingsModal) closeSavingsModalFn(); });
}

if (savingsTransferForm) {
    savingsTransferForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const mode  = savingsTransferType?.value;
        const rawMonto = Number(savingsTransferAmt?.value);
        const desc     = savingsTransferDesc?.value?.trim();
        const fecha    = savingsTransferDate?.value;
        const isPersonalSaving = getVistaActual() === "mis_gastos";

        if (!rawMonto || rawMonto <= 0 || !desc || !fecha) return;

        const currency = getCurrency();
        const rate = getExchangeRate();
        const baseMonto = (currency === "AUD" || currency === "USD") ? Math.round(rawMonto * rate) : Math.round(rawMonto);
        const tipoMovimiento = mode === "withdraw" ? "retiro_ahorro" : "deposito_ahorro";

        try {
            const saved = await insertMovimiento({
                type: tipoMovimiento,
                date: fecha,
                category: "Ahorros",
                subcategory: "",
                description: desc,
                payment: "Transferencia",
                amount: baseMonto,
                es_privado: isPersonalSaving
            });
            if (saved) {
                transactions.unshift(saved);
                renderApp();
            }
            closeSavingsModalFn();
        } catch (err) {
            alert(err.message || "Error al registrar la transferencia de ahorro.");
        }
    });
}

// Suscripción al estado de autenticación en Supabase
onAuthStateChange(async (event, session) => {
    if (session?.user) {
        await loadUserData(session.user);
    } else {
        handleUserLoggedOut();
    }
});

// Inicialización de Tema
initTheme();

// Modal Configuración
if (settingsBtn && settingsModal) {
    settingsBtn.addEventListener("click", () => {
        if (MI_PERFIL) {
            profileName.value = MI_PERFIL.nombre || "";
            profileHogarId.value = MI_PERFIL.hogar_id || "";
            profileShareSavings.checked = MI_PERFIL.compartir_ahorros !== false;
        }
        if (profileCurrency) {
            profileCurrency.value = localStorage.getItem("app_currency") || "CLP";
        }
        if (profileExchangeRateAud) {
            profileExchangeRateAud.value = localStorage.getItem("app_exchange_rate_aud") || "670";
        }
        if (profileExchangeRateUsd) {
            profileExchangeRateUsd.value = localStorage.getItem("app_exchange_rate_usd") || "950";
        }
        settingsModal.style.display = "flex";
    });

    const closeSettings = () => {
        settingsModal.style.display = "none";
    };

    if (closeSettingsBtn) closeSettingsBtn.addEventListener("click", closeSettings);
    const closeSettingsModalX = document.getElementById("closeSettingsModalX");
    if (closeSettingsModalX) closeSettingsModalX.addEventListener("click", closeSettings);
    settingsModal.addEventListener("click", (e) => {
        if (e.target === settingsModal) closeSettings();
    });

    if (btnFetchExchangeRateAud) {
        btnFetchExchangeRateAud.addEventListener("click", async () => {
            btnFetchExchangeRateAud.disabled = true;
            btnFetchExchangeRateAud.textContent = "Consultando...";
            try {
                const res = await fetch("https://open.er-api.com/v6/latest/AUD");
                const data = await res.json();
                if (data?.rates?.CLP) {
                    const liveRate = Math.round(data.rates.CLP);
                    if (profileExchangeRateAud) profileExchangeRateAud.value = liveRate;
                    alert(`Tasa AUD obtenida: 1 AUD = $${liveRate} CLP`);
                } else {
                    alert("No se pudo obtener la tasa en vivo. Puedes ingresar el valor manualmente.");
                }
            } catch (err) {
                alert("No se pudo conectar al servidor de divisas. Puedes ingresar el valor manualmente.");
            } finally {
                btnFetchExchangeRateAud.disabled = false;
                btnFetchExchangeRateAud.textContent = "🔄 En vivo";
            }
        });
    }

    if (btnFetchExchangeRateUsd) {
        btnFetchExchangeRateUsd.addEventListener("click", async () => {
            btnFetchExchangeRateUsd.disabled = true;
            btnFetchExchangeRateUsd.textContent = "Consultando...";
            try {
                const res = await fetch("https://open.er-api.com/v6/latest/USD");
                const data = await res.json();
                if (data?.rates?.CLP) {
                    const liveRate = Math.round(data.rates.CLP);
                    if (profileExchangeRateUsd) profileExchangeRateUsd.value = liveRate;
                    alert(`Tasa USD obtenida: 1 USD = $${liveRate} CLP`);
                } else {
                    alert("No se pudo obtener la tasa en vivo. Puedes ingresar el valor manualmente.");
                }
            } catch (err) {
                alert("No se pudo conectar al servidor de divisas. Puedes ingresar el valor manualmente.");
            } finally {
                btnFetchExchangeRateUsd.disabled = false;
                btnFetchExchangeRateUsd.textContent = "🔄 En vivo";
            }
        });
    }

    settingsForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const btn = e.target.querySelector("button[type='submit']");
        btn.textContent = "Guardando...";
        btn.disabled = true;

        const newName = profileName.value.trim();
        const newHogar = profileHogarId.value.trim() || null;
        const newShare = profileShareSavings.checked;
        const newCurrency = profileCurrency.value;
        const newRateAud = Number(profileExchangeRateAud?.value) || 670;
        const newRateUsd = Number(profileExchangeRateUsd?.value) || 950;

        localStorage.setItem("app_currency", newCurrency);
        localStorage.setItem("app_exchange_rate_aud", newRateAud.toString());
        localStorage.setItem("app_exchange_rate_usd", newRateUsd.toString());
        updateAmountLabels();

        const { error } = await supabaseClient
            .from("perfiles")
            .update({
                nombre: newName,
                hogar_id: newHogar,
                compartir_ahorros: newShare
            })
            .eq("id", currentUser.id);

        if (!error) {
            MI_PERFIL.nombre = newName;
            MI_PERFIL.hogar_id = newHogar;
            MI_PERFIL.compartir_ahorros = newShare;
            if (userGreeting) userGreeting.textContent = `Hola, ${newName}`;
            settingsModal.style.display = "none";
            
            // Recargar datos por si cambió el hogar o la moneda
            await loadUserData(currentUser);
        } else {
            alert("Error al actualizar el perfil.");
            console.error(error);
        }
        
        btn.textContent = "Guardar Cambios";
        btn.disabled = false;
    });
}

// ─── MODAL DE EDICIÓN DE MOVIMIENTOS ────────────────────────────────────────
function updateEditSubcategories(cat, selectedSub = "") {
    if (!editSubcategory) return;
    editSubcategory.innerHTML = `<option value="">Seleccionar</option>`;
    const options = subcategories[cat] || [];
    options.forEach(item => {
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        editSubcategory.appendChild(option);
    });
    if (selectedSub && !options.includes(selectedSub)) {
        const customOpt = document.createElement("option");
        customOpt.value = selectedSub;
        customOpt.textContent = selectedSub;
        editSubcategory.appendChild(customOpt);
    }
    editSubcategory.value = selectedSub || "";
}

function updateEditAmountPreview() {
    if (!editAmount || !editAmountConversionPreview) return;
    const val = Number(editAmount.value);
    if (!val || val <= 0) {
        editAmountConversionPreview.textContent = "";
        return;
    }
    const currency = getCurrency();
    const rate = getExchangeRate();
    const audRate = getExchangeRate("AUD");
    const usdRate = getExchangeRate("USD");

    if (currency === "AUD") {
        const inClp = Math.round(val * rate);
        const inUsd = ((val * rate) / usdRate).toFixed(2);
        editAmountConversionPreview.textContent = `≈ $${inClp.toLocaleString("es-CL")} CLP | $${Number(inUsd).toLocaleString("en-US", { minimumFractionDigits: 2 })} USD`;
    } else if (currency === "USD") {
        const inClp = Math.round(val * rate);
        const inAud = ((val * rate) / audRate).toFixed(2);
        editAmountConversionPreview.textContent = `≈ $${inClp.toLocaleString("es-CL")} CLP | $${Number(inAud).toLocaleString("en-AU", { minimumFractionDigits: 2 })} AUD`;
    } else {
        const inAud = (val / audRate).toFixed(2);
        const inUsd = (val / usdRate).toFixed(2);
        editAmountConversionPreview.textContent = `≈ $${Number(inAud).toLocaleString("en-AU", { minimumFractionDigits: 2 })} AUD | $${Number(inUsd).toLocaleString("en-US", { minimumFractionDigits: 2 })} USD`;
    }
}

function handleOpenEditModal(id) {
    const tx = transactions.find(t => t.id === id);
    if (!tx || !editModal) return;

    if (editTxId) editTxId.value = tx.id;
    if (editType) editType.value = tx.type || "egreso";
    if (editDate) editDate.value = tx.date || "";
    
    // Categoría
    if (editCategory) {
        let opt = editCategory.querySelector(`option[value="${tx.category}"]`);
        if (!opt && tx.category) {
            opt = document.createElement("option");
            opt.value = tx.category;
            opt.textContent = tx.category;
            editCategory.appendChild(opt);
        }
        editCategory.value = tx.category || "Otros";
    }

    updateEditSubcategories(tx.category, tx.subcategory);

    if (editDescription) editDescription.value = tx.description || "";
    if (editPayment) editPayment.value = tx.payment || "Efectivo";

    // Ámbito
    const isPersonal = tx.es_privado === true;
    if (editScopeValue) editScopeValue.value = isPersonal ? "personal" : "pareja";
    if (editScopePersonal && editScopePareja) {
        if (isPersonal) {
            editScopePersonal.classList.add("active");
            editScopePareja.classList.remove("active");
        } else {
            editScopePareja.classList.add("active");
            editScopePersonal.classList.remove("active");
        }
    }

    // Monto según moneda de visualización
    const currency = getCurrency();
    const rate = getExchangeRate();
    if (editAmountLabel) editAmountLabel.textContent = `Monto ($ ${currency}):`;
    if (editAmount) {
        if (currency === "AUD" || currency === "USD") {
            editAmount.value = (Number(tx.amount) / rate).toFixed(2);
        } else {
            editAmount.value = Math.round(Number(tx.amount));
        }
        updateEditAmountPreview();
    }

    editModal.style.display = "flex";
}

const closeEditModalFn = () => {
    if (editModal) editModal.style.display = "none";
};

if (closeEditModalBtn) closeEditModalBtn.addEventListener("click", closeEditModalFn);
if (closeEditModalX) closeEditModalX.addEventListener("click", closeEditModalFn);
if (editModal) {
    editModal.addEventListener("click", (e) => {
        if (e.target === editModal) closeEditModalFn();
    });
}

if (editScopePersonal && editScopePareja && editScopeValue) {
    editScopePersonal.addEventListener("click", () => {
        editScopePersonal.classList.add("active");
        editScopePareja.classList.remove("active");
        editScopeValue.value = "personal";
    });
    editScopePareja.addEventListener("click", () => {
        editScopePareja.classList.add("active");
        editScopePersonal.classList.remove("active");
        editScopeValue.value = "pareja";
    });
}

if (editCategory) {
    editCategory.addEventListener("change", () => {
        updateEditSubcategories(editCategory.value);
    });
}

if (editAmount) {
    editAmount.addEventListener("input", updateEditAmountPreview);
}

if (editForm) {
    editForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = editTxId ? editTxId.value : null;
        if (!id) return;

        const btn = editForm.querySelector("button[type='submit']");
        if (btn) {
            btn.disabled = true;
            btn.textContent = "Guardando...";
        }

        const rawAmount = Number(editAmount.value);
        const currency = getCurrency();
        const rate = getExchangeRate();
        const baseAmount = (currency === "AUD" || currency === "USD") ? Math.round(rawAmount * rate) : Math.round(rawAmount);

        const updatedData = {
            type: editType.value,
            date: editDate.value,
            category: editCategory.value,
            subcategory: editSubcategory.value || "",
            description: editDescription.value.trim(),
            payment: editPayment.value,
            amount: baseAmount,
            es_privado: editScopeValue.value === "personal"
        };

        try {
            const saved = await updateMovimiento(id, updatedData);
            if (saved) {
                const idx = transactions.findIndex(t => t.id === id);
                if (idx !== -1) {
                    transactions[idx] = { ...transactions[idx], ...saved };
                }
                transactions.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
                renderApp();
                closeEditModalFn();
            }
        } catch (err) {
            alert(err.message || "Error al actualizar el movimiento.");
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = "Guardar Cambios";
            }
        }
    });
}

// ─── SEGURIDAD / PIN PARA GASTOS DE PAREJA ──────────────────────────────────
const pinModal = document.getElementById("pinModal");
const pinModalTitle = document.getElementById("pinModalTitle");
const pinModalDesc = document.getElementById("pinModalDesc");
const pinForm = document.getElementById("pinForm");
const pinDigits = Array.from(document.querySelectorAll(".pin-digit"));
const pinConfirmContainer = document.getElementById("pinConfirmContainer");
const pinDigitsConfirm = Array.from(document.querySelectorAll(".pin-digit-confirm"));
const pinErrorMsg = document.getElementById("pinErrorMsg");
const rememberPinCheckbox = document.getElementById("rememberPinCheckbox");
const cancelPinBtn = document.getElementById("cancelPinBtn");
const closePinModal = document.getElementById("closePinModal");
const resetPinBtn = document.getElementById("resetPinBtn");
const submitPinBtn = document.getElementById("submitPinBtn");
const settingsChangePinBtn = document.getElementById("settingsChangePinBtn");
const settingsForgetPinBtn = document.getElementById("settingsForgetPinBtn");

let pinModalMode = "access"; // "access" | "create" | "change"

function getStoredPin() {
    if (!currentUser) return null;
    return localStorage.getItem(`pareja_pin_${currentUser.id}`);
}

function isPinRemembered() {
    if (!currentUser) return false;
    return localStorage.getItem(`pareja_pin_remembered_${currentUser.id}`) === "true";
}

function isSessionUnlocked() {
    if (!currentUser) return false;
    return sessionStorage.getItem(`pareja_pin_unlocked_${currentUser.id}`) === "true";
}

function unlockParejaSession(remember) {
    if (!currentUser) return;
    sessionStorage.setItem(`pareja_pin_unlocked_${currentUser.id}`, "true");
    if (remember) {
        localStorage.setItem(`pareja_pin_remembered_${currentUser.id}`, "true");
    } else {
        localStorage.removeItem(`pareja_pin_remembered_${currentUser.id}`);
    }
}

function handleAccesoPareja() {
    const pin = getStoredPin();
    if (!pin) {
        openPinModal("create");
        return;
    }

    if (isPinRemembered() || isSessionUnlocked()) {
        cambiarVista("pareja", currentUser, transactions, () => renderApp());
    } else {
        openPinModal("access");
    }
}

function setupPinInputs(inputs) {
    inputs.forEach((input, index) => {
        input.addEventListener("input", (e) => {
            const val = e.target.value.replace(/[^0-9]/g, "");
            e.target.value = val ? val[0] : "";
            if (val && index < inputs.length - 1) {
                inputs[index + 1].focus();
            }
        });

        input.addEventListener("keydown", (e) => {
            if (e.key === "Backspace" && !e.target.value && index > 0) {
                inputs[index - 1].focus();
            }
        });

        input.addEventListener("paste", (e) => {
            e.preventDefault();
            const paste = (e.clipboardData || window.clipboardData).getData("text").replace(/[^0-9]/g, "");
            if (paste) {
                inputs.forEach((inp, i) => {
                    inp.value = paste[i] || "";
                });
                const nextIndex = Math.min(paste.length, inputs.length - 1);
                inputs[nextIndex]?.focus();
            }
        });
    });
}

setupPinInputs(pinDigits);
setupPinInputs(pinDigitsConfirm);

function openPinModal(mode = "access") {
    pinModalMode = mode;
    if (pinErrorMsg) pinErrorMsg.style.display = "none";
    pinDigits.forEach(i => i.value = "");
    pinDigitsConfirm.forEach(i => i.value = "");

    if (mode === "create" || mode === "change") {
        if (pinModalTitle) pinModalTitle.textContent = mode === "create" ? "🔒 Crear PIN (Gastos de Pareja)" : "🔑 Cambiar PIN de Acceso";
        if (pinModalDesc) pinModalDesc.textContent = "Configura una clave de 4 números para proteger tus finanzas de pareja:";
        if (pinConfirmContainer) pinConfirmContainer.style.display = "block";
        if (submitPinBtn) submitPinBtn.textContent = "Guardar PIN";
        if (resetPinBtn) resetPinBtn.style.display = "none";
    } else {
        if (pinModalTitle) pinModalTitle.textContent = "🔒 Acceso a Gastos de Pareja";
        if (pinModalDesc) pinModalDesc.textContent = "Ingresa tu clave de 4 dígitos para ver las finanzas de pareja:";
        if (pinConfirmContainer) pinConfirmContainer.style.display = "none";
        if (submitPinBtn) submitPinBtn.textContent = "Ingresar";
        if (resetPinBtn) resetPinBtn.style.display = "inline";
    }

    if (rememberPinCheckbox) {
        rememberPinCheckbox.checked = isPinRemembered() || mode === "create";
    }

    if (pinModal) pinModal.style.display = "flex";
    setTimeout(() => pinDigits[0]?.focus(), 150);
}

function closePinModalFn() {
    if (pinModal) pinModal.style.display = "none";
}

if (cancelPinBtn) cancelPinBtn.addEventListener("click", closePinModalFn);
if (closePinModal) closePinModal.addEventListener("click", closePinModalFn);

if (resetPinBtn) {
    resetPinBtn.addEventListener("click", () => {
        const conf = confirm("¿Deseas restablecer tu clave de 4 dígitos para crear una nueva?");
        if (conf) {
            openPinModal("create");
        }
    });
}

if (settingsChangePinBtn) {
    settingsChangePinBtn.addEventListener("click", () => {
        if (settingsModal) settingsModal.style.display = "none";
        openPinModal("change");
    });
}

if (settingsForgetPinBtn) {
    settingsForgetPinBtn.addEventListener("click", () => {
        if (!currentUser) return;
        localStorage.removeItem(`pareja_pin_remembered_${currentUser.id}`);
        sessionStorage.removeItem(`pareja_pin_unlocked_${currentUser.id}`);
        alert("Se ha olvidado la clave guardada en este equipo. Te solicitará el PIN la próxima vez que ingreses a Gastos de Pareja.");
    });
}

function showPinError(msg) {
    if (pinErrorMsg) {
        pinErrorMsg.textContent = msg;
        pinErrorMsg.style.display = "block";
    }
}

if (pinForm) {
    pinForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const pin = pinDigits.map(i => i.value).join("");
        if (pin.length !== 4) {
            showPinError("Debes ingresar los 4 números.");
            return;
        }

        if (pinModalMode === "create" || pinModalMode === "change") {
            const confirmPin = pinDigitsConfirm.map(i => i.value).join("");
            if (confirmPin.length !== 4) {
                showPinError("Debes confirmar los 4 números.");
                return;
            }
            if (pin !== confirmPin) {
                showPinError("Las dos claves no coinciden.");
                return;
            }

            localStorage.setItem(`pareja_pin_${currentUser.id}`, pin);
            unlockParejaSession(rememberPinCheckbox?.checked);
            closePinModalFn();
            alert("¡PIN configurado exitosamente!");
            cambiarVista("pareja", currentUser, transactions, () => renderApp());
        } else {
            const stored = getStoredPin();
            if (pin === stored) {
                unlockParejaSession(rememberPinCheckbox?.checked);
                closePinModalFn();
                cambiarVista("pareja", currentUser, transactions, () => renderApp());
            } else {
                showPinError("PIN incorrecto. Inténtalo de nuevo.");
                pinDigits.forEach(i => i.value = "");
                pinDigits[0]?.focus();
            }
        }
    });
}

// ─── MIGRACIÓN DE MOVIMIENTOS ANTERIORES ────────────────────────────────────
const migrationModal = document.getElementById("migrationModal");
const migrateToPersonalBtn = document.getElementById("migrateToPersonalBtn");
const migrateToParejaBtn = document.getElementById("migrateToParejaBtn");

function checkLegacyMigration(user, userTransactions) {
    if (!user) return;
    const migrated = localStorage.getItem(`scope_migrated_${user.id}`);
    if (migrated === "true") return;

    // Solo si el usuario tiene transacciones creadas por él
    const myTx = userTransactions.filter(t => t.user_id === user.id);
    if (myTx.length === 0) {
        localStorage.setItem(`scope_migrated_${user.id}`, "true");
        return;
    }

    // Si todas tienen es_privado === false (porque antes no existía la opción de separar)
    const hasAnyPrivate = myTx.some(t => t.es_privado === true);
    if (!hasAnyPrivate) {
        if (migrationModal) migrationModal.style.display = "flex";
    }
}

if (migrateToPersonalBtn) {
    migrateToPersonalBtn.addEventListener("click", async () => {
        try {
            migrateToPersonalBtn.disabled = true;
            migrateToPersonalBtn.textContent = "Actualizando...";
            await bulkUpdateMovimientosAmbito(true);
            transactions.forEach(t => {
                if (t.user_id === currentUser.id) t.es_privado = true;
            });
            localStorage.setItem(`scope_migrated_${currentUser.id}`, "true");
            if (migrationModal) migrationModal.style.display = "none";
            renderApp();
            alert("Tus movimientos anteriores se han asignado a 'Mis Gastos (Personal)'.");
        } catch (err) {
            alert("Error al actualizar: " + (err.message || ""));
        } finally {
            migrateToPersonalBtn.disabled = false;
            migrateToPersonalBtn.textContent = "👤 Dejar en Mis Gastos (Personal)";
        }
    });
}

if (migrateToParejaBtn) {
    migrateToParejaBtn.addEventListener("click", () => {
        localStorage.setItem(`scope_migrated_${currentUser.id}`, "true");
        if (migrationModal) migrationModal.style.display = "none";
        renderApp();
        alert("Tus movimientos se mantuvieron en 'Gastos de Pareja'.");
    });
}
