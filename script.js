// ==========================================
// PROTECCIÓN DE SESIÓN - Agregar al inicio del script.js
// ==========================================

// Verificar si el usuario está autenticado
function checkAuth() {
    const isLoggedIn = sessionStorage.getItem('isLoggedIn');
    const loginTime = sessionStorage.getItem('loginTime');
    const currentTime = new Date().getTime();
    
    // Sesión expira después de 8 horas (28800000 ms)
    const SESSION_DURATION = 8 * 60 * 60 * 1000;
    
    if (!isLoggedIn || !loginTime) {
        // No hay sesión, redirigir a login
        window.location.href = 'login.html';
        return false;
    }
    
    // Verificar si la sesión expiró
    if (currentTime - parseInt(loginTime) > SESSION_DURATION) {
        sessionStorage.clear();
        alert('Tu sesión ha expirado. Por favor inicia sesión nuevamente.');
        window.location.href = 'login.html';
        return false;
    }
    
    return true;
}

// Verificar autenticación al cargar la página
checkAuth();

// Función para cerrar sesión
function logout() {
    if (confirm('¿Estás seguro de que deseas cerrar sesión?')) {
        sessionStorage.clear();
        window.location.href = 'login.html';
    }
}

// ==========================================
// AGREGAR ESTO AL FINAL DE TU CÓDIGO
// ==========================================


// ==========================================
// CONFIGURACIÓN - EDITA ESTAS 3 LÍNEAS
// ==========================================

const SHEET_ID = CONFIG.SHEET_ID;
const API_KEY = CONFIG.API_KEY;
const SHEET_NAME = CONFIG.SHEET_NAME;
const APPS_SCRIPT_URL = CONFIG.APPS_SCRIPT_URL;

// ==========================================
// FUNCIONES DE CONVERSIÓN DE FECHAS
// ==========================================

function formatDateForInput(dateStr) {
    if (!dateStr || dateStr.trim() === '') return '';
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) return dateStr;
    
    const parts = dateStr.trim().split('/');
    if (parts.length === 3) {
        const day = parts[0].padStart(2, '0');
        const month = parts[1].padStart(2, '0');
        const year = parts[2];
        return `${year}-${month}-${day}`;
    }
    return '';
}

function formatDateForSheet(dateStr) {
    if (!dateStr || dateStr.trim() === '') return '';
    if (dateStr.includes('/')) return dateStr;
    
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        const year = parts[0];
        const month = parts[1];
        const day = parts[2];
        return `${parseInt(day)}/${parseInt(month)}/${year}`;
    }
    return dateStr;
}

// ==========================================
// NO EDITES DEBAJO DE ESTA LÍNEA
// ==========================================
// Verificar autenticación
function checkAuth() {
    const isLoggedIn = sessionStorage.getItem('isLoggedIn');
    if (!isLoggedIn) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}
checkAuth();


let currentData = [];
let filteredData = [];
let headers = [];
let editingRow = null;
let reportData = [];
let currentPage = 1;
let recordsPerPage = 11;
// Variables para LIQUIDADOS
let liquidadosData = [];
let liquidadosHeaders = [];
let filteredLiquidados = [];
let editingLiquidadoRow = null;

const elements = {
    loading: document.getElementById('loading'),
    tableSection: document.getElementById('tableSection'),
    emptyState: document.getElementById('emptyState'),
    modal: document.getElementById('modal'),
    reportsModal: document.getElementById('reportsModal'),
    deleteModal: document.getElementById('deleteModal'),
    dataTable: document.getElementById('dataTable'),
    tableHead: document.getElementById('tableHead'),
    tableBody: document.getElementById('tableBody'),
    recordForm: document.getElementById('recordForm'),
    formFields: document.getElementById('formFields'),
    modalTitle: document.getElementById('modalTitle'),
    filtersBar: document.getElementById('filtersBar'),
    searchInput: document.getElementById('searchInput'),
    btnClearSearch: document.getElementById('btnClearSearch'),
    filterYear: document.getElementById('filterYear'),
    filterEstado: document.getElementById('filterEstado'),
    filterAbogada: document.getElementById('filterAbogada'),
    reportYear: document.getElementById('reportYear'),
    reportEstado: document.getElementById('reportEstado'),
    reportPreview: document.getElementById('reportPreview')
};

// Event Listeners
document.getElementById('btnAdd').addEventListener('click', () => openModal());
document.getElementById('btnRefresh').addEventListener('click', handleRefresh);
document.getElementById('btnReports').addEventListener('click', openReportsModal);
document.getElementById('btnLiquidados').addEventListener('click', openLiquidadosModal);
document.getElementById('btnClose').addEventListener('click', closeModal);
document.getElementById('btnCloseReports').addEventListener('click', closeReportsModal);
document.getElementById('btnCancel').addEventListener('click', closeModal);
document.getElementById('modalOverlay').addEventListener('click', closeModal);
document.getElementById('reportsOverlay').addEventListener('click', closeReportsModal);
document.getElementById('btnCancelDelete').addEventListener('click', closeDeleteModal);
document.getElementById('recordForm').addEventListener('submit', handleSubmit);
elements.searchInput.addEventListener('input', handleSearch);
elements.btnClearSearch.addEventListener('click', clearSearch);
elements.filterYear.addEventListener('change', applyFilters);
elements.filterEstado.addEventListener('change', applyFilters);
elements.filterAbogada.addEventListener('change', applyFilters);
document.getElementById('btnClearFilters').addEventListener('click', clearAllFilters);
document.getElementById('btnExportExcel').addEventListener('click', () => exportToExcel(filteredData));
document.getElementById('btnExportPDF').addEventListener('click', () => exportToPDF(filteredData));
document.getElementById('btnGenerateYearReport').addEventListener('click', generateYearReport);
document.getElementById('btnGenerateEstadoReport').addEventListener('click', generateEstadoReport);
document.getElementById('btnDownloadReportExcel').addEventListener('click', () => exportToExcel(reportData, true));
document.getElementById('btnDownloadReportPDF').addEventListener('click', () => exportToPDF(reportData, true));
document.getElementById('btnGenerateFechaReport').addEventListener('click', generateFechaRangoReport);
document.getElementById('btnGenerateAbogadoReport').addEventListener('click', generateAbogadoReport);

loadData();

async function loadData() {
    try {
        showLoading();
        
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${SHEET_NAME}?key=${API_KEY}`;
        console.log('🌐 Cargando datos desde:', url);
        
        const response = await fetch(url);
        console.log('📡 Respuesta recibida:', response.status, response.statusText);
        
        if (!response.ok) {
            const errorData = await response.json();
            console.error('❌ Error de API:', errorData);
            throw new Error(errorData.error.message || 'Error al cargar datos');
        }

        const data = await response.json();
        console.log('📦 Datos recibidos:', data);
        
        if (!data.values || data.values.length === 0) {
            console.warn('⚠️ No hay valores en la respuesta');
            showEmpty();
            return;
        }

        headers = data.values[0];
        currentData = data.values.slice(1)
            .filter(row => row && row.length > 0 && row.some(cell => cell && cell.trim()))
            .map((row, index) => ({
                rowNumber: index + 2,
                values: row
            }));

        console.log('✅ Datos cargados:', currentData.length, 'registros');
        console.log('📋 Headers:', headers);
        
        filteredData = [...currentData];
        populateFilterOptions();
        renderTable();
        showTable();
    } catch (error) {
        console.error('❌ Error completo:', error);
        alert('Error al cargar datos: ' + error.message);
        showEmpty();
    }
}

function populateFilterOptions() {
    const years = new Set();
    const abogadas = new Set();
    
    currentData.forEach(row => {
        const fechaIdx = headers.findIndex(h => h.toUpperCase().includes('FECHA'));
        if (fechaIdx >= 0 && row.values[fechaIdx]) {
            const fecha = row.values[fechaIdx];
            const year = fecha.substring(fecha.length - 4);
            if (year && !isNaN(year)) years.add(year);
        }
        
        const abogadaIdx = headers.findIndex(h => {
            const headerUpper = h.toUpperCase();
            return headerUpper.includes('ABOGADA') || headerUpper.includes('ABOGADO');
        });
        if (abogadaIdx >= 0 && row.values[abogadaIdx]) {
            abogadas.add(row.values[abogadaIdx].trim());
        }
    });
    
    // Llenar filtros de año
    elements.filterYear.innerHTML = '<option value="">Todos</option>';
    elements.reportYear.innerHTML = '<option value="">Seleccionar año...</option>';
    Array.from(years).sort().reverse().forEach(year => {
        elements.filterYear.innerHTML += `<option value="${year}">${year}</option>`;
        elements.reportYear.innerHTML += `<option value="${year}">${year}</option>`;
    });
    
    // Llenar filtros de abogado
    elements.filterAbogada.innerHTML = '<option value="">Todas</option>';
    const reportAbogadoSelect = document.getElementById('reportAbogado');
    reportAbogadoSelect.innerHTML = '<option value="">Seleccionar abogado/a...</option>';
    
    Array.from(abogadas).sort().forEach(abogada => {
        elements.filterAbogada.innerHTML += `<option value="${abogada}">${abogada}</option>`;
        reportAbogadoSelect.innerHTML += `<option value="${abogada}">${abogada}</option>`;
    });
}

function renderTable() {
    const totalPages = Math.ceil(filteredData.length / recordsPerPage);
    const startIndex = (currentPage - 1) * recordsPerPage;
    const endIndex = startIndex + recordsPerPage;
    const dataToRender = filteredData.slice(startIndex, endIndex);
    
    elements.tableHead.innerHTML = `
        <tr>
            ${headers.map(header => `<th>${header}</th>`).join('')}
            <th>Acciones</th>
        </tr>
    `;

    elements.tableBody.innerHTML = dataToRender.map((row) => {
        const originalIndex = currentData.findIndex(r => r.rowNumber === row.rowNumber);
        return `
        <tr>
            ${row.values.map(value => `<td title="${value || ''}">${value || ''}</td>`).join('')}
            <td>
                <div class="actions">
                    <button class="btn-icon-small" onclick="editRecord(${originalIndex})" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M11.333 2L14 4.667M1.333 14.667h2.667L13.333 5.333a1.886 1.886 0 00-2.666-2.666L1.333 12v2.667z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="btn-icon-small delete" onclick="confirmDelete(${originalIndex})" title="Eliminar">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M2 4h12M5.333 4V2.667a1.333 1.333 0 011.334-1.334h2.666a1.333 1.333 0 011.334 1.334V4m2 0v9.333a1.333 1.333 0 01-1.334 1.334H4.667a1.333 1.333 0 01-1.334-1.334V4h9.334z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('');
    
    renderPagination();
    updateStats();
}

function renderPagination() {
    const totalPages = Math.ceil(filteredData.length / recordsPerPage);
    
    let paginationHTML = '<div class="pagination">';
    
    paginationHTML += `
        <button class="pagination-btn" onclick="changePage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>
            ← Anterior
        </button>
    `;
    
    const maxButtons = 7;
    let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);
    
    if (endPage - startPage < maxButtons - 1) {
        startPage = Math.max(1, endPage - maxButtons + 1);
    }
    
    if (startPage > 1) {
        paginationHTML += `<button class="pagination-btn" onclick="changePage(1)">1</button>`;
        if (startPage > 2) {
            paginationHTML += `<span class="pagination-dots">...</span>`;
        }
    }
    
    for (let i = startPage; i <= endPage; i++) {
        paginationHTML += `
            <button class="pagination-btn ${i === currentPage ? 'active' : ''}" onclick="changePage(${i})">
                ${i}
            </button>
        `;
    }
    
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            paginationHTML += `<span class="pagination-dots">...</span>`;
        }
        paginationHTML += `<button class="pagination-btn" onclick="changePage(${totalPages})">${totalPages}</button>`;
    }
    
    paginationHTML += `
        <button class="pagination-btn" onclick="changePage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>
            Siguiente →
        </button>
    `;
    
    paginationHTML += `
        <span class="pagination-info">
            Mostrando ${(currentPage - 1) * recordsPerPage + 1}-${Math.min(currentPage * recordsPerPage, filteredData.length)} de ${filteredData.length}
        </span>
    `;
    
    paginationHTML += '</div>';
    
    const existingPagination = document.querySelector('.pagination');
    if (existingPagination) {
        existingPagination.remove();
    }
    
    const tableWrapper = document.querySelector('.table-wrapper-full');
    tableWrapper.insertAdjacentHTML('afterend', paginationHTML);
}

