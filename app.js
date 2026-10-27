/**
 * Women's Cancer Screening Program - Home Page Module
 * Implements filtering, table display, export, and detail view functionality
 */

// ==================== Supabase Record Loading ====================
const RECORDS_KEY = 'wcsp_records';
const sampleRecords = [];

// Migrate existing localStorage records to Supabase
async function migrateLocalRecords() {
    const supabaseClient = window.__supabase;
    if (!supabaseClient) return;
    
    try {
        const storedRecords = localStorage.getItem(RECORDS_KEY);
        if (!storedRecords) return;
        
        const records = JSON.parse(storedRecords);
        if (!records || records.length === 0) return;
        
        console.log(`Migrating ${records.length} records from localStorage to Supabase...`);
        
        for (const record of records) {
            const { error } = await supabaseClient
                .from('medical_surveys')
                .upsert({
                    record_id: record.id || null,
                    survey_data: record
                }, { onConflict: 'record_id', ignoreDuplicates: true });
            
            if (error) console.warn('Migration error for record', record.id, error);
        }
        
        // Keep localStorage as backup for record numbering
        console.log('Migration complete, localStorage retained as backup');
    } catch (e) {
        console.warn('Migration skipped or failed:', e);
    }
}

// Load records from Supabase
async function loadSavedRecords() {
    const supabaseClient = window.__supabase;
    
    // Try Supabase first
    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('medical_surveys')
                .select('survey_data, created_at, updated_at')
                .order('created_at', { ascending: false });
            
            if (!error && data && data.length > 0) {
                return data.map(row => {
                    const record = row.survey_data || {};
                    // Ensure id exists for display
                    if (!record.id) record.id = row.id;
                    return record;
                });
            }
        } catch (e) {
            console.warn('Supabase load failed, falling back to localStorage:', e);
        }
    }
    
    // Fallback to localStorage
    try {
        const storedRecords = localStorage.getItem(RECORDS_KEY);
        if (storedRecords) {
            const records = JSON.parse(storedRecords);
            const validRecords = records.filter(r => r && r.id && typeof r.id === 'string');
            if (validRecords.length !== records.length) {
                localStorage.setItem(RECORDS_KEY, JSON.stringify(validRecords));
            }
            return validRecords;
        }
    } catch (e) {
        console.warn('Failed to load saved records:', e);
    }
    return [];
}

// Get all records with sorting
async function getAllRecords() {
    const savedRecords = await loadSavedRecords();
    return savedRecords.sort((a, b) => {
        const dateA = a.created ? new Date(a.created) : new Date(0);
        const dateB = b.created ? new Date(b.created) : new Date(0);
        return dateB - dateA;
    });
}

// ==================== State Management ====================
let state = {
    records: [],
    filteredRecords: [],
    currentPage: 1,
    pageSize: 10,
    sortColumn: 'id',
    sortDirection: 'asc',
    filters: {
        id: '',
        type: '',
        status: '',
        facility: '',
        dateFrom: '',
        dateTo: ''
    }
};

// ==================== DOM Elements ====================
let elements = {};

// ==================== Utility Functions ====================
function formatDate(dateStr) {
    if (!dateStr) return '';
    // Parse 'YYYY-MM-DD' format as local time to avoid timezone issues
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        const year = parseInt(parts[0]);
        const month = parseInt(parts[1]) - 1; // Month is 0-indexed
        const day = parseInt(parts[2]);
        const date = new Date(year, month, day);
        const formattedYear = date.getFullYear();
        const formattedMonth = String(date.getMonth() + 1).padStart(2, '0');
        const formattedDay = String(date.getDate()).padStart(2, '0');
        return `${formattedYear}/${formattedMonth}/${formattedDay}`;
    }
    // Fallback for other date formats
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
}

function parseDate(dateStr) {
    // Parse YYYY-MM-DD format (from date input)
    if (!dateStr) return null;
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return null;
}

function formatDateForInput(dateStr) {
    // For date inputs, just return as-is (YYYY-MM-DD format)
    return dateStr || '';
}

function getTypeLabel(type) {
    const labels = {
        'cervix': 'Cervix Screening',
        'breast': 'Breast Screening',
        'both': 'Both',
        'blank': ''
    };
    return labels[type] || '';
}

function getTypeDotClass(type) {
    return `dot ${type}`;
}

