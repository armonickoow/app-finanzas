// views.js
import { getUserDisplayName, areInSameCouple } from "../config.js";
import { MI_PERFIL } from "../services/supabaseService.js";

let vistaActual = 'mis_gastos';

export function getVistaActual() {
  return vistaActual;
}

export function cambiarVista(nuevaVista, usuarioLogueado, todosLosMovimientos, callbackRender) {
  // Asignar vista por defecto si viene vacía
  vistaActual = nuevaVista || 'mis_gastos';

  if (typeof document !== 'undefined') {
    // 1. Desactivar todos los botones de pestañas
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

    // 2. Activar el botón correspondiente en el HTML
    const idBoton = `btn-${vistaActual.replace(/_/g, '-')}`;
    const btnActivo = document.getElementById(idBoton);
    if (btnActivo) {
      btnActivo.classList.add('active');
    }

    // 3. Actualizar textos contextuales de las tarjetas y formulario
    actualizarTextosContextuales(vistaActual);
  }

  // 4. Filtrar y renderizar si los datos están disponibles
  if (Array.isArray(todosLosMovimientos) && typeof callbackRender === 'function') {
    const filtrados = filtrarMovimientos(todosLosMovimientos, usuarioLogueado);
    callbackRender(filtrados);
  }
}

export function actualizarTextosContextuales(vista, isMonthFiltered = false) {
  if (typeof document === 'undefined') return;

  const cardIncomeLabel = document.getElementById("cardIncomeLabel");
  const cardExpenseLabel = document.getElementById("cardExpenseLabel");
  const cardBalanceLabel = document.getElementById("cardBalanceLabel");
  const savingsTitle = document.getElementById("savingsSectionTitle");
  const savingsSubtext = document.getElementById("savingsSectionSubtext");
  const formHeader = document.getElementById("formHeaderTitle");
  const scopePersonalBtn = document.getElementById("scopeBtnPersonal");
  const scopeParejaBtn = document.getElementById("scopeBtnPareja");
  const movementScopeInput = document.getElementById("movementScope");

  if (vista === 'mis_gastos') {
    if (cardIncomeLabel) cardIncomeLabel.textContent = isMonthFiltered ? "💵 Ingresos del Mes" : "💵 Ingresos Personales";
    if (cardExpenseLabel) cardExpenseLabel.textContent = isMonthFiltered ? "🔴 Egresos del Mes" : "🔴 Egresos Personales";
    if (cardBalanceLabel) cardBalanceLabel.textContent = isMonthFiltered ? "💳 Balance del Mes" : "💳 Saldo Disponible Personal";
    if (savingsTitle) savingsTitle.textContent = "Fondo de Ahorro Personal";
    if (savingsSubtext) savingsSubtext.textContent = "Tu ahorro personal independiente, no compartido con tu pareja.";
    if (formHeader) formHeader.textContent = "Registrar movimiento personal";
    if (movementScopeInput) movementScopeInput.value = "personal";
    if (scopePersonalBtn) scopePersonalBtn.classList.add("active");
    if (scopeParejaBtn) scopeParejaBtn.classList.remove("active");
  } else if (vista === 'pareja') {
    if (cardIncomeLabel) cardIncomeLabel.textContent = isMonthFiltered ? "💵 Ingresos Pareja (Mes)" : "💵 Ingresos de Pareja";
    if (cardExpenseLabel) cardExpenseLabel.textContent = isMonthFiltered ? "🔴 Egresos Pareja (Mes)" : "🔴 Egresos de Pareja";
    if (cardBalanceLabel) cardBalanceLabel.textContent = isMonthFiltered ? "💳 Balance Pareja (Mes)" : "💳 Saldo Disponible de Pareja";
    if (savingsTitle) savingsTitle.textContent = "Fondo de Ahorro de Pareja";
    if (savingsSubtext) savingsSubtext.textContent = "Ahorro acumulado conjunto de la pareja.";
    if (formHeader) formHeader.textContent = "Registrar movimiento de pareja";
    if (movementScopeInput) movementScopeInput.value = "pareja";
    if (scopePersonalBtn) scopePersonalBtn.classList.remove("active");
    if (scopeParejaBtn) scopeParejaBtn.classList.add("active");
  }
}

export function filtrarMovimientos(movimientos = [], usuarioLogueado = '') {
  const currentUserId = typeof usuarioLogueado === 'object' && usuarioLogueado ? usuarioLogueado.id : usuarioLogueado;
  const currentUserName = getUserDisplayName(usuarioLogueado).toLowerCase();

  return movimientos.filter(m => {
    const creatorId = m.user_id || '';
    const creatorName = getUserDisplayName(m.user_id || m.user_name || m.usuario || m.user).toLowerCase();

    // 1. Es propio si coincide el user_id o el nombre mapeado
    const esMio = (currentUserId && creatorId === currentUserId) || 
                  (currentUserName && currentUserName !== 'sin asignar' && creatorName === currentUserName);
    
    // 2. Pertenece a la misma pareja
    const esDeMiPareja = areInSameCouple(currentUserId || usuarioLogueado, creatorId);
    const esPrivado = m.es_privado === true;

    if (vistaActual === 'mis_gastos') {
      // SOLO gastos personales propios (privados para el usuario)
      return esMio && esPrivado;
    }
    if (vistaActual === 'pareja') {
      // SOLO gastos de pareja compartidos (no privados)
      if (!esDeMiPareja) return false;
      if (esPrivado) return false; // NUNCA incluir movimientos privados/personales
      
      // Si es un movimiento de ahorro y mi configuración dice no compartir, ocultar los ahorros del otro
      const esAhorro = m.type === 'ahorro' || m.type === 'retiro_ahorro' || m.type === 'deposito_ahorro';
      if (esAhorro && !esMio && MI_PERFIL && MI_PERFIL.compartir_ahorros === false) {
          return false;
      }
      
      return true;
    }
    return true;
  });
}