function changePage(page) {
    const totalPages = Math.ceil(filteredData.length / recordsPerPage);
    if (page < 1 || page > totalPages) return;
    
    currentPage = page;
    renderTable();
    
    document.querySelector('.table-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function updateStats() {
    const estadoIdx = headers.findIndex(h => {
        const headerUpper = h.toUpperCase().trim();
        return headerUpper === 'ESTADO';
    });
    
    let inscritos = 0, observados = 0, liquidado = 0, calificacion = 0;
    let reingreso = 0, tachado = 0, pendiente = 0, rechazados = 0;
    
    if (estadoIdx >= 0) {
        currentData.forEach((row) => {
            const estado = (row.values[estadoIdx] || '').trim().toUpperCase();
            
            if (estado === 'INSCRITO') inscritos++;
            else if (estado === 'OBSERVADO') observados++;
            else if (estado === 'LIQUIDADO') liquidado++;
            else if (estado === 'EN CALIFICACIÓN' || estado === 'EN CALIFICACION') calificacion++;
            else if (estado === 'REINGRESO') reingreso++;
            else if (estado === 'TACHADO') tachado++;
            else if (estado === 'PENDIENTE') pendiente++;
            else if (estado === 'TACHADO') tachado++;
        });
    }
    
    const showing = filteredData.length;
    const total = currentData.length;
    
    document.getElementById('totalRecords').textContent = showing !== total ? `${showing} de ${total}` : total;
    document.getElementById('calificacionCount').textContent = calificacion;
    document.getElementById('inscritosCount').textContent = inscritos;
    document.getElementById('observadosCount').textContent = observados;
    document.getElementById('liquidadoCount').textContent = liquidado;
    document.getElementById('tachadoCount').textContent = tachado;
    
    const now = new Date();
    const timeStr = now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('lastUpdate').textContent = timeStr;
}

function handleSearch(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    elements.btnClearSearch.style.display = searchTerm ? 'flex' : 'none';
    applyFilters();
}

function clearSearch() {
    elements.searchInput.value = '';
    elements.btnClearSearch.style.display = 'none';
    applyFilters();
}

function applyFilters() {
    const searchTerm = elements.searchInput.value.toLowerCase().trim();
    const selectedYear = elements.filterYear.value;
    const selectedEstado = elements.filterEstado.value;
    const selectedAbogada = elements.filterAbogada.value;
    
    filteredData = currentData.filter(row => {
        if (searchTerm) {
            const matchesSearch = row.values.some(value => 
                String(value).toLowerCase().includes(searchTerm)
            );
            if (!matchesSearch) return false;
        }
        
        if (selectedYear) {
            const fechaIdx = headers.findIndex(h => h.toUpperCase().includes('FECHA'));
            if (fechaIdx >= 0) {
                const fecha = row.values[fechaIdx] || '';
                if (!fecha.includes(selectedYear)) return false;
            }
        }
        
        if (selectedEstado) {
            const estadoIdx = headers.findIndex(h => h.toUpperCase().trim() === 'ESTADO');
            if (estadoIdx >= 0) {
                const estado = (row.values[estadoIdx] || '').trim().toUpperCase();
                const filtroEstado = selectedEstado.trim().toUpperCase();
                if (estado !== filtroEstado) return false;
            }
        }
        
        if (selectedAbogada) {
            const abogadaIdx = headers.findIndex(h => {
                const headerUpper = h.toUpperCase();
                return headerUpper.includes('ABOGADA') || headerUpper.includes('ABOGADO');
            });
            if (abogadaIdx >= 0) {
                if (row.values[abogadaIdx] !== selectedAbogada) return false;
            }
        }
        
        return true;
    });
    
    currentPage = 1;
    renderTable();
}

function clearAllFilters() {
    elements.searchInput.value = '';
    elements.btnClearSearch.style.display = 'none';
    elements.filterYear.value = '';
    elements.filterEstado.value = '';
    elements.filterAbogada.value = '';
    filteredData = [...currentData];
    renderTable();
}

function openModal(rowIndex = null) {
    editingRow = rowIndex;
    
    if (rowIndex !== null) {
        elements.modalTitle.textContent = 'Editar Registro';
        const row = currentData[rowIndex];
        elements.formFields.innerHTML = generateFormFields(row.values);
    } else {
        elements.modalTitle.textContent = 'Nuevo Registro';
        elements.formFields.innerHTML = generateFormFields();
    }
    
    elements.modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    setTimeout(() => {
        const firstInput = elements.formFields.querySelector('input, select');
        if (firstInput) firstInput.focus();
    }, 100);
}

function generateFormFields(values = []) {
    const fieldConfigs = {
        'FECHA PRESENTACION': { type: 'date', required: true },
        'FECHA PRESENTADO': { type: 'date', required: true },
        'FECHA DE REINGRESO': { type: 'date', required: false },
        'ABOGADA': { type: 'datalist', required: true },
        'ABOGADOS': { type: 'datalist', required: true },
        'IKANEX': { type: 'text', required: false },
        'KARDEX': { type: 'text', required: false },
        'BOLIQUITO': { type: 'text', required: false },
        'SOLICITUD': { type: 'text', required: false },
        'TITULO': { type: 'datalist', required: true },
        'REGISTRAL': { type: 'select', required: false, options: ['LIMA', 'CALLAO', 'CAÑETE'] },
        'OF. REGISTRAL': { type: 'select', required: false, options: ['LIMA', 'CALLAO', 'CAÑETE'] },
        'REGISTRO': { type: 'datalist', required: false },
        'CLIENTE': { type: 'datalist', required: true },
        'FECHA DE ESTADO': { type: 'date', required: false },
        'ESTADO': { type: 'select', required: true, options: ['EN CALIFICACIÓN', 'INSCRITO', 'OBSERVADO', 'LIQUIDADO', 'REINGRESO', 'TACHADO', 'PENDIENTE'] },
        'MONTO PRESENTAR': { type: 'number', required: false },
        'MONTO PRESENTADO': { type: 'number', required: false },
        'MONTO DE REINGRESO': { type: 'number', required: false },
        'COMENTARIO': { type: 'textarea', required: false }
    };
    
return headers.map((header, i) => {
    const headerUpper = header.toUpperCase();
    
    // ✅ OCULTAR EL CAMPO ITEM
    if (headerUpper.includes('ITEM')) {
        return `<input type="hidden" name="field_${i}" value="">`;
    }
    
    const config = fieldConfigs[headerUpper] || { type: 'text' };
    let value = values[i] || ''; // ✅ DECLARAR PRIMERO
    
    // ✅ CONVERTIR FECHAS AL FORMATO CORRECTO
    if (config.type === 'date' && value) {
        value = formatDateForInput(value);
    }
    
    const isFullWidth = config.type === 'textarea' || headerUpper.includes('TITULO') || 
                       headerUpper.includes('CLIENTE') || headerUpper.includes('COMENTARIO');
    
    let inputHTML = '';
    
    switch(config.type) {
        case 'date':
            inputHTML = `<input type="date" name="field_${i}" value="${value}" ${config.required ? 'required' : ''}>`;
            break;
        case 'select':
            const options = config.options || [];
            inputHTML = `
                <select name="field_${i}" ${config.required ? 'required' : ''}>
                    <option value="">Seleccionar...</option>
                    ${options.map(opt => `<option value="${opt}" ${value === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                </select>
            `;
            break;
        case 'datalist':
            const datalistId = `datalist_${i}`;
            const suggestions = getUniqueValues(i);
            inputHTML = `
                <input type="text" name="field_${i}" value="${value}" list="${datalistId}" ${config.required ? 'required' : ''}>
                <datalist id="${datalistId}">
                    ${suggestions.map(opt => `<option value="${opt}">`).join('')}
                </datalist>
            `;
            break;
        case 'number':
            inputHTML = `<input type="number" step="0.01" name="field_${i}" value="${value}" ${config.required ? 'required' : ''}>`;
            break;
        case 'textarea':
            inputHTML = `<textarea name="field_${i}" rows="3" ${config.required ? 'required' : ''}>${value}</textarea>`;
            break;
        default:
            inputHTML = `<input type="text" name="field_${i}" value="${value}" ${config.required ? 'required' : ''}>`;
    }
    
    return `
        <div class="form-group ${isFullWidth ? 'full-width' : ''}">
            <label>${header}${config.required ? ' <span class="required">*</span>' : ''}</label>
            ${inputHTML}
        </div>
    `;
}).join('');
}

function getUniqueValues(columnIndex) {
    const values = new Set();
    currentData.forEach(row => {
        const value = row.values[columnIndex];
        if (value && value.trim()) values.add(value.trim());
    });
    return Array.from(values).sort();
}

function closeModal() {
    elements.modal.classList.remove('active');
    document.body.style.overflow = '';
    editingRow = null;
    elements.recordForm.reset();
}

async function handleSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(elements.recordForm);
    const values = headers.map((header, i) => {
        let value = formData.get(`field_${i}`) || '';
        
        // ✅ CONVERTIR FECHAS AL FORMATO DE SHEETS
        const headerUpper = header.toUpperCase();
        if ((headerUpper.includes('FECHA')) && value && value.includes('-')) {
            value = formatDateForSheet(value);
        }
        
        return value;
    });
    
    try {
        const btnSubmit = document.getElementById('btnSubmit');
        const originalButtonHTML = btnSubmit.innerHTML; // ✅ GUARDAR HTML ORIGINAL
        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Guardando...';
        
        if (editingRow !== null) {
            // EDITAR
            await updateRecord(values);
            closeModal();
            
            // ✅ RESETEAR BOTÓN ANTES DE RECARGAR
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = originalButtonHTML;
            
            await loadData();
        } else {
            // NUEVO REGISTRO
            closeModal();
            
            // ✅ RESETEAR BOTÓN
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = originalButtonHTML;
            
            addRecord(values)
                .then(() => {
                    console.log('✅ Registro guardado');
                    setTimeout(() => {
                        loadData();
                    }, 500);
                })
                .catch(error => {
                    console.error('Error al guardar:', error);
                    alert('Error al guardar: ' + error.message);
                });
        }
        
    } catch (error) {
        console.error('Error:', error);
        alert('Error al guardar: ' + error.message);
        
        const btnSubmit = document.getElementById('btnSubmit');
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M15 4.5L6.75 12.75L3 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Guardar
        `;
    }
}

async function addRecord(values) {
    await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'insertAtTop',
            sheetName: SHEET_NAME,
            values: values
        })
    });
    
    await new Promise(resolve => setTimeout(resolve, 500));
}