// ==================== Filter Functions ====================
function applyFilters() {
    // Get selected facility (single select)
    const facilitySelect = document.getElementById('filter-facility');
    const selectedFacility = facilitySelect.value;
    
    state.filters = {
        id: document.getElementById('filter-id').value.toLowerCase(),
        type: document.getElementById('filter-type').value,
        status: document.getElementById('filter-status').value,
        facility: selectedFacility,
        dateFrom: formatDateForInput(document.getElementById('filter-date-from').value),
        dateTo: formatDateForInput(document.getElementById('filter-date-to').value)
    };

    state.filteredRecords = state.records.filter(record => {
        // ID filter
        if (state.filters.id && !record.id.toLowerCase().includes(state.filters.id)) {
            return false;
        }
        // Type filter (new logic)
        if (state.filters.type) {
            const hasCervix = hasCervixScreening(record);
            const hasBreast = hasBreastScreening(record);
            
            if (state.filters.type === 'cervix&breast') {
                // Both cervix and breast screening filled
                if (!hasCervix || !hasBreast) return false;
            } else if (state.filters.type === 'blank') {
                // No cervix and no breast screening
                if (hasCervix || hasBreast) return false;
            } else if (state.filters.type === 'cervix') {
                // Cervix screening only
                if (!hasCervix || hasBreast) return false;
            } else if (state.filters.type === 'breast') {
                // Breast screening only
                if (!hasBreast || hasCervix) return false;
            }
        }
        // Status filter
        if (state.filters.status && record.status !== state.filters.status) {
            return false;
        }
        // Facility filter (single select)
        if (state.filters.facility) {
            if (record.hospital !== state.filters.facility) {
                return false;
            }
        }
        // Date range filter (compare in YYYY-MM-DD format)
        const recordDate = record.created;
        if (state.filters.dateFrom && recordDate < state.filters.dateFrom) {
            return false;
        }
        if (state.filters.dateTo && recordDate > state.filters.dateTo) {
            return false;
        }
        return true;
    });

    state.currentPage = 1;
    renderTable();
    showToast('Filters applied successfully', 'success');
}

// Helper: Check if record has cervix screening data
function hasCervixScreening(record) {
    if (!record.formData) return false;
    const fd = record.formData;
    return !!(fd.cervixHistory && fd.cervixHistory.isFirstScreening !== undefined) ||
           !!(fd.pastScreening && fd.pastScreening.methods && fd.pastScreening.methods.length > 0) ||
           !!(fd.hpvScreening && fd.hpvScreening.status) ||
           !!(fd.via && fd.via.performed) ||
           !!(fd.cervixBiopsy && fd.cervixBiopsy.performed);
}

// Helper: Check if record has breast screening data
function hasBreastScreening(record) {
    if (!record.formData) return false;
    const fd = record.formData;
    return !!(fd.breastScreening && fd.breastScreening.cbeExam) ||
           !!(fd.breastUltrasound && fd.breastUltrasound.performed) ||
           !!(fd.breastBiopsy && fd.breastBiopsy.performed);
}

function resetFilters() {
    document.getElementById('filter-id').value = '';
    document.getElementById('filter-type').value = '';
    document.getElementById('filter-status').value = '';
    document.getElementById('filter-facility').value = '';
    document.getElementById('filter-date-from').value = '';
    document.getElementById('filter-date-to').value = '';

    state.filters = {
        id: '',
        type: '',
        status: '',
        facility: '',
        dateFrom: '',
        dateTo: ''
    };

    state.filteredRecords = [...state.records];
    state.currentPage = 1;
    renderTable();
    showToast('Filters have been reset', 'success');
}

// Load organization data from localStorage (same as settings module)
function loadOrganization() {
    try {
        const org = localStorage.getItem('wcsp_organization');
        if (org) {
            return JSON.parse(org);
        }
    } catch (e) {
        console.warn('Failed to load organization data:', e);
    }
    return { countries: [] };
}

// Get facility display name by ID
function getFacilityName(facilityId) {
    if (!facilityId) return '';
    const orgData = loadOrganization();
    for (const country of orgData.countries) {
        if (country.status === 'active') {
            for (const region of country.regions) {
                if (region.status === 'active') {
                    for (const facility of region.facilities) {
                        if (facility.id === facilityId && facility.status === 'active') {
                            return `${facility.name} (${region.name}, ${country.name})`;
                        }
                    }
                }
            }
        }
    }
    return facilityId; // fallback to ID if not found
}

// Get country display name by code
function getCountryName(countryCode) {
    if (!countryCode) return '';
    const orgData = loadOrganization();
    for (const country of orgData.countries) {
        if (country.status === 'active' && (country.code === countryCode || country.id === countryCode)) {
            return country.name;
        }
    }
    return countryCode; // fallback to code if not found
}

// Load filter options for facility dropdown
function loadFilterOptions() {
    const orgData = loadOrganization();
    const facilitySelect = document.getElementById('filter-facility');
    
    if (!facilitySelect) return;
    
    // Clear existing options (keep the default "All Facilities" option)
    facilitySelect.innerHTML = '<option value="">All Facilities</option>';
    
    // Collect all active facilities from all countries
    const facilityMap = new Map();
    
    orgData.countries.forEach(country => {
        if (country.status === 'active') {
            country.regions.forEach(region => {
                if (region.status === 'active') {
                    region.facilities.forEach(facility => {
                        if (facility.status === 'active') {
                            const displayName = `${facility.name} (${region.name}, ${country.name})`;
                            facilityMap.set(facility.id, displayName);
                        }
                    });
                }
            });
        }
    });
    
    // Add facilities to dropdown
    facilityMap.forEach((displayName, facilityId) => {
        const option = document.createElement('option');
        option.value = facilityId;  // Use facilityId as value for correct filtering
        option.textContent = displayName;
        facilitySelect.appendChild(option);
    });
}


function toggleFilter() {
    elements.filterSection.classList.toggle('collapsed');
}