async function updateRecord(values) {
    const rowNumber = currentData[editingRow].rowNumber;
    
    await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'update',
            sheetName: SHEET_NAME,
            row: rowNumber,
            values: values
        })
    });
    
    await new Promise(resolve => setTimeout(resolve, 500));
}

function editRecord(index) {
    openModal(index);
}

let deleteRowIndex = null;

function confirmDelete(index) {
    deleteRowIndex = index;
    elements.deleteModal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeDeleteModal() {
    elements.deleteModal.classList.remove('active');
    document.body.style.overflow = '';
    deleteRowIndex = null;
}

document.getElementById('btnConfirmDelete').addEventListener('click', async () => {
    if (deleteRowIndex !== null) {
        closeDeleteModal();
        showLoading();
        await deleteRecord(deleteRowIndex);
        deleteRowIndex = null;
    }
});

async function deleteRecord(rowIndex) {
    const rowNumber = currentData[rowIndex].rowNumber;
    
    try {
        await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'delete',
                sheetName: SHEET_NAME,
                row: rowNumber
            })
        });
        
        await new Promise(resolve => setTimeout(resolve, 1500));
        await loadData();
    } catch (error) {
        console.error('Error:', error);
        alert('Error al eliminar: ' + error.message);
    }
}

function openReportsModal() {
    const facturacionModal = document.getElementById('facturacionModal');
    if (facturacionModal) {
        facturacionModal.classList.remove('active');
    }
    elements.modal.classList.remove('active');
    elements.deleteModal.classList.remove('active');
    
    elements.reportsModal.classList.add('active');
    elements.reportPreview.style.display = 'none';
    document.body.style.overflow = 'hidden';
}

function closeReportsModal() {
    elements.reportsModal.classList.remove('active');
    document.body.style.overflow = '';
    elements.reportYear.value = '';
    elements.reportEstado.value = '';
    elements.reportPreview.style.display = 'none';
}

function generateYearReport() {
    const year = elements.reportYear.value;
    if (!year) {
        alert('Por favor selecciona un año');
        return;
    }
    
    const fechaIdx = headers.findIndex(h => h.toUpperCase().includes('FECHA'));
    reportData = currentData.filter(row => {
        const fecha = row.values[fechaIdx] || '';
        return fecha.includes(year);
    });
    
    showReportPreview(`Reporte Año ${year}`);
}

function generateEstadoReport() {
    const estado = elements.reportEstado.value;
    if (!estado) {
        alert('Por favor selecciona un estado');
        return;
    }
    
    const estadoIdx = headers.findIndex(h => h.toUpperCase().trim() === 'ESTADO');
    reportData = currentData.filter(row => {
        const rowEstado = (row.values[estadoIdx] || '').toUpperCase();
        return rowEstado.includes(estado);
    });
    
    showReportPreview(`Reporte Estado: ${estado}`);
}

// ⚠️ AQUÍ TERMINA LA PARTE 1
// CONTIN
// ⚠️ ESTA ES LA PARTE 2 - Pegar DESPUÉS de la Parte 1

function showReportPreview(description) {
    if (reportData.length === 0) {
        alert('No se encontraron registros para este reporte');
        return;
    }
    
    const montoIdx = headers.findIndex(h => h.toUpperCase().includes('MONTO PRESENTAR'));
    let totalMonto = 0;
    
    if (montoIdx >= 0) {
        reportData.forEach(row => {
            const monto = parseFloat(row.values[montoIdx]) || 0;
            totalMonto += monto;
        });
    }
    
    document.getElementById('previewTotal').textContent = reportData.length;
    document.getElementById('previewMonto').textContent = `S/ ${totalMonto.toFixed(2)}`;
    
    const reportDescElement = document.getElementById('reportDescription');
    if (reportDescElement && description) {
        reportDescElement.innerHTML = description;
    }
    
    elements.reportPreview.style.display = 'block';
}

function parseFecha(fechaStr) {
    if (!fechaStr) return null;
    
    const parts = fechaStr.split('/');
    if (parts.length === 3) {
        const dia = parseInt(parts[0]);
        const mes = parseInt(parts[1]) - 1;
        const año = parseInt(parts[2]);
        return new Date(año, mes, dia);
    }
    
    const date = new Date(fechaStr);
    return isNaN(date.getTime()) ? null : date;
}