// ==================== Table Functions ====================
function sortTable(column, initialDirection = null) {
    const headers = document.querySelectorAll('.records-table th.sortable');
    headers.forEach(h => h.classList.remove('sorted', 'desc'));

    if (state.sortColumn === column && initialDirection === null) {
        // Toggle direction only if not specifying initial direction
        state.sortDirection = state.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        state.sortColumn = column;
        // Use initial direction if provided, otherwise default to ascending
        state.sortDirection = initialDirection || 'asc';
    }

    const sortedHeader = document.querySelector(`th[data-sort="${column}"]`);
    sortedHeader.classList.add('sorted');
    if (state.sortDirection === 'desc') {
        sortedHeader.classList.add('desc');
    }

    state.filteredRecords.sort((a, b) => {
        let valA = a[column];
        let valB = b[column];

        if (typeof valA === 'string') {
            valA = valA.toLowerCase();
            valB = valB.toLowerCase();
        }

        // Handle date sorting for 'updated' and 'created' columns
        if (column === 'updated' || column === 'created') {
            valA = valA ? new Date(valA).getTime() : 0;
            valB = valB ? new Date(valB).getTime() : 0;
        }

        if (valA < valB) return state.sortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return state.sortDirection === 'asc' ? 1 : -1;
        return 0;
    });

    renderTable();
}

function searchTable(query) {
    query = query.toLowerCase();
    state.filteredRecords = state.records.filter(record => {
        return Object.values(record).some(val =>
            String(val).toLowerCase().includes(query)
        );
    });
    state.currentPage = 1;
    renderTable();
}