function generateFechaRangoReport() {
    const fechaInicio = document.getElementById('reportFechaInicio').value;
    const fechaFin = document.getElementById('reportFechaFin').value;
    const estado = document.getElementById('reportFechaEstado').value;
    
    if (!fechaInicio || !fechaFin) {
        alert('Por favor selecciona ambas fechas');
        return;
    }
    
    const fechaInicioObj = new Date(fechaInicio);
    const fechaFinObj = new Date(fechaFin);
    
    if (fechaInicioObj > fechaFinObj) {
        alert('La fecha de inicio debe ser anterior a la fecha fin');
        return;
    }
    
    const fechaIdx = headers.findIndex(h => {
        const hu = h.toUpperCase();
        return hu.includes('FECHA') && (hu.includes('PRESENTADO') || hu.includes('PRESENTACION'));
    });
    
    const estadoIdx = headers.findIndex(h => h.toUpperCase().trim() === 'ESTADO');
    
    reportData = currentData.filter(row => {
        if (fechaIdx >= 0) {
            const fechaRegistro = parseFecha(row.values[fechaIdx]);
            if (!fechaRegistro) return false;
            
            fechaRegistro.setHours(0, 0, 0, 0);
            const inicio = new Date(fechaInicioObj);
            inicio.setHours(0, 0, 0, 0);
            const fin = new Date(fechaFinObj);
            fin.setHours(23, 59, 59, 999);
            
            if (fechaRegistro < inicio || fechaRegistro > fin) return false;
        }
        
        if (estado && estadoIdx >= 0) {
            const rowEstado = (row.values[estadoIdx] || '').trim().toUpperCase();
            if (rowEstado !== estado.toUpperCase()) return false;
        }
        
        return true;
    });
    
    const descripcion = estado 
        ? `Registros del <strong>${fechaInicio}</strong> al <strong>${fechaFin}</strong> con estado <strong>${estado}</strong>`
        : `Registros del <strong>${fechaInicio}</strong> al <strong>${fechaFin}</strong>`;
    
    showReportPreview(descripcion);
}

function generateAbogadoReport() {
    const abogado = document.getElementById('reportAbogado').value;
    const fechaInicio = document.getElementById('reportAbogadoFechaInicio').value;
    const fechaFin = document.getElementById('reportAbogadoFechaFin').value;
    const estado = document.getElementById('reportAbogadoEstado').value;
    
    if (!abogado) {
        alert('Por favor selecciona un abogado/a');
        return;
    }
    
    const abogadaIdx = headers.findIndex(h => {
        const headerUpper = h.toUpperCase();
        return headerUpper.includes('ABOGADA') || headerUpper.includes('ABOGADO');
    });
    
    const fechaIdx = headers.findIndex(h => {
        const hu = h.toUpperCase();
        return hu.includes('FECHA') && (hu.includes('PRESENTADO') || hu.includes('PRESENTACION'));
    });
    
    const estadoIdx = headers.findIndex(h => h.toUpperCase().trim() === 'ESTADO');
    
    reportData = currentData.filter(row => {
        if (abogadaIdx >= 0) {
            if (row.values[abogadaIdx] !== abogado) return false;
        }
        
        if (fechaInicio && fechaFin && fechaIdx >= 0) {
            const fechaRegistro = parseFecha(row.values[fechaIdx]);
            if (!fechaRegistro) return false;
            
            const fechaInicioObj = new Date(fechaInicio);
            const fechaFinObj = new Date(fechaFin);
            
            fechaRegistro.setHours(0, 0, 0, 0);
            fechaInicioObj.setHours(0, 0, 0, 0);
            fechaFinObj.setHours(23, 59, 59, 999);
            
            if (fechaRegistro < fechaInicioObj || fechaRegistro > fechaFinObj) return false;
        }
        
        if (estado && estadoIdx >= 0) {
            const rowEstado = (row.values[estadoIdx] || '').trim().toUpperCase();
            if (rowEstado !== estado.toUpperCase()) return false;
        }
        
        return true;
    });
    
    let descripcion = `Registros de <strong>${abogado}</strong>`;
    
    if (fechaInicio && fechaFin) {
        descripcion += ` del <strong>${fechaInicio}</strong> al <strong>${fechaFin}</strong>`;
    }
    
    if (estado) {
        descripcion += ` con estado <strong>${estado}</strong>`;
    }
    
    showReportPreview(descripcion);
}

function exportToExcel(data, isReport = false) {
    const dataToExport = data.length > 0 ? data : filteredData;
    
    if (dataToExport.length === 0) {
        alert('No hay datos para exportar');
        return;
    }
    
    const wsData = [headers, ...dataToExport.map(row => row.values)];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Registros');
    
    const fileName = isReport ? `reporte_${Date.now()}.xlsx` : `registros_${Date.now()}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

function exportToPDF(data, isReport = false) {
    const dataToExport = data.length > 0 ? data : filteredData;
    
    if (dataToExport.length === 0) {
        alert('No hay datos para exportar');
        return;
    }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'mm', 'a4');
    
    doc.setFontSize(16);
    doc.text('Reporte de Registros', 14, 15);
    
    doc.setFontSize(10);
    doc.text(`Fecha: ${new Date().toLocaleDateString('es-PE')}`, 14, 22);
    doc.text(`Total de registros: ${dataToExport.length}`, 14, 28);
    
    const tableData = dataToExport.map(row => row.values);
    
    doc.autoTable({
        head: [headers],
        body: tableData,
        startY: 35,
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { top: 35, right: 14, bottom: 14, left: 14 }
    });
    
    const fileName = isReport ? `reporte_${Date.now()}.pdf` : `registros_${Date.now()}.pdf`;
    doc.save(fileName);
}

function handleRefresh() {
    const btn = document.getElementById('btnRefresh');
    btn.style.transform = 'rotate(360deg)';
    btn.style.transition = 'transform 0.6s ease';
    setTimeout(() => {
        btn.style.transform = '';
    }, 600);
    loadData();
}

function showLoading() {
    elements.loading.style.display = 'flex';
    elements.tableSection.style.display = 'none';
    elements.filtersBar.style.display = 'none';
    elements.emptyState.style.display = 'none';
}

function showTable() {
    elements.loading.style.display = 'none';
    elements.tableSection.style.display = 'block';
    elements.filtersBar.style.display = 'block';
    elements.emptyState.style.display = 'none';
}

function showEmpty() {
    elements.loading.style.display = 'none';
    elements.tableSection.style.display = 'none';
    elements.filtersBar.style.display = 'none';
    elements.emptyState.style.display = 'flex';
}

document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        openModal();
    }
    
    if (e.key === 'Escape') {
        if (elements.modal.classList.contains('active')) closeModal();
        if (elements.reportsModal.classList.contains('active')) closeReportsModal();
        if (elements.deleteModal.classList.contains('active')) closeDeleteModal();
        
        const facturacionModal = document.getElementById('facturacionModal');
        if (facturacionModal && facturacionModal.classList.contains('active')) {
            closeFacturacionModal();
        }
    }
});

let facturacionItems = [];
let facturacionHistory = [];

async function cargarHistorialFacturacion() {
    try {
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/FACTURACION?key=${API_KEY}`;
        const response = await fetch(url);
        
        if (response.ok) {
            const data = await response.json();
            if (data.values && data.values.length > 1) {
                facturacionHistory = data.values.slice(1).map(row => ({
                    kardex: (row[0] || '').trim().toUpperCase(),
                    fecha: row[1] || '',
                    hora: row[2] || ''
                }));
                console.log('✅ Historial de facturación cargado:', facturacionHistory.length, 'registros');
            }
        }
    } catch (error) {
        console.warn('⚠️ No se pudo cargar el historial de facturación:', error);
        facturacionHistory = [];
    }
}

cargarHistorialFacturacion();

document.getElementById('btnFacturacion').addEventListener('click', openFacturacionModal);
document.getElementById('btnCloseFacturacion').addEventListener('click', closeFacturacionModal);
document.getElementById('facturacionOverlay').addEventListener('click', closeFacturacionModal);
document.getElementById('facturacionForm').addEventListener('submit', agregarItemFacturacion);
document.getElementById('btnLimpiarFacturacion').addEventListener('click', limpiarFacturacion);
document.getElementById('btnEnviarFacturacion').addEventListener('click', enviarFacturacion);

function openFacturacionModal() {
    elements.reportsModal.classList.remove('active');
    elements.modal.classList.remove('active');
    elements.deleteModal.classList.remove('active');
    
    document.getElementById('facturacionModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeFacturacionModal() {
    document.getElementById('facturacionModal').classList.remove('active');
    document.body.style.overflow = '';
}

function verificarKardexFacturado(kardex) {
    const kardexLimpio = kardex.trim().toUpperCase();
    return facturacionHistory.find(item => 
        item.kardex === kardexLimpio
    ) || null;
}

function mostrarNotificacionFacturacion(kardex, fechaFacturacion, horaFacturacion) {
    const notificacion = document.createElement('div');
    notificacion.className = 'notification-facturado';
    notificacion.innerHTML = `
        <div class="notification-icon">⚠️</div>
        <div class="notification-content">
            <div class="notification-title">Aviso este numero de Kardex</div>
            <div class="notification-kardex">${kardex}</div>
            <div class="notification-message">
                ya fue facturado el día <strong>${fechaFacturacion}</strong>. Hora: <strong>${horaFacturacion}</strong>
            </div>
        </div>
    `;
    
    document.body.appendChild(notificacion);
    
    setTimeout(() => {
        notificacion.classList.add('show');
    }, 10);
    
    setTimeout(() => {
        notificacion.classList.remove('show');
        setTimeout(() => {
            notificacion.remove();
        }, 300);
    }, 6000);
}

async function agregarItemFacturacion(e) {
    e.preventDefault();
    
    const kardex = document.getElementById('factKardex').value.trim();
    const registro = document.getElementById('factRegistro').value.trim();
    const cliente = document.getElementById('factCliente').value.trim();
    const monto = parseFloat(document.getElementById('factMonto').value);
    
    const registroFacturado = verificarKardexFacturado(kardex);
    
    if (registroFacturado) {
        mostrarNotificacionFacturacion(
            kardex, 
            registroFacturado.fecha, 
            registroFacturado.hora
        );
    }
    
    const item = {
        kardex: kardex,
        registro: registro,
        cliente: cliente,
        monto: monto
    };
    
    facturacionItems.push(item);
    renderFacturacionItems();
    
    document.getElementById('facturacionForm').reset();
    document.getElementById('factKardex').focus();
}

function renderFacturacionItems() {
    const container = document.getElementById('facturacionItems');
    
    const total = facturacionItems.reduce((sum, item) => sum + item.monto, 0);
    const count = facturacionItems.length;
    
    document.getElementById('totalBanner').textContent = `S/ ${total.toFixed(2)}`;
    document.getElementById('itemCount').textContent = count;
    
    if (facturacionItems.length === 0) {
        container.innerHTML = `
            <div class="empty-facturacion">
                <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                    <circle cx="32" cy="32" r="30" stroke="currentColor" stroke-width="2" stroke-dasharray="8 8" opacity="0.3"/>
                    <path d="M32 20V44M20 32H44" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <p>No hay registros agregados</p>
                <small>Completa el formulario y presiona "Agregar a Lista"</small>
            </div>
        `;
        return;
    }
    
    container.innerHTML = facturacionItems.map((item, index) => `
        <div class="facturacion-item">
            <div class="item-info">
                <div class="item-row">
                    <span class="item-label">Kardex:</span>
                    <span class="item-value">${item.kardex}</span>
                </div>
                <div class="item-row">
                    <span class="item-label">Registro:</span>
                    <span class="item-value">${item.registro}</span>
                </div>
                <div class="item-row">
                    <span class="item-label">Cliente:</span>
                    <span class="item-value">${item.cliente}</span>
                </div>
                <div class="item-row monto-row">
                    <span class="item-label">Monto:</span>
                    <span class="item-monto">S/ ${item.monto.toFixed(2)}</span>
                </div>
            </div>
            <button class="btn-remove-item" onclick="eliminarItemFacturacion(${index})" title="Eliminar">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M12 4L4 12M4 4l8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
            </button>
        </div>
    `).join('');
}

function eliminarItemFacturacion(index) {
    facturacionItems.splice(index, 1);
    renderFacturacionItems();
}

function limpiarFacturacion() {
    if (facturacionItems.length === 0) return;
    
    if (confirm('¿Estás seguro de limpiar todos los registros?')) {
        facturacionItems = [];
        renderFacturacionItems();
    }
}

async function guardarFacturacionEnSheet(items) {
    const fecha = new Date().toLocaleDateString('es-PE', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
    });
    const hora = new Date().toLocaleTimeString('es-PE', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true
    });
    
    console.log('🔵 Iniciando guardarFacturacionEnSheet');
    
    try {
        console.log('📤 Guardando en FACTURACION...');
        
        const registrosFacturacion = items.map(item => ({
            kardex: item.kardex,
            fecha: fecha,
            hora: hora,
            solicitud: item.registro,
            cliente: item.cliente,
            monto: item.monto
        }));
        
        await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'addFacturacion',
                registros: registrosFacturacion
            })
        });
        
        console.log('✅ FACTURACION guardada');
        facturacionHistory.push(...registrosFacturacion.map(r => ({
            kardex: r.kardex,
            fecha: r.fecha,
            hora: r.hora
        })));
        
        await new Promise(resolve => setTimeout(resolve, 800));
        
        console.log('📤 Insertando en ORIGINAL...');
        
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const valores = new Array(headers.length).fill('');
            
            const fechaPresentadoIdx = headers.findIndex(h => 
                h.toUpperCase().includes('FECHA') && h.toUpperCase().includes('PRESENTADO')
            );
            const kardexIdx = headers.findIndex(h => h.toUpperCase().includes('KARDEX'));
            
            const solicitudIdx = headers.findIndex(h => {
                const headerUpper = h.toUpperCase().trim();
                return headerUpper === 'SOLICITUD';
            });
            
            const clienteIdx = headers.findIndex(h => h.toUpperCase().includes('CLIENTE'));
            const estadoIdx = headers.findIndex(h => h.toUpperCase() === 'ESTADO');
            const montoPresentadoIdx = headers.findIndex(h => 
                h.toUpperCase().includes('MONTO') && h.toUpperCase().includes('PRESENTADO')
            );
            
            if (fechaPresentadoIdx >= 0) valores[fechaPresentadoIdx] = fecha;
            if (kardexIdx >= 0) valores[kardexIdx] = item.kardex;
            if (solicitudIdx >= 0) valores[solicitudIdx] = item.registro;
            if (clienteIdx >= 0) valores[clienteIdx] = item.cliente;
            if (estadoIdx >= 0) valores[estadoIdx] = 'EN CALIFICACIÓN';
            if (montoPresentadoIdx >= 0) valores[montoPresentadoIdx] = item.monto.toString();
            
            await fetch(APPS_SCRIPT_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'insertAtTop',
                    sheetName: SHEET_NAME,
                    values: valores
                })
            });
            
            await new Promise(resolve => setTimeout(resolve, 500)); //800 original
        }
        
        console.log('✅ Todo guardado correctamente');
        
    } catch (error) {
        console.error('❌ Error:', error);
        throw error;
    }
}