function renderTable() {
    const start = (state.currentPage - 1) * state.pageSize;
    const end = start + state.pageSize;
    const pageRecords = state.filteredRecords.slice(start, end);

    elements.recordCount.textContent = state.filteredRecords.length;
    elements.totalCount.textContent = state.records.length;

    const totalPages = Math.ceil(state.filteredRecords.length / state.pageSize);
    elements.currentPage.textContent = state.currentPage;
    elements.totalPages.textContent = totalPages || 1;

    elements.prevPage.disabled = state.currentPage === 1;
    elements.nextPage.disabled = state.currentPage >= totalPages;

    if (pageRecords.length === 0) {
        elements.tableBody.innerHTML = `
            <tr>
                <td colspan="8">
                    <div class="empty-state">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
                        </svg>
                        <h3>No Records Found</h3>
                        <p>Try adjusting your filters or search terms</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    elements.tableBody.innerHTML = pageRecords.map(record => `
        <tr data-id="${record.id}">
            <td><span class="record-id">${record.id}</span></td>
            <td>
                <span class="type-badge">
                    <span class="${getTypeDotClass(record.type)}"></span>
                    ${getTypeLabel(record.type)}
                </span>
            </td>
            <td><span class="status-badge ${record.status}">${record.status.replace('-', ' ')}</span></td>
            <td>${getFacilityName(record.hospital)}</td>
            <td>${record.name}</td>
            <td>${formatDate(record.updated)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn view" title="View Details" onclick="viewRecord('${record.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                            <circle cx="12" cy="12" r="3"/>
                        </svg>
                    </button>
                    <button class="action-btn edit" title="Edit" onclick="editRecord('${record.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button class="action-btn delete" title="Delete" onclick="deleteRecord('${record.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3,6 5,6 21,6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    // Add click handler for row selection
    document.querySelectorAll('.records-table tbody tr[data-id]').forEach(row => {
        row.addEventListener('click', (e) => {
            if (!e.target.closest('.action-btn')) {
                // 根据记录状态跳转到编辑或查看页面
                editRecord(row.dataset.id);
            }
        });
    });
}

function goToPage(page) {
    const totalPages = Math.ceil(state.filteredRecords.length / state.pageSize);
    if (page >= 1 && page <= totalPages) {
        state.currentPage = page;
        renderTable();
    }
}

// ==================== Modal Functions ====================
function openExportModal() {
    elements.exportModal.classList.add('active');
}

function closeExportModal() {
    elements.exportModal.classList.remove('active');
}

function openDetailModal(record) {
    // Check if record has full form data (saved from new-record page)
    let additionalInfo = '';
    if (record.formData) {
        const fd = record.formData;
        additionalInfo = `
            <div class="detail-section">
                <h4>Patient Information</h4>
                <div class="detail-grid">
                    ${fd.patient.country ? `<div class="detail-item"><span class="detail-label">Country</span><span class="detail-value">${getCountryName(fd.patient.country)}</span></div>` : ''}
                    ${fd.patient.idNumber ? `<div class="detail-item"><span class="detail-label">ID Number</span><span class="detail-value">${fd.patient.idNumber}</span></div>` : ''}
                    ${fd.patient.phoneNumber ? `<div class="detail-item"><span class="detail-label">Phone</span><span class="detail-value">${fd.patient.phoneCode || ''} ${fd.patient.phoneNumber}</span></div>` : ''}
                    ${fd.address?.state ? `<div class="detail-item"><span class="detail-label">State</span><span class="detail-value">${fd.address.state}</span></div>` : ''}
                    ${fd.address?.district ? `<div class="detail-item"><span class="detail-label">District</span><span class="detail-value">${fd.address.district}</span></div>` : ''}
                </div>
            </div>
            <div class="detail-section">
                <h4>Visit Information</h4>
                <div class="detail-grid">
                    <div class="detail-item">
                        <span class="detail-label">First Visit?</span>
                        <span class="detail-value">${fd.visit.firstVisit ? 'Yes' : 'No'}</span>
                    </div>
                    ${fd.visit.visitDate ? `<div class="detail-item"><span class="detail-label">Visit Date</span><span class="detail-value">${formatDate(fd.visit.visitDate)}</span></div>` : ''}
                    ${fd.visit.visitTime ? `<div class="detail-item"><span class="detail-label">Visit Time</span><span class="detail-value">${fd.visit.visitTime}</span></div>` : ''}
                </div>
            </div>
        `;
    }
    
    elements.detailContent.innerHTML = `
        <div class="detail-grid">
            <div class="detail-item">
                <span class="detail-label">Record ID</span>
                <span class="detail-value"><strong>${record.id}</strong></span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Screening Type</span>
                <span class="detail-value">${getTypeLabel(record.type)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Status</span>
                <span class="detail-value"><span class="status-badge ${record.status}">${record.status.replace('-', ' ')}</span></span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Hospital</span>
                <span class="detail-value">${record.hospital}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Patient Name</span>
                <span class="detail-value">${record.name}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Created At</span>
                <span class="detail-value">${formatDate(record.created)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Last Updated</span>
                <span class="detail-value">${formatDate(record.updated)}</span>
            </div>
        </div>
        ${additionalInfo}
    `;
    elements.detailModal.dataset.recordId = record.id;
    elements.detailModal.classList.add('active');
}

function closeDetailModal() {
    elements.detailModal.classList.remove('active');
}

// ==================== Record Actions ====================
function viewRecord(id) {
    const record = state.records.find(r => r.id === id);
    if (record) {
        // 跳转到 new-record 页面查看详情（只读模式）
        window.location.href = `new-record.html?view=${id}`;
    }
}

function editRecord(id) {
    const record = state.records.find(r => r.id === id);
    if (!record) return;
    
    // Check status: completed = view only, in-progress = editable
    if (record.status === 'completed') {
        // 已完成记录：导航到查看页面（只读模式）
        window.location.href = `new-record.html?view=${id}`;
        return;
    }
    
    // 进行中记录：导航到编辑页面
    window.location.href = `new-record.html?edit=${id}`;
}

function deleteRecord(id) {
    const record = state.records.find(r => r.id === id);
    if (!record) return;
    
    // Show confirmation dialog
    const confirmDelete = confirm(`Are you sure you want to delete record ${record.id}?\n\nPatient: ${record.name}\nThis action cannot be undone.`);
    
    if (confirmDelete) {
        // Remove record from state
        state.records = state.records.filter(r => r.id !== id);
        
        // Update localStorage
        localStorage.setItem(RECORDS_KEY, JSON.stringify(state.records));
        
        // Refresh table
        state.filteredRecords = state.filteredRecords.filter(r => r.id !== id);
        renderTable();
        
        showToast(`Record ${record.id} has been deleted successfully`, 'success');
    }
}

function createNewRecord() {
    // Navigate to new record page
    window.location.href = 'new-record.html';
}

// ==================== Export Functions ====================

/**
 * Load organization data and build lookup maps for ID-to-Name resolution.
 */
function getOrgLookups() {
    const lookups = { facility: {}, region: {}, country: {} };
    try {
        const stored = localStorage.getItem('wcsp_organization');
        if (!stored) return lookups;
        const org = JSON.parse(stored);
        (org.countries || []).forEach(c => {
            lookups.country[c.id] = c.name;
            (c.regions || []).forEach(r => {
                lookups.region[r.id] = r.name;
                (r.facilities || []).forEach(f => {
                    lookups.facility[f.id] = f.name;
                });
            });
        });
    } catch (e) { console.warn('Failed to load org data for export:', e); }
    return lookups;
}

/**
 * Section-to-field mapping for comprehensive CSV export.
 * Each section defines what fields to extract from a record and their column headers.
 */
const EXPORT_SECTIONS = {
    summary: {
        label: 'Summary',
        extract: (record) => ({
            'Record ID': record.id || '',
            'Screening Type': getTypeLabel(record.type || record.screeningType || ''),
            'Status': (record.status || '').replace('-', ' '),
            'Hospital': record.hospital || '',
            'Patient Name': record.name || '',
            'Created At': formatDate(record.created),
            'Last Updated': formatDate(record.updated)
        })
    },
    patient: {
        label: 'Patient Info',
        extract: (record) => {
            const p = record.formData?.patient || {};
            const lookups = getOrgLookups();
            const facilityName = lookups.facility[p.healthFacility] || p.healthFacility || '';
            return {
                'Patient - Record Number': p.recordNumber || '',
                'Patient - Country': lookups.country[p.country] || p.country || '',
                'Patient - Family Name': p.familyName || '',
                'Patient - Given Name': p.givenName || '',
                'Patient - Gender': p.gender || '',
                'Patient - Phone Code': p.phoneCode || '',
                'Patient - Phone Number': p.phoneNumber || '',
                'Patient - ID Number': p.idNumber || '',
                'Patient - Health Facility': facilityName,
                'Patient - Contact Name': p.contactName || '',
                'Patient - Contact Code': p.contactCode || '',
                'Patient - Contact Number': p.contactNumber || ''
            };
        }
    },
    address: {
        label: 'Address',
        extract: (record) => {
            const a = record.formData?.address || {};
            const lookups = getOrgLookups();
            return {
                'Address - State': lookups.region[a.state] || a.state || '',
                'Address - District': a.district || '',
                'Address - Town': a.town || ''
            };
        }
    },
    visit: {
        label: 'Visit',
        extract: (record) => {
            const v = record.formData?.visit || {};
            return {
                'Visit - Date': v.visitDate || '',
                'Visit - Time': v.visitTime || '',
                'Visit - First Visit': v.firstVisit === undefined ? '' : (v.firstVisit ? 'Yes' : 'No')
            };
        }
    },
    medical: {
        label: 'Medical Status',
        extract: (record) => {
            const m = record.formData?.medicalStatus || {};
            return {
                'Medical - Pregnant': m.pregnant === undefined ? '' : (m.pregnant ? 'Yes' : 'No'),
                'Medical - Breastfeeding': m.breastfeeding === undefined ? '' : (m.breastfeeding ? 'Yes' : 'No'),
                'Medical - HIV Status': m.hivStatus || '',
                'Medical - HIV Result Date': m.hivResultDate || ''
            };
        }
    },
    cervix: {
        label: 'Cervix Screening',
        extract: (record) => {
            const fd = record.formData || {};
            const out = {};

            // Cervix History
            const ch = fd.cervixHistory || {};
            out['Cervix - Family History'] = ch.familyHistory === undefined ? '' : (ch.familyHistory ? 'Yes' : 'No');
            out['Cervix - First Screening'] = ch.isFirstScreening === undefined ? '' : (ch.isFirstScreening ? 'Yes' : 'No');

            // Past Screening
            const ps = fd.pastScreening || {};
            out['Cervix - Past Screening Methods'] = (ps.methods || []).join('; ');
            out['Cervix - Past Screening Result'] = ps.result || '';

            // Treatment
            const tr = fd.treatment || {};
            out['Cervix - Treatment Performed'] = tr.performed === undefined ? '' : (tr.performed ? 'Yes' : 'No');
            out['Cervix - Treatment Types'] = (tr.types || []).join('; ');
            out['Cervix - Last Screening Date'] = tr.lastScreeningDate || '';
            out['Cervix - Last Treatment Date'] = tr.lastTreatmentDate || '';

            // HPV Screening
            const hpv = fd.hpvScreening || {};
            out['HPV - Sample Date'] = hpv.sampleDate || '';
            out['HPV - Result Date'] = hpv.resultDate || '';
            out['HPV - Sampling Methods'] = (hpv.samplingMethods || []).join('; ');
            out['HPV - Clinical Info'] = hpv.clinicalInfo || '';
            out['HPV - Status'] = hpv.status || '';
            out['HPV - Positive Types'] = (hpv.positiveTypes || []).join('; ');
            out['HPV - Positive Type Other'] = hpv.positiveTypeOther || '';

            // HPV Follow-Up Calls (call1, call2, call3)
            for (let i = 1; i <= 3; i++) {
                const prefix = 'HPV - Call' + i;
                out[prefix + ' Date'] = hpv['call' + i + 'Date'] || '';
                out[prefix + ' Status'] = hpv['call' + i + 'Status'] || '';
                out[prefix + ' Appointment Date'] = hpv['call' + i + 'AppointmentDate'] || '';
            }

            // VIA
            const via = fd.via || {};
            out['VIA - Performed'] = via.performed === undefined ? '' : (via.performed ? 'Yes' : 'No');
            out['VIA - Visit Date'] = via.visitDate || '';
            out['VIA - Perform Date'] = via.performDate || '';
            out['VIA - Type'] = via.type || '';
            out['VIA - Result Date'] = via.resultDate || '';
            out['VIA - Result'] = via.result || '';
            out['VIA - Transformation Zone'] = via.transformationZone || '';
            out['VIA - Image Taken'] = via.imageTaken === undefined ? '' : (via.imageTaken ? 'Yes' : 'No');

            // Prevent Treatment
            const pt = fd.preventTreatment || {};
            out['Prevent Treatment - Performed'] = pt.performed === undefined ? '' : (pt.performed ? 'Yes' : 'No');
            out['Prevent Treatment - Date'] = pt.date || '';
            out['Prevent Treatment - Type'] = pt.type || '';

            // Cervix Biopsy
            const cb = fd.cervixBiopsy || {};
            out['Cervix Biopsy - Performed'] = cb.performed === undefined ? '' : (cb.performed ? 'Yes' : 'No');
            out['Cervix Biopsy - Date'] = cb.date || '';
            out['Cervix Biopsy - Result'] = cb.result || '';
            out['Cervix Biopsy - Abnormal Detail'] = cb.resultAbnormalDetail || '';
            out['Cervix Biopsy - Confirmed Cancer'] = cb.confirmedCervicalCancer ? 'Yes' : '';

            // Cervix Disposition
            const cd = fd.cervixDisposition || {};
            out['Cervix Disposition - Disposition'] = cd.disposition || '';
            out['Cervix Disposition - Referred To'] = cd.referredTo || '';
            out['Cervix Disposition - Referral Reason'] = cd.referralReason || '';
            out['Cervix Disposition - Referral Reason Other'] = cd.referralReasonOther || '';
            out['Cervix Disposition - Next Visit Date'] = cd.nextVisitDate || '';

            return out;
        }
    },
    breast: {
        label: 'Breast Screening',
        extract: (record) => {
            const fd = record.formData || {};
            const out = {};

            // Breast Screening / CBE
            const bs = fd.breastScreening || {};
            out['Breast - Family History'] = bs.familyHistory === undefined ? '' : (bs.familyHistory ? 'Yes' : 'No');
            out['Breast - CBE Exam'] = bs.cbeExam || '';
            out['Breast - Abnormal Findings'] = (bs.abnormalFindings || []).join('; ');
            out['Breast - Abnormal Detail'] = bs.abnormalDetail || '';
            out['Breast - Nipple Retraction Detail'] = bs.nippleRetractionDetail || '';
            out['Breast - Nipple Discharge'] = bs.nippleDischarge || '';
            out['Breast - Nipple Discharge Other'] = bs.nippleDischargeOther || '';
            out['Breast - Skin Changes Type'] = bs.skinChangesType || '';
            out['Breast - Lymph Cervical'] = bs.lymphCervical || '';
            out['Breast - Lymph Supraclavicular'] = bs.lymphSupraclavicular || '';
            out['Breast - Lymph Infraclavicular'] = bs.lymphInfraclavicular || '';
            out['Breast - Lymph Axillary'] = bs.lymphAxillary || '';
            out['Breast - Diagnosis'] = (bs.diagnosis || []).join('; ');
            out['Breast - Management'] = (bs.management || []).join('; ');

            // Mass 1-3
            for (let i = 1; i <= 3; i++) {
                const mass = bs['mass' + i] || {};
                out['Breast - Mass' + i + ' Location'] = mass.location || '';
                out['Breast - Mass' + i + ' Clock Face'] = mass.clockFace || '';
                out['Breast - Mass' + i + ' Distance'] = mass.distance || '';
                out['Breast - Mass' + i + ' Size'] = mass.size || '';
                out['Breast - Mass' + i + ' X'] = mass.x || '';
            }

            // Breast Ultrasound
            const us = fd.breastUltrasound || {};
            out['Breast US - Performed'] = us.performed === undefined ? '' : (us.performed ? 'Yes' : 'No');
            out['Breast US - Date'] = us.date || '';
            out['Breast US - Diagnosis'] = (us.diagnosis || []).join('; ');
            out['Breast US - Diagnosis Other'] = us.diagnosisOther || '';
            out['Breast US - Mass Select'] = (us.massSelect || []).join('; ');
            out['Breast US - Max Cortical Thickness'] = us.maxCorticalThickness || '';

            // Breast Biopsy
            const bb = fd.breastBiopsy || {};
            out['Breast Biopsy - Performed'] = bb.performed === undefined ? '' : (bb.performed ? 'Yes' : 'No');
            out['Breast Biopsy - Date'] = bb.date || '';
            out['Breast Biopsy - Result'] = bb.result || '';
            out['Breast Biopsy - Abnormal Detail'] = bb.resultAbnormalDetail || '';
            out['Breast Biopsy - Confirmed Cancer'] = bb.confirmedCancer ? 'Yes' : '';

            // Breast Disposition
            const bd = fd.breastDisposition || {};
            out['Breast Disposition - Disposition'] = bd.disposition || '';
            out['Breast Disposition - Referred To'] = bd.referredTo || '';
            out['Breast Disposition - Referral Reason'] = bd.referralReason || '';
            out['Breast Disposition - Referral Reason Other'] = bd.referralReasonOther || '';
            out['Breast Disposition - Next Visit Date'] = bd.nextVisitDate || '';

            return out;
        }
    },
    'cancer-followup': {
        label: 'Cancer Follow-Up',
        extract: (record) => {
            const cf = record.formData?.cancerFollowUp || {};
            const out = {};

            out['Cancer Follow-Up - Consultation Date'] = cf.consultationDate || '';
            out['Cancer Follow-Up - Diagnosis Date'] = cf.diagnosisDate || '';
            out['Cancer Follow-Up - Site Cervix'] = cf.cancerSite?.cervix ? 'Yes' : '';
            out['Cancer Follow-Up - Site Breast'] = cf.cancerSite?.breast ? 'Yes' : '';

            const cc = cf.cervicalCancer || {};
            out['Cervical Cancer - Diagnosis'] = cc.diagnosis || '';
            out['Cervical Cancer - Treatment Start Date'] = cc.treatmentStartDate || '';
            out['Cervical Cancer - Treatment Types'] = (cc.treatmentTypes || []).join('; ');
            out['Cervical Cancer - Treatment Other'] = cc.treatmentOther || '';

            const bc = cf.breastCancer || {};
            out['Breast Cancer - Diagnosis'] = bc.diagnosis || '';
            out['Breast Cancer - Treatment Start Date'] = bc.treatmentStartDate || '';
            out['Breast Cancer - Treatment Types'] = (bc.treatmentTypes || []).join('; ');
            out['Breast Cancer - Treatment Other'] = bc.treatmentOther || '';

            return out;
        }
    }
};

function flattenRecord(record, sections) {
    let flat = {};
    sections.forEach(sectionKey => {
        const section = EXPORT_SECTIONS[sectionKey];
        if (section) {
            Object.assign(flat, section.extract(record));
        }
    });
    return flat;
}

function exportRecords() {
    const format = document.querySelector('input[name="export-format"]:checked').value;
    const range = document.querySelector('input[name="export-range"]:checked').value;
    const encoding = document.querySelector('input[name="export-encoding"]:checked')?.value || 'utf-8';
    const sections = Array.from(document.querySelectorAll('#export-columns input:checked')).map(cb => cb.value);

    let dataToExport = state.filteredRecords;
    if (range === 'current') {
        const start = (state.currentPage - 1) * state.pageSize;
        dataToExport = state.filteredRecords.slice(start, start + state.pageSize);
    } else if (range === 'all') {
        dataToExport = state.records;
    }

    if (format === 'csv') {
        exportToCSV(dataToExport, sections, encoding);
    } else if (format === 'excel') {
        exportToExcel(dataToExport, sections, encoding);
    } else if (format === 'pdf') {
        exportToPDF(dataToExport, sections);
    }

    closeExportModal();
}

function exportToCSV(data, sections, encoding) {
    if (sections.length === 0) {
        showToast('Please select at least one section to export', 'error');
        return;
    }

    // Get header order from first record to ensure consistency
    let headers = [];
    const firstFlat = data.length > 0 ? flattenRecord(data[0], sections) : {};
    headers = Object.keys(firstFlat);

    const rows = data.map(record => {
        const flat = flattenRecord(record, sections);
        return headers.map(h => {
            let val = flat[h] !== undefined ? flat[h] : '';
            // Escape CSV values properly
            if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
                val = '"' + val.replace(/"/g, '""') + '"';
            }
            return val;
        });
    });

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.join(','))
    ].join('\n');

    const sectionLabels = sections.map(s => EXPORT_SECTIONS[s]?.label || s).join('_');
    downloadFile(csvContent, `records_${sectionLabels}.csv`, 'text/csv', encoding);
    showToast(`Exported ${data.length} records (${sections.length} sections) to CSV (${encoding})`, 'success');
}

function exportToExcel(data, columns, encoding) {
    // For simplicity, we'll export as CSV with .xlsx extension
    // In a real application, you'd use a library like xlsx
    exportToCSV(data, columns, encoding);
    showToast(`Exported ${data.length} records to Excel format (${encoding})`, 'success');
}

function exportToPDF(data, columns) {
    // For simplicity, we'll show a message
    // In a real application, you'd use a library like jsPDF
    showToast(`PDF export for ${data.length} records - feature coming soon`, 'warning');
}

/**
 * Encode string content with the specified encoding and add BOM where appropriate.
 * Falls back gracefully if the requested encoding is not supported by the browser.
 */
function encodeContent(content, encoding) {
    // BOM bytes for each encoding
    const BOMS = {
        'utf-8':       [0xEF, 0xBB, 0xBF],    // UTF-8 BOM
        'gb18030':     null,                     // GB18030 no standard BOM
        'iso-8859-1':  null                      // Latin-1 no BOM
    };

    try {
        const encoder = new TextEncoder(encoding, { NONSTANDARD_allowLegacyEncoding: true });
        const encoded = encoder.encode(content);
        const bom = BOMS[encoding];
        
        if (bom) {
            const bomBytes = new Uint8Array(bom);
            const combined = new Uint8Array(bomBytes.length + encoded.length);
            combined.set(bomBytes);
            combined.set(encoded, bomBytes.length);
            return combined;
        }
        return encoded;
    } catch (e) {
        console.warn('Encoding not supported, falling back to UTF-8 with BOM:', encoding, e);
        // Fallback to UTF-8 with BOM
        const encoder = new TextEncoder();
        const encoded = encoder.encode(content);
        const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
        const combined = new Uint8Array(bom.length + encoded.length);
        combined.set(bom);
        combined.set(encoded, bom.length);
        return combined;
    }
}

function downloadFile(content, filename, mimeType, encoding) {
    encoding = encoding || 'utf-8';
    
    // Build mime type with charset
    const fullMime = `${mimeType};charset=${encoding}`;
    
    // Encode content with BOM support
    const encodedData = encodeContent(content, encoding);
    
    const blob = new Blob([encodedData], { type: fullMime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ==================== Toast Functions ====================
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>',
        error: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        warning: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        info: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    toast.innerHTML = `
        <span class="toast-icon">${icons[type] || icons.info}</span>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
        </button>
    `;

    elements.toastContainer.appendChild(toast);

    // Auto remove after 5 seconds
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease-out forwards';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

// ==================== Event Listeners ====================
function initEventListeners() {
    // Filter toggle
    elements.filterToggle.addEventListener('click', toggleFilter);

    // Filter actions
    elements.btnReset.addEventListener('click', resetFilters);
    elements.btnApply.addEventListener('click', applyFilters);

    // Table sorting
    document.querySelectorAll('.records-table th.sortable').forEach(th => {
        th.addEventListener('click', () => sortTable(th.dataset.sort));
    });

    // Table search
    elements.tableSearch.addEventListener('input', (e) => searchTable(e.target.value));

    // Pagination
    elements.prevPage.addEventListener('click', () => goToPage(state.currentPage - 1));
    elements.nextPage.addEventListener('click', () => goToPage(state.currentPage + 1));

    // Export modal
    elements.btnExport.addEventListener('click', openExportModal);
    elements.closeExportModal.addEventListener('click', closeExportModal);
    elements.cancelExport.addEventListener('click', closeExportModal);
    elements.confirmExport.addEventListener('click', exportRecords);

    // Detail modal
    elements.closeDetailModal.addEventListener('click', closeDetailModal);
    elements.closeDetail.addEventListener('click', closeDetailModal);
    elements.editRecord.addEventListener('click', () => {
        const id = elements.detailModal.dataset.recordId;
        closeDetailModal();
        editRecord(id);
    });

    // Close modals on overlay click
    elements.exportModal.addEventListener('click', (e) => {
        if (e.target === elements.exportModal) closeExportModal();
    });
    elements.detailModal.addEventListener('click', (e) => {
        if (e.target === elements.detailModal) closeDetailModal();
    });

    // New record buttons
    if (elements.btnNewRecord) {
        elements.btnNewRecord.addEventListener('click', createNewRecord);
    }
    if (elements.navRecord) {
        elements.navRecord.addEventListener('click', (e) => {
            e.preventDefault();
            createNewRecord();
        });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeExportModal();
            closeDetailModal();
        }
    });
}

// ==================== Authentication Functions ====================
const AUTH_KEY = 'wcsp_auth';

function getSession() {
    try {
        const session = JSON.parse(localStorage.getItem(AUTH_KEY));
        if (session && session.expiresAt > Date.now()) {
            return session;
        }
        return null;
    } catch {
        return null;
    }
}

function clearSession() {
    localStorage.removeItem(AUTH_KEY);
}

function redirectToLogin() {
    window.location.href = 'login.html';
}

function handleLogout() {
    clearSession();
    showToast('You have been logged out', 'success');
    setTimeout(redirectToLogin, 1000);
}

function updateUserDisplay() {
    const session = getSession();
    if (session && session.user) {
        const userAvatar = document.querySelector('.user-avatar');
        if (userAvatar) {
            const initials = session.user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
            userAvatar.textContent = initials;
        }
    }
}

// ==================== Initialize ====================
document.addEventListener('DOMContentLoaded', async () => {
    // Initialize elements after DOM is ready
    elements = {
        filterToggle: document.getElementById('filter-toggle'),
        filterToggleBtn: document.getElementById('filter-toggle-btn'),
        filterBody: document.getElementById('filter-body'),
        filterSection: document.querySelector('.filter-section'),
        btnReset: document.getElementById('btn-reset'),
        btnApply: document.getElementById('btn-apply'),
        tableBody: document.getElementById('table-body'),
        tableSearch: document.getElementById('table-search'),
        recordCount: document.getElementById('record-count'),
        totalCount: document.getElementById('total-count'),
        currentPage: document.getElementById('current-page'),
        totalPages: document.getElementById('total-pages'),
        prevPage: document.getElementById('prev-page'),
        nextPage: document.getElementById('next-page'),
        btnExport: document.getElementById('btn-export'),
        btnNewRecord: document.getElementById('btn-new-record'),
        navRecord: document.getElementById('nav-record'),
        exportModal: document.getElementById('export-modal'),
        closeExportModal: document.getElementById('close-export-modal'),
        cancelExport: document.getElementById('cancel-export'),
        confirmExport: document.getElementById('confirm-export'),
        detailModal: document.getElementById('detail-modal'),
        closeDetailModal: document.getElementById('close-detail-modal'),
        closeDetail: document.getElementById('close-detail'),
        editRecord: document.getElementById('edit-record'),
        detailContent: document.getElementById('detail-content'),
        toastContainer: document.getElementById('toast-container')
    };

    // Check authentication
    const session = getSession();
    if (!session) {
        redirectToLogin();
        return;
    }

    // Migrate localStorage records to Supabase (one-time)
    await migrateLocalRecords();

    // Load saved records from Supabase
    state.records = await getAllRecords();
    state.filteredRecords = [...state.records];

    loadFilterOptions();
    initEventListeners();
    renderTable();
    // Sort by update time, newest first (descending order)
    sortTable('updated', 'desc');
    updateUserDisplay();

    // Logout button
    const logoutBtn = document.getElementById('nav-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (confirm('Are you sure you want to logout?')) {
                handleLogout();
            }
        });
    }
});