async function enviarFacturacion() {
    if (facturacionItems.length === 0) {
        alert('No hay registros para enviar');
        return;
    }
    
    const btnEnviar = document.getElementById('btnEnviarFacturacion');
    
    try {
        const total = facturacionItems.reduce((sum, item) => sum + item.monto, 0);
        const fecha = new Date().toLocaleDateString('es-PE', { 
            day: '2-digit', 
            month: 'long', 
            year: 'numeric' 
        });
        const hora = new Date().toLocaleTimeString('es-PE', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        
        let emailBody = `Estimado/a,

Por medio de la presente, se remite la solicitud de facturación correspondiente a los siguientes registros procesados por nuestra notaría.


INFORMACIÓN GENERAL

Fecha de emisión: ${fecha}
Hora: ${hora}
Total de registros: ${facturacionItems.length}
Monto total a facturar: S/ ${total.toFixed(2)}


DETALLE DE REGISTROS

`;
        
        facturacionItems.forEach((item, index) => {
            emailBody += `Registro ${index + 1}
`;
            emailBody += `  Kardex: ${item.kardex}
`;
            emailBody += `  Número de Solicitud: ${item.registro}
`;
            emailBody += `  Cliente: ${item.cliente}
`;
            emailBody += `  Monto: S/ ${item.monto.toFixed(2)}
`;
            emailBody += `
`;
        });
        
        emailBody += `
RESUMEN FINANCIERO

Cantidad de registros: ${facturacionItems.length}
Monto total: S/ ${total.toFixed(2)}


Quedamos atentos a cualquier consulta o aclaración que pudiera requerir respecto a la presente solicitud.

Atentamente,
Sistema de Gestión de Registros
${new Date().getFullYear()}`;
        
        const subject = encodeURIComponent(`Solicitud de Facturación - ${facturacionItems.length} Registros - ${fecha}`);
        const body = encodeURIComponent(emailBody);
        const mailtoLink = `mailto:administracion@notariaode.com?subject=${subject}&body=${body}`;
        
        window.open(mailtoLink, '_blank');
        
        btnEnviar.disabled = true;
        btnEnviar.textContent = 'Guardando en segundo plano...';
        
        guardarFacturacionEnSheet(facturacionItems)
            .then(() => {
                console.log('✅ Datos guardados correctamente');
                
                setTimeout(() => {
                    loadData();
                }, 1500);
                
                setTimeout(() => {
                    if (confirm('✅ Facturación guardada correctamente.\n\n¿Deseas limpiar los registros de la lista?')) {
                        facturacionItems = [];
                        renderFacturacionItems();
                    }
                    
                    btnEnviar.disabled = false;
                    btnEnviar.textContent = '📧 Enviar Facturación';
                }, 2000);
            })
            .catch(error => {
                console.error('Error al guardar:', error);
                alert('Advertencia: El correo se abrió pero hubo un problema al guardar en Sheets. Error: ' + error.message);
                btnEnviar.disabled = false;
                btnEnviar.textContent = '📧 Enviar Facturación';
            });
        
    } catch (error) {
        console.error('Error:', error);
        alert('Error al enviar: ' + error.message);
        btnEnviar.disabled = false;
        btnEnviar.textContent = '📧 Enviar Facturación';
    }
    
}
console.log('✅ Sistema de Gestión de Registros cargado correctamente');
// PARTE 1 - Ver artifact anterior para el código completo
// Este archivo contiene SOLO el módulo de LIQUIDADOS para agregar al script.js existente

// ==========================================
// MÓDULO LIQUIDADOS - AGREGAR AL FINAL DE TU SCRIPT.JS
// ==========================================

// ==========================================
// FUNCIONES PARA CARGAR LIQUIDADOS
// ==========================================

// ==========================================
// REEMPLAZAR EN TU SCRIPT.JS
// Busca la función loadLiquidadosData() y reemplázala con esta
// ==========================================

async function loadLiquidadosData() {
    try {
        console.log('🔵 Cargando LIQUIDADOS desde Google Sheets...');
        
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/LIQUIDADOS?key=${API_KEY}`;
        console.log('📡 URL:', url);
        
        const response = await fetch(url);
        
        if (!response.ok) {
            const errorData = await response.json();
            console.error('❌ Error de API:', errorData);
            throw new Error(errorData.error?.message || 'Error al cargar LIQUIDADOS');
        }

        const data = await response.json();
        console.log('📦 Datos recibidos:', data);
        
        if (!data.values || data.values.length === 0) {
            throw new Error('La hoja LIQUIDADOS está vacía o no tiene encabezados');
        }

        // ✅ ASIGNAR HEADERS (primera fila)
        liquidadosHeaders = data.values[0];
        console.log('✅ Headers asignados:', liquidadosHeaders);
        
        // ✅ ASIGNAR DATOS (desde la fila 2)
        liquidadosData = data.values.slice(1)
            .filter(row => row && row.length > 0 && row.some(cell => cell && String(cell).trim()))
            .map((row, index) => ({
                rowNumber: index + 2,
                values: row
            }));
        
        console.log('✅ Registros cargados:', liquidadosData.length);
        
        filteredLiquidados = [...liquidadosData];
        renderLiquidadosTable();
        
    } catch (error) {
        console.error('❌ Error completo:', error);
        alert('Error al cargar LIQUIDADOS:\n\n' + error.message);
        
        // Cerrar modal si está abierto
        const liquidadosModal = document.getElementById('liquidadosModal');
        if (liquidadosModal) {
            liquidadosModal.classList.remove('active');
        }
        document.body.style.overflow = '';
    }
}

// Función auxiliar para crear la hoja LIQUIDADOS si no existe
async function crearHojaLiquidados() {
    try {
        await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'createLiquidadosSheet'
            })
        });
        
        console.log('✅ Hoja LIQUIDADOS creada');
        await new Promise(resolve => setTimeout(resolve, 2000)); // Esperar 2 segundos
        
    } catch (error) {
        console.error('Error al crear hoja LIQUIDADOS:', error);
    }
}

// ==========================================
// MODAL DE LIQUIDADOS
// ==========================================

function openLiquidadosModal() {
    // Cerrar otros modales
    elements.modal.classList.remove('active');
    elements.reportsModal.classList.remove('active');
    elements.deleteModal.classList.remove('active');
    const facturacionModal = document.getElementById('facturacionModal');
    if (facturacionModal) {
        facturacionModal.classList.remove('active');
    }
    
    const liquidadosModal = document.getElementById('liquidadosModal');
    liquidadosModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    // Cargar datos
    const liquidadosLoading = document.getElementById('liquidadosLoading');
    const liquidadosTableSection = document.getElementById('liquidadosTableSection');
    
    liquidadosLoading.style.display = 'flex';
    liquidadosTableSection.style.display = 'none';
    
    loadLiquidadosData().then(() => {
        liquidadosLoading.style.display = 'none';
        liquidadosTableSection.style.display = 'block';
    });
}

function closeLiquidadosModal() {
    const liquidadosModal = document.getElementById('liquidadosModal');
    liquidadosModal.classList.remove('active');
    document.body.style.overflow = '';
    
    // Limpiar búsqueda
    const searchLiquidados = document.getElementById('searchLiquidados');
    if (searchLiquidados) {
        searchLiquidados.value = '';
    }
}

// ==========================================
// RENDERIZAR TABLA DE LIQUIDADOS
// ==========================================

function renderLiquidadosTable() {
    const tableHead = document.getElementById('liquidadosTableHead');
    const tableBody = document.getElementById('liquidadosTableBody');
    const emptyState = document.getElementById('liquidadosEmptyState');
    const tableContainer = document.querySelector('#liquidadosTableSection .table-wrapper-full');
    
    if (filteredLiquidados.length === 0) {
        if (tableContainer) tableContainer.style.display = 'none';
        if (emptyState) emptyState.style.display = 'flex';
        return;
    }
    
    if (tableContainer) tableContainer.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';
    
    tableHead.innerHTML = `
        <tr>
            ${liquidadosHeaders.map(header => `<th>${header}</th>`).join('')}
            <th>Acciones</th>
        </tr>
    `;
    
    tableBody.innerHTML = filteredLiquidados.map((row) => {
        const originalIndex = liquidadosData.findIndex(r => r.rowNumber === row.rowNumber);
        
        return `
        <tr>
            ${row.values.map((value, idx) => {
                const headerName = (liquidadosHeaders[idx] || '').toUpperCase();
                
                // ✅ COLUMNA DE FECHA DE VENCIMIENTO - Con indicador de días
                if (headerName.includes('VENCIMIENTO')) {
                    const diasRestantes = calcularDiasRestantes(value);
                    let colorClass = '';
                    let diasText = '';
                    let badgeHTML = '';
                    
                    if (diasRestantes !== null) {
                        if (diasRestantes < 0) {
                            colorClass = 'vencido';
                            diasText = `<small style="color: #dc2626; font-weight: 600; display: block; margin-top: 4px;">⚠️ Vencido hace ${Math.abs(diasRestantes)} días</small>`;
                            badgeHTML = `<span class="badge-vencido">VENCIDO</span>`;
                        } else if (diasRestantes <= 3) {
                            colorClass = 'urgente';
                            diasText = `<small style="color: #dc2626; font-weight: 600; display: block; margin-top: 4px;">🔴 Vence en ${diasRestantes} días</small>`;
                            badgeHTML = `<span class="badge-urgente">URGENTE</span>`;
                        } else if (diasRestantes <= 7) {
                            colorClass = 'proximo';
                            diasText = `<small style="color: #f59e0b; font-weight: 600; display: block; margin-top: 4px;">🟡 Vence en ${diasRestantes} días</small>`;
                            badgeHTML = `<span class="badge-proximo">PRÓXIMO</span>`;
                        } else {
                            diasText = `<small style="color: #10b981; font-weight: 500; display: block; margin-top: 4px;">🟢 ${diasRestantes} días</small>`;
                        }
                    }
                    
                    return `<td class="${colorClass}" title="${value || ''}">${badgeHTML}<div>${value || ''}</div>${diasText}</td>`;
                }
                
                // ✅ COLUMNA DE COMENTARIO - Mostrar notificaciones
                if (headerName.includes('COMENTARIO')) {
                    const notificaciones = extraerNotificacionesDelComentario(value);
                    
                    if (notificaciones.length > 0) {
                        const notifHTML = notificaciones.map(notif => `
                            <div class="notificacion-item">
                                <div class="notif-badge">📧 Notificado (${notif.dias} días)</div>
                                <div class="notif-fecha">${notif.fecha}</div>
                            </div>
                        `).join('');
                        
                        return `
                            <td title="${value || ''}">
                                <div class="comentario-con-notificaciones">
                                    ${notifHTML}
                                    ${value && !value.includes('se notificó') ? `<div class="comentario-texto">${value}</div>` : ''}
                                </div>
                            </td>
                        `;
                    }
                    
                    return `<td title="${value || ''}">${value || '<span style="color: #9ca3af; font-style: italic;">Sin comentarios</span>'}</td>`;
                }
                
                return `<td title="${value || ''}">${value || ''}</td>`;
            }).join('')}
            <td>
                <div class="actions">
                    <button class="btn-icon-small" onclick="editLiquidado(${originalIndex})" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M11.333 2L14 4.667M1.333 14.667h2.667L13.333 5.333a1.886 1.886 0 00-2.666-2.666L1.333 12v2.667z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="btn-icon-small delete" onclick="confirmDeleteLiquidado(${originalIndex})" title="Eliminar">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M2 4h12M5.333 4V2.667a1.333 1.333 0 011.334-1.334h2.666a1.333 1.333 0 011.334 1.334V4m2 0v9.333a1.333 1.333 0 01-1.334 1.334H4.667a1.333 1.333 0 01-1.334-1.334V4h9.334z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('');
    
    updateLiquidadosStats();
}
//termina
function calcularDiasRestantes(fechaStr) {
    if (!fechaStr) return null;
    
    let fecha;
    if (fechaStr.includes('/')) {
        const parts = fechaStr.split('/');
        if (parts.length === 3) {
            const dia = parseInt(parts[0]);
            const mes = parseInt(parts[1]) - 1;
            const año = parseInt(parts[2]);
            fecha = new Date(año, mes, dia);
        }
    } else {
        fecha = new Date(fechaStr);
    }
    
    if (!fecha || isNaN(fecha.getTime())) return null;
    
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    fecha.setHours(0, 0, 0, 0);
    
    const diffTime = fecha - hoy;
    const diasRestantes = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diasRestantes;
}

function updateLiquidadosStats() {
    const totalLiquidados = document.getElementById('totalLiquidados');
    const vencidosCount = document.getElementById('vencidosCount');
    const urgentesCount = document.getElementById('urgentesCount');
    const proximosCount = document.getElementById('proximosCount');
    
    if (!totalLiquidados) return;
    
    let vencidos = 0, urgentes = 0, proximos = 0, notificados = 0;
    
    const fechaVencIdx = liquidadosHeaders.findIndex(h => 
        h.toUpperCase().includes('VENCIMIENTO')
    );
    
    const comentarioIdx = liquidadosHeaders.findIndex(h =>
        h.toUpperCase().includes('COMENTARIO')
    );
    
    if (fechaVencIdx >= 0) {
        filteredLiquidados.forEach(row => {
            const dias = calcularDiasRestantes(row.values[fechaVencIdx]);
            if (dias !== null) {
                if (dias < 0) vencidos++;
                else if (dias <= 3) urgentes++;
                else if (dias <= 7) proximos++;
            }
            
            // Contar notificados
            if (comentarioIdx >= 0) {
                const comentario = row.values[comentarioIdx] || '';
                if (comentario.includes('se notificó')) {
                    notificados++;
                }
            }
        });
    }
    
    totalLiquidados.textContent = filteredLiquidados.length;
    if (vencidosCount) vencidosCount.textContent = vencidos;
    if (urgentesCount) urgentesCount.textContent = urgentes;
    if (proximosCount) proximosCount.textContent = proximos;
    
    // Mostrar contador de notificados si existe
    const notificadosCount = document.getElementById('notificadosCount');
    if (notificadosCount) {
        notificadosCount.textContent = notificados;
    }
}

// ==========================================
// BUSCAR EN LIQUIDADOS
// ==========================================

function searchLiquidados(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    
    if (!searchTerm) {
        filteredLiquidados = [...liquidadosData];
    } else {
        filteredLiquidados = liquidadosData.filter(row => {
            return row.values.some(value => 
                String(value).toLowerCase().includes(searchTerm)
            );
        });
    }
    
    renderLiquidadosTable();
}

// ==========================================
// AGREGAR/EDITAR LIQUIDADO
// ==========================================
async function openLiquidadoForm(rowIndex = null) {
    editingLiquidadoRow = rowIndex;
    
    const formModal = document.getElementById('liquidadoFormModal');
    const formTitle = document.getElementById('liquidadoFormTitle');
    const formFields = document.getElementById('liquidadoFormFields');
    
    // ✅ VERIFICAR SI HAY HEADERS
    if (!liquidadosHeaders || liquidadosHeaders.length === 0) {
        console.log('⚠️ Headers vacíos, cargando desde Google Sheets...');
        
        // Mostrar loading
        formFields.innerHTML = '<div class="loading"><div class="spinner"></div><p>Cargando formulario...</p></div>';
        formModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        try {
            // ✅ URL CORRECTA - Sin parámetros extra
            const sheetRange = 'LIQUIDADOS!A1:Z1000'; // Leer primeras 1000 filas
            const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(sheetRange)}?key=${API_KEY}`;
            
            console.log('📡 Leyendo headers desde:', url);
            
            const response = await fetch(url);
            
            if (!response.ok) {
                const errorData = await response.json();
                console.error('❌ Error de API:', errorData);
                throw new Error('No se pudo conectar con Google Sheets: ' + (errorData.error?.message || 'Error desconocido'));
            }
            
            const data = await response.json();
            console.log('📦 Respuesta completa:', data);
            
            // ✅ VALIDAR QUE TENGA DATOS
            if (!data.values || !Array.isArray(data.values)) {
                console.error('❌ Estructura de datos incorrecta:', data);
                throw new Error('La respuesta de Google Sheets no contiene datos válidos');
            }
            
            if (data.values.length === 0) {
                throw new Error('La hoja LIQUIDADOS está vacía');
            }
            
            // ✅ EXTRAER HEADERS (primera fila)
            const firstRow = data.values[0];
            console.log('📋 Primera fila recibida:', firstRow);
            
            if (!firstRow || firstRow.length === 0) {
                throw new Error('La primera fila de LIQUIDADOS está vacía');
            }
            
            // ✅ ASIGNAR HEADERS GLOBALMENTE
            liquidadosHeaders = firstRow.filter(h => h && h.trim()); // Filtrar vacíos
            console.log('✅ Headers cargados:', liquidadosHeaders);
            
            // ✅ ASIGNAR DATOS (desde fila 2)
            if (data.values.length > 1) {
                liquidadosData = data.values.slice(1)
                    .filter(row => row && row.length > 0 && row.some(cell => cell && String(cell).trim()))
                    .map((row, index) => ({
                        rowNumber: index + 2,
                        values: row
                    }));
                console.log('✅ Datos cargados:', liquidadosData.length, 'registros');
            }
            
            // ✅ VERIFICAR QUE SE HAYAN CARGADO
            if (liquidadosHeaders.length === 0) {
                throw new Error('No se pudieron extraer los encabezados de la primera fila');
            }
            
        } catch (error) {
            console.error('❌ Error al cargar headers:', error);
            formFields.innerHTML = `
                <div style="padding: 20px; text-align: center;">
                    <p style="color: #dc2626; font-weight: 600; margin-bottom: 10px;">
                        ❌ Error al cargar el formulario
                    </p>
                    <p style="color: #6b7280; font-size: 14px; margin-bottom: 15px;">
                        ${error.message}
                    </p>
                    <button onclick="closeLiquidadoForm()" class="btn-secondary">
                        Cerrar
                    </button>
                </div>
            `;
            return; // ⚠️ NO cerrar modal, mostrar error
        }
    }
    
    // ✅ GENERAR FORMULARIO
    console.log('🔵 Generando formulario con headers:', liquidadosHeaders);
    
    if (rowIndex !== null && liquidadosData[rowIndex]) {
        formTitle.textContent = 'Editar Registro Liquidado';
        const row = liquidadosData[rowIndex];
        console.log('🔵 Valores recibidos:', row.values);
        formFields.innerHTML = generateLiquidadoFormFields(row.values);
    } else {
        formTitle.textContent = 'Nuevo Registro Liquidado';
        console.log('🔵 Valores recibidos: []');
        formFields.innerHTML = generateLiquidadoFormFields();
    }
    
    formModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    // Enfocar primer campo
    setTimeout(() => {
        const firstInput = formFields.querySelector('input, textarea, select');
        if (firstInput) firstInput.focus();
    }, 100);
}
function generateLiquidadoFormFields(values = []) {
    console.log('🔵 Generando formulario con headers:', liquidadosHeaders);
    console.log('🔵 Valores recibidos:', values);
    
    // ✅ VALIDACIÓN ESTRICTA
    if (!liquidadosHeaders || !Array.isArray(liquidadosHeaders) || liquidadosHeaders.length === 0) {
        console.error('❌ Headers inválidos:', liquidadosHeaders);
        return '<p style="color: red; padding: 20px;">Error: No hay encabezados disponibles</p>';
    }
    
    const html = liquidadosHeaders.map((header, i) => {
        if (!header || !header.trim()) {
            return ''; // Saltar headers vacíos
        }
        
        const headerUpper = header.toUpperCase();
        let value = values[i] || '';
        let inputType = 'text';
        let isRequired = false;
        
        // Determinar tipo de campo
        if (headerUpper.includes('FECHA')) {
            inputType = 'date';
            if (value) value = formatDateForInput(value);
            isRequired = headerUpper.includes('VENCIMIENTO');
        } else if (headerUpper.includes('MONTO')) {
            inputType = 'number';
        } else if (headerUpper.includes('CORREO')) {
            inputType = 'email';
            isRequired = true;
        } else if (headerUpper.includes('COMENTARIO')) {
            inputType = 'textarea';
        }
        
        // Campos requeridos
        if (headerUpper.includes('CLIENTE') || headerUpper.includes('RESPONSABLE') || headerUpper.includes('KARDEX')) {
            isRequired = true;
        }
        
        const isFullWidth = inputType === 'textarea' || 
                           headerUpper.includes('CLIENTE') || 
                           headerUpper.includes('TITULO') ||
                           headerUpper.includes('REGISTRO');
        
        let inputHTML = '';
        
        if (inputType === 'textarea') {
            inputHTML = `<textarea name="liq_field_${i}" rows="3" ${isRequired ? 'required' : ''}>${value}</textarea>`;
        } else if (inputType === 'number') {
            inputHTML = `<input type="number" step="0.01" name="liq_field_${i}" value="${value}" ${isRequired ? 'required' : ''}>`;
        } else {
            inputHTML = `<input type="${inputType}" name="liq_field_${i}" value="${value}" ${isRequired ? 'required' : ''}>`;
        }
        
        return `
            <div class="form-group ${isFullWidth ? 'full-width' : ''}">
                <label for="liq_field_${i}">
                    ${header}
                    ${isRequired ? '<span class="required">*</span>' : ''}
                </label>
                ${inputHTML}
            </div>
        `;
    }).filter(html => html).join(''); // Filtrar vacíos
    
    console.log('✅ HTML generado, longitud:', html.length);
    return html;
}

function closeLiquidadoForm() {
    const formModal = document.getElementById('liquidadoFormModal');
    formModal.classList.remove('active');
    document.body.style.overflow = '';  // ⭐ ASEGÚRATE QUE ESTÉ ESTA LÍNEA
    editingLiquidadoRow = null;
    document.getElementById('liquidadoForm').reset();
}

async function handleLiquidadoSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const values = liquidadosHeaders.map((header, i) => {
        let value = formData.get(`liq_field_${i}`) || '';
        
        if (header.toUpperCase().includes('FECHA') && value && value.includes('-')) {
            value = formatDateForSheet(value);
        }
        
        return value;
    });
    
    const btnSubmit = document.getElementById('btnSubmitLiquidado');
    const originalHTML = btnSubmit.innerHTML;  // ⭐ GUARDAR HTML COMPLETO
    
    try {
        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Guardando...';  // ⭐ CAMBIO SIMPLE
        
        if (editingLiquidadoRow !== null) {
            await updateLiquidado(values);
        } else {
            await addLiquidado(values);
        }
        
        closeLiquidadoForm();
        
        // Recargar datos
        const liquidadosLoading = document.getElementById('liquidadosLoading');
        const liquidadosTableSection = document.getElementById('liquidadosTableSection');
        
        if (liquidadosLoading) liquidadosLoading.style.display = 'flex';
        if (liquidadosTableSection) liquidadosTableSection.style.display = 'none';
        
        await loadLiquidadosData();
        
        if (liquidadosLoading) liquidadosLoading.style.display = 'none';
        if (liquidadosTableSection) liquidadosTableSection.style.display = 'block';
        
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = originalHTML;  // ⭐ RESTAURAR HTML
        
    } catch (error) {
        console.error('Error:', error);
        alert('Error al guardar: ' + error.message);
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = originalHTML;  // ⭐ RESTAURAR HTML
    }
}

async function addLiquidado(values) {
    await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'addLiquidado',
            values: values
        })
    });
    
    await new Promise(resolve => setTimeout(resolve, 500));
}

async function updateLiquidado(values) {
    const rowNumber = liquidadosData[editingLiquidadoRow].rowNumber;
    
    await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'updateLiquidado',
            row: rowNumber,
            values: values
        })
    });
    
    await new Promise(resolve => setTimeout(resolve, 500));
}

function editLiquidado(index) {
    openLiquidadoForm(index);
}

// ==========================================
// ELIMINAR LIQUIDADO
// ==========================================

let deleteLiquidadoIndex = null;

function confirmDeleteLiquidado(index) {
    deleteLiquidadoIndex = index;
    const deleteModal = document.getElementById('deleteLiquidadoModal');
    deleteModal.classList.add('active');
}

function closeDeleteLiquidadoModal() {
    const deleteModal = document.getElementById('deleteLiquidadoModal');
    deleteModal.classList.remove('active');
    deleteLiquidadoIndex = null;
}

async function handleDeleteLiquidado() {
    if (deleteLiquidadoIndex === null) return;
    
    const rowNumber = liquidadosData[deleteLiquidadoIndex].rowNumber;
    
    try {
        await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'deleteLiquidado',
                row: rowNumber
            })
        });
        
        closeDeleteLiquidadoModal();
        await new Promise(resolve => setTimeout(resolve, 500));
        await loadLiquidadosData();
        
    } catch (error) {
        console.error('Error:', error);
        alert('Error al eliminar: ' + error.message);
    }
}

// ==========================================
// EXPORTAR LIQUIDADOS
// ==========================================

function exportLiquidadosToExcel() {
    if (filteredLiquidados.length === 0) {
        alert('No hay datos para exportar');
        return;
    }
    
    const wsData = [liquidadosHeaders, ...filteredLiquidados.map(row => row.values)];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Liquidados');
    
    XLSX.writeFile(wb, `liquidados_${Date.now()}.xlsx`);
}

function exportLiquidadosToPDF() {
    if (filteredLiquidados.length === 0) {
        alert('No hay datos para exportar');
        return;
    }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'mm', 'a4');
    
    doc.setFontSize(16);
    doc.text('Reporte de Liquidados', 14, 15);
    
    doc.setFontSize(10);
    doc.text(`Fecha: ${new Date().toLocaleDateString('es-PE')}`, 14, 22);
    doc.text(`Total de registros: ${filteredLiquidados.length}`, 14, 28);
    
    const tableData = filteredLiquidados.map(row => row.values);
    
    doc.autoTable({
        head: [liquidadosHeaders],
        body: tableData,
        startY: 35,
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { top: 35, right: 14, bottom: 14, left: 14 }
    });
    
    doc.save(`liquidados_${Date.now()}.pdf`);
}

// ==========================================
// EVENT LISTENERS PARA LIQUIDADOS
// ==========================================

document.addEventListener('DOMContentLoaded', function() {
    // Modal principal
    const btnCloseLiquidados = document.getElementById('btnCloseLiquidados');
    if (btnCloseLiquidados) {
        btnCloseLiquidados.addEventListener('click', closeLiquidadosModal);
    }
    
    const liquidadosOverlay = document.getElementById('liquidadosOverlay');
    if (liquidadosOverlay) {
        liquidadosOverlay.addEventListener('click', closeLiquidadosModal);
    }
    
    // Botón agregar
    const btnAddLiquidado = document.getElementById('btnAddLiquidado');
    if (btnAddLiquidado) {
        btnAddLiquidado.addEventListener('click', () => openLiquidadoForm());
    }
    
    // Búsqueda
    const searchLiquidadosInput = document.getElementById('searchLiquidados');
    if (searchLiquidadosInput) {
        searchLiquidadosInput.addEventListener('input', searchLiquidados);
    }
    
    // Formulario
    const liquidadoForm = document.getElementById('liquidadoForm');
    if (liquidadoForm) {
        liquidadoForm.addEventListener('submit', handleLiquidadoSubmit);
    }
    
    const btnCloseLiquidadoForm = document.getElementById('btnCloseLiquidadoForm');
    if (btnCloseLiquidadoForm) {
        btnCloseLiquidadoForm.addEventListener('click', closeLiquidadoForm);
    }
    
    const btnCancelLiquidado = document.getElementById('btnCancelLiquidado');
    if (btnCancelLiquidado) {
        btnCancelLiquidado.addEventListener('click', closeLiquidadoForm);
    }
    
    const liquidadoFormOverlay = document.getElementById('liquidadoFormOverlay');
    if (liquidadoFormOverlay) {
        liquidadoFormOverlay.addEventListener('click', closeLiquidadoForm);
    }
    
    // Delete modal
    const btnCancelDeleteLiquidado = document.getElementById('btnCancelDeleteLiquidado');
    if (btnCancelDeleteLiquidado) {
        btnCancelDeleteLiquidado.addEventListener('click', closeDeleteLiquidadoModal);
    }
    
    const btnConfirmDeleteLiquidado = document.getElementById('btnConfirmDeleteLiquidado');
    if (btnConfirmDeleteLiquidado) {
        btnConfirmDeleteLiquidado.addEventListener('click', handleDeleteLiquidado);
    }
    
    // Exportar
    const btnExportLiquidadosExcel = document.getElementById('btnExportLiquidadosExcel');
    if (btnExportLiquidadosExcel) {
        btnExportLiquidadosExcel.addEventListener('click', exportLiquidadosToExcel);
    }
    
    const btnExportLiquidadosPDF = document.getElementById('btnExportLiquidadosPDF');
    if (btnExportLiquidadosPDF) {
        btnExportLiquidadosPDF.addEventListener('click', exportLiquidadosToPDF);
    }
    
    // Refrescar
    const btnRefreshLiquidados = document.getElementById('btnRefreshLiquidados');
    if (btnRefreshLiquidados) {
        btnRefreshLiquidados.addEventListener('click', () => {
            btnRefreshLiquidados.style.transform = 'rotate(360deg)';
            btnRefreshLiquidados.style.transition = 'transform 0.6s ease';
            setTimeout(() => {
                btnRefreshLiquidados.style.transform = '';
            }, 600);
            loadLiquidadosData();
        });
    }
});
// ==========================================
// FUNCIONES NUEVAS PARA NOTIFICACIONES
// ==========================================

function extraerNotificacionesDelComentario(comentario) {
    if (!comentario) return [];
    
    const regex = /se notificó \((\d+) días\) el ([\d\/]+ : hora [\d:]+ : [ap]m)/gi;
    const notificaciones = [];
    let match;
    
    while ((match = regex.exec(comentario)) !== null) {
        notificaciones.push({
            dias: match[1],
            fecha: match[2]
        });
    }
    
    return notificaciones;
}

// ==========================================
// AUTO-REFRESH DE LIQUIDADOS
// ==========================================

let liquidadosRefreshInterval = null;

function iniciarAutoRefreshLiquidados() {
    if (liquidadosRefreshInterval) {
        clearInterval(liquidadosRefreshInterval);
    }
    
    liquidadosRefreshInterval = setInterval(() => {
        console.log('🔄 Auto-refresh: Actualizando liquidados...');
        
        const liquidadosModal = document.getElementById('liquidadosModal');
        if (liquidadosModal && liquidadosModal.classList.contains('active')) {
            loadLiquidadosData();
        }
    }, 5 * 60 * 1000);
    
    console.log('✅ Auto-refresh activado (cada 5 minutos)');
}

// Modificar función existente openLiquidadosModal
const _originalOpenLiquidadosModal = openLiquidadosModal;
openLiquidadosModal = function() {
    _originalOpenLiquidadosModal();
    iniciarAutoRefreshLiquidados();
};

// Modificar función existente closeLiquidadosModal
const _originalCloseLiquidadosModal = closeLiquidadosModal;
closeLiquidadosModal = function() {
    if (liquidadosRefreshInterval) {
        clearInterval(liquidadosRefreshInterval);
        liquidadosRefreshInterval = null;
        console.log('⏹️ Auto-refresh detenido');
    }
    _originalCloseLiquidadosModal();
};

// ==========================================
// INDICADOR DE ÚLTIMA ACTUALIZACIÓN
// ==========================================

function mostrarUltimaActualizacion() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('es-PE', { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit'
    });
    
    const lastUpdateElement = document.getElementById('liquidadosLastUpdate');
    if (lastUpdateElement) {
        lastUpdateElement.textContent = timeStr;
    }
}

// Modificar función existente loadLiquidadosData
const _originalLoadLiquidadosData = loadLiquidadosData;
loadLiquidadosData = async function() {
    await _originalLoadLiquidadosData();
    mostrarUltimaActualizacion();
};

console.log('✅ Sistema de notificaciones LIQUIDADOS integrado');

console.log('✅ Módulo LIQUIDADOS cargado correctamente');
