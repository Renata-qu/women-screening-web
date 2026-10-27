/**
 * Settings Module - Organization Management (Country > Region > Facility)
 */

// AUTH_KEY is defined in auth.js (loaded first). Use it from global scope.
const ORG_KEY = 'wcsp_organization';

// Sample organization data
const sampleOrganization = {
    countries: [
        {
            id: 'CN',
            name: 'China',
            code: 'CN',
            areaCode: '86',
            status: 'active',
            regions: [
                {
                    id: 'CN-BJ',
                    name: 'Beijing',
                    status: 'active',
                    facilities: [
                        { id: 'CN-BJ-001', name: 'Beijing Women\'s Hospital', status: 'active' },
                        { id: 'CN-BJ-002', name: 'China-Japan Friendship Hospital', status: 'active' }
                    ]
                },
                {
                    id: 'CN-SH',
                    name: 'Shanghai',
                    status: 'active',
                    facilities: [
                        { id: 'CN-SH-001', name: 'Shanghai First Maternity Hospital', status: 'active' }
                    ]
                }
            ]
        },
        {
            id: 'US',
            name: 'United States',
            code: 'US',
            areaCode: '1',
            status: 'active',
            regions: [
                {
                    id: 'US-CA',
                    name: 'California',
                    status: 'active',
                    facilities: [
                        { id: 'US-CA-001', name: 'UCLA Medical Center', status: 'active' },
                        { id: 'US-CA-002', name: 'Cedars-Sinai Medical Center', status: 'inactive' }
                    ]
                }
            ]
        },
        {
            id: 'UK',
            name: 'United Kingdom',
            code: 'UK',
            areaCode: '44',
            status: 'active',
            regions: [
                {
                    id: 'UK-EN',
                    name: 'England',
                    status: 'active',
                    facilities: [
                        { id: 'UK-EN-001', name: 'Royal Marsden Hospital', status: 'active' }
                    ]
                }
            ]
        }
    ]
};


// ==================== DOM Elements ====================
// Note: Elements are retrieved in initSettings to ensure DOM is ready
let elements = {};

let orgData = { countries: [] };
let originalData = { countries: [] }; // Store original data for cancel functionality
let selectedItem = null;
let selectedType = null;
let expandedNodes = new Set();
let hasChanges = false;

// ==================== Utility Functions ====================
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
    
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease-out forwards';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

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

function updateSessionUser(updates) {
    const session = getSession();
    if (session) {
        Object.assign(session.user, updates);
        localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    }
}

function generateId() {
    return 'ID-' + Date.now().toString().slice(-6);
}

// ==================== Organization Functions ====================
function loadOrganization() {
    const stored = localStorage.getItem(ORG_KEY);
    if (stored) {
        orgData = JSON.parse(stored);
    } else {
        orgData = JSON.parse(JSON.stringify(sampleOrganization));
        saveOrganization();
    }
    // Store original data for cancel functionality
    originalData = JSON.parse(JSON.stringify(orgData));
}

function saveOrganization() {
    localStorage.setItem(ORG_KEY, JSON.stringify(orgData));
}

function markChanged() {
    hasChanges = true;
    updateChangeButtons();
}

function updateChangeButtons() {
    const saveBtn = document.getElementById('save-changes');
    const cancelBtn = document.getElementById('cancel-changes');
    if (saveBtn) saveBtn.disabled = !hasChanges;
    if (cancelBtn) cancelBtn.disabled = !hasChanges;
}

function saveChanges() {
    // Save to localStorage
    saveOrganization();
    // Update original data to current state
    originalData = JSON.parse(JSON.stringify(orgData));
    hasChanges = false;
    updateChangeButtons();
    showToast('Changes saved successfully', 'success');
}

function cancelChanges() {
    if (!hasChanges) return;
    
    // Confirm before cancelling
    if (!confirm('Are you sure you want to cancel all changes? All unsaved changes will be lost.')) {
        return;
    }
    
    // Restore original data
    orgData = JSON.parse(JSON.stringify(originalData));
    saveOrganization();
    hasChanges = false;
    updateChangeButtons();
    renderTree();
    showToast('Changes cancelled', 'info');
}

function itemMatches(query, item, type) {
    if (!query) return true;
    const q = query.toLowerCase();
    if (item.name.toLowerCase().includes(q)) return true;
    if (item.code && item.code.toLowerCase().includes(q)) return true;
    if (item.status && item.status.toLowerCase().includes(q)) return true;
    if (type === 'country' && item.areaCode && item.areaCode.toString().includes(q)) return true;
    return false;
}

function filterTree(query) {
    // Store search query globally for renderTree to use
    window.currentSearchQuery = query;
    
    // If there's a search query, expand all nodes so results are visible
    if (query) {
        orgData.countries.forEach(country => {
            expandedNodes.add(`country-${country.id}`);
            country.regions?.forEach(region => {
                expandedNodes.add(`region-${region.id}`);
            });
        });
    }
    
    renderTree();
    
    // Show search results message if search is active
    if (query) {
        const results = countSearchResults(query);
        if (results === 0) {
            showToast(`No results found for "${query}"`, 'info');
        } else {
            showToast(`Found ${results} result${results > 1 ? 's' : ''}`, 'success');
        }
    }
}

function countSearchResults(query) {
    let count = 0;
    orgData.countries.forEach(country => {
        if (itemMatches(query, country, 'country')) count++;
        country.regions?.forEach(region => {
            if (itemMatches(query, region, 'region')) count++;
            region.facilities?.forEach(facility => {
                if (itemMatches(query, facility, 'facility')) count++;
            });
        });
    });
    return count;
}

function renderTree() {
    let html = '<div class="tree-root">';
    
    orgData.countries.forEach(country => {
        const isExpanded = expandedNodes.has(`country-${country.id}`);
        const hasChildren = country.regions && country.regions.length > 0;
        const isCountryMatch = itemMatches(window.currentSearchQuery, country, 'country');
        
        // If there's a search query and this country doesn't match, skip it
        // But still check if any children might match
        let hasMatchingChildren = false;
        let hasMatchingDescendants = false;
        
        if (window.currentSearchQuery) {
            country.regions?.forEach(region => {
                if (itemMatches(window.currentSearchQuery, region, 'region')) hasMatchingChildren = true;
                region.facilities?.forEach(facility => {
                    if (itemMatches(window.currentSearchQuery, facility, 'facility')) hasMatchingChildren = true;
                });
            });
            hasMatchingDescendants = hasMatchingChildren;
        }
        
        // Skip this country and all its children if nothing matches
        if (window.currentSearchQuery && !isCountryMatch && !hasMatchingDescendants) {
            return; // Skip this iteration
        }
        
        html += `
            <div class="tree-node country-node ${window.currentSearchQuery && isCountryMatch ? 'search-match' : ''}">
                <div class="tree-item ${selectedType === 'country' && selectedItem?.id === country.id ? 'selected' : ''}" 
                     data-type="country" data-id="${country.id}" onclick="selectItem('country', '${country.id}')">
                    <button class="expand-btn ${isExpanded ? 'expanded' : ''} ${!hasChildren ? 'hidden' : ''}" 
                            onclick="toggleNode(event, 'country-${country.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="9,18 15,12 9,6"/>
                        </svg>
                    </button>
                    <span class="item-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <line x1="2" y1="12" x2="22" y2="12"/>
                            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                        </svg>
                    </span>
                    <span class="item-name">${country.name}</span>
                    <span class="item-code">${country.code}</span>
                    <span class="item-status ${country.status}">${country.status}</span>
                </div>
        `;
        
        if (country.regions && country.regions.length > 0) {
            html += `<div class="tree-children ${isExpanded ? 'expanded' : ''}" id="children-country-${country.id}">`;
            
            country.regions.forEach(region => {
                const isRegionExpanded = expandedNodes.has(`region-${region.id}`);
                const hasFacilities = region.facilities && region.facilities.length > 0;
                const isRegionMatch = itemMatches(window.currentSearchQuery, region, 'region');
                
                // Check if region has matching children
                let hasMatchingFacilities = false;
                if (window.currentSearchQuery) {
                    region.facilities?.forEach(facility => {
                        if (itemMatches(window.currentSearchQuery, facility, 'facility')) hasMatchingFacilities = true;
                    });
                }
                
                // Skip this region if it doesn't match and has no matching children
                if (window.currentSearchQuery && !isRegionMatch && !hasMatchingFacilities) {
                    return;
                }
                
                html += `
                    <div class="tree-node region-node ${window.currentSearchQuery && isRegionMatch ? 'search-match' : ''}">
                        <div class="tree-item ${selectedType === 'region' && selectedItem?.id === region.id ? 'selected' : ''}"
                             data-type="region" data-id="${region.id}" onclick="selectItem('region', '${region.id}')">
                            <button class="expand-btn ${isRegionExpanded ? 'expanded' : ''} ${!hasFacilities ? 'hidden' : ''}"
                                    onclick="toggleNode(event, 'region-${region.id}')">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="9,18 15,12 9,6"/>
                                </svg>
                            </button>
                            <span class="item-icon">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polygon points="12,2 2,7 12,12 22,7 12,2"/>
                                    <polyline points="2,17 12,22 22,17"/>
                                    <polyline points="2,12 12,17 22,12"/>
                                </svg>
                            </span>
                            <span class="item-name">${region.name}</span>
                            <span class="item-status ${region.status}">${region.status}</span>
                        </div>
                `;
                
                if (region.facilities && region.facilities.length > 0) {
                    html += `<div class="tree-children ${isRegionExpanded ? 'expanded' : ''}" id="children-region-${region.id}">`;
                    
                    region.facilities.forEach(facility => {
                        const isFacilityMatch = itemMatches(window.currentSearchQuery, facility, 'facility');
                        
                        // Skip facilities that don't match during search
                        if (window.currentSearchQuery && !isFacilityMatch) {
                            return;
                        }
                        
                        html += `
                            <div class="tree-node facility-node ${window.currentSearchQuery && isFacilityMatch ? 'search-match' : ''}">
                                <div class="tree-item ${selectedType === 'facility' && selectedItem?.id === facility.id ? 'selected' : ''}"
                                     data-type="facility" data-id="${facility.id}" onclick="selectItem('facility', '${facility.id}')">
                                    <span class="expand-btn hidden"></span>
                                    <span class="item-icon">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <path d="M3 21h18"/>
                                            <path d="M5 21V7l8-4v18"/>
                                            <path d="M19 21V11l-6-4"/>
                                            <path d="M9 9v.01"/>
                                            <path d="M9 12v.01"/>
                                            <path d="M9 15v.01"/>
                                            <path d="M9 18v.01"/>
                                        </svg>
                                    </span>
                                    <span class="item-name">${facility.name}</span>
                                    <span class="item-status ${facility.status}">${facility.status}</span>
                                </div>
                            </div>
                        `;
                    });
                    
                    html += '</div>';
                }
                
                html += '</div>';
            });
            
            html += '</div>';
        }
        
        html += '</div>';
    });
    
    html += '</div>';
    elements.treeContent.innerHTML = html;
}

function toggleNode(event, nodeId) {
    event.stopPropagation();
    const childrenEl = document.getElementById(`children-${nodeId}`);
    const btn = event.currentTarget;
    
    if (childrenEl) {
        if (expandedNodes.has(nodeId)) {
            expandedNodes.delete(nodeId);
            childrenEl.classList.remove('expanded');
            btn.classList.remove('expanded');
        } else {
            expandedNodes.add(nodeId);
            childrenEl.classList.add('expanded');
            btn.classList.add('expanded');
        }
    }
}

function selectItem(type, id) {
    selectedType = type;
    selectedItem = findItem(type, id);
    
    // Update tree selection
    document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('selected'));
    const selected = document.querySelector(`.tree-item[data-type="${type}"][data-id="${id}"]`);
    if (selected) selected.classList.add('selected');
    
    // Update add button
    updateAddButton(type);
    
    // Show detail
    showDetail(type, id);
}

function findItem(type, id) {
    if (type === 'country') {
        return orgData.countries.find(c => c.id === id);
    } else if (type === 'region') {
        for (const country of orgData.countries) {
            const region = country.regions?.find(r => r.id === id);
            if (region) return region;
        }
    } else if (type === 'facility') {
        for (const country of orgData.countries) {
            for (const region of country.regions || []) {
                const facility = region.facilities?.find(f => f.id === id);
                if (facility) return facility;
            }
        }
    }
    return null;
}

function getParentInfo(type, id) {
    if (type === 'region') {
        const country = orgData.countries.find(c => c.regions?.some(r => r.id === id));
        return country ? { type: 'country', item: country } : null;
    } else if (type === 'facility') {
        for (const country of orgData.countries) {
            const region = country.regions?.find(r => r.facilities?.some(f => f.id === id));
            if (region) return { type: 'region', item: region, country };
        }
    }
    return null;
}

function updateAddButton(type) {
    // This function is kept for backwards compatibility but buttons are always visible now
    // The individual buttons handle their own state
}

function showDetail(type, id) {
    const item = findItem(type, id);
    if (!item) return;
    
    document.querySelector('.detail-placeholder').style.display = 'none';
    elements.detailContent.style.display = 'block';
    
    const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
    const parentInfo = getParentInfo(type, id);
    
    let html = `
        <div class="detail-header">
            <h3>${typeLabel} Details</h3>
            <div class="detail-actions">
                <button class="btn btn-outline btn-small" onclick="editItem('${type}', '${id}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                    Edit
                </button>
                <button class="btn btn-danger btn-small" onclick="confirmDelete('${type}', '${id}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3,6 5,6 21,6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                    Delete
                </button>
            </div>
        </div>
        <div class="detail-info">
            <div class="info-item">
                <span class="info-label">Name</span>
                <span class="info-value">${item.name}</span>
            </div>
    `;
    
    // Only show Code for countries, not for regions or facilities
    if (type === 'country' && item.code) {
        html += `
            <div class="info-item">
                <span class="info-label">Code</span>
                <span class="info-value">${item.code}</span>
            </div>
        `;
    }
    
    // Display area code for countries
    if (type === 'country' && item.areaCode) {
        html += `
            <div class="info-item">
                <span class="info-label">Telephone Area Code</span>
                <span class="info-value">${item.areaCode}</span>
            </div>
        `;
    }
    
    if (parentInfo) {
        if (parentInfo.type === 'country') {
            html += `
                <div class="info-item">
                    <span class="info-label">Parent Country</span>
                    <span class="info-value">${parentInfo.item.name}</span>
                </div>
            `;
        } else if (parentInfo.type === 'region') {
            html += `
                <div class="info-item">
                    <span class="info-label">Parent Region (City)</span>
                    <span class="info-value">${parentInfo.item.name}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Country</span>
                    <span class="info-value">${parentInfo.country.name}</span>
                </div>
            `;
        }
    }
    
    html += `
        <div class="info-item">
            <span class="info-label">Status</span>
            <span class="info-value"><span class="status-badge ${item.status}">${item.status}</span></span>
        </div>
    `;
    
    // Add children count for country/region
    if (type === 'country' && item.regions) {
        html += `
            <div class="info-item">
                <span class="info-label">Regions (Cities)</span>
                <span class="info-value">${item.regions.length}</span>
            </div>
        `;
    } else if (type === 'region' && item.facilities) {
        html += `
            <div class="info-item">
                <span class="info-label">Facilities (Hospitals)</span>
                <span class="info-value">${item.facilities.length}</span>
            </div>
        `;
    }
    
    html += '</div>';
    
    elements.detailContent.innerHTML = html;
}

function openItemModal(type, parentId = null, editData = null) {
    const isEdit = !!editData;
    
    // Set title
    const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
    elements.itemModalTitle.textContent = isEdit ? `Edit ${typeLabel}` : `Add ${typeLabel}`;
    
    // Set form values
    document.getElementById('item-id').value = editData?.id || '';
    document.getElementById('item-type').value = type;
    document.getElementById('item-parent-id').value = parentId || '';
    document.getElementById('item-name').value = editData?.name || '';
    document.getElementById('item-code').value = editData?.code || '';
    document.getElementById('item-area-code').value = editData?.areaCode || '';
    document.getElementById('item-status').value = editData?.status || 'active';
    
    // Show/hide fields based on type
    elements.codeGroup.style.display = type === 'country' ? 'block' : 'none';
    elements.areaCodeGroup.style.display = type === 'country' ? 'block' : 'none';
    elements.regionGroup.style.display = 'none'; // static region (continent) not used
    elements.countryGroup.style.display = 'none';
    elements.parentRegionGroup.style.display = 'none';
    
    // Populate country dropdown for regions
    if (type === 'region') {
        elements.countryGroup.style.display = 'block';
        const countrySelect = document.getElementById('item-country');
        countrySelect.innerHTML = '<option value="">Select country</option>' +
            orgData.countries.map(c => 
                `<option value="${c.id}" ${parentId === c.id ? 'selected' : ''}>${c.name}</option>`
            ).join('');
    }
    
    // Populate parent region dropdown for facilities
    if (type === 'facility') {
        elements.parentRegionGroup.style.display = 'block';
        const regionSelect = document.getElementById('item-parent-region');
        // Collect all regions (cities) from all countries
        let options = '<option value="">Select region (city)</option>';
        orgData.countries.forEach(country => {
            country.regions?.forEach(region => {
                options += `<option value="${region.id}" ${parentId === region.id ? 'selected' : ''}>${country.name} - ${region.name}</option>`;
            });
        });
        regionSelect.innerHTML = options;
    }
    
    elements.itemModal.classList.add('active');
}

function closeItemModal() {
    elements.itemModal.classList.remove('active');
}

function saveItemData() {
    const type = document.getElementById('item-type').value;
    const id = document.getElementById('item-id').value;
    const parentId = document.getElementById('item-parent-id').value;
    const name = document.getElementById('item-name').value.trim();
    const code = document.getElementById('item-code').value.trim().toUpperCase();
    const areaCode = document.getElementById('item-area-code')?.value.trim() || '';
    const countryId = document.getElementById('item-country')?.value;
    const parentRegionId = document.getElementById('item-parent-region')?.value;
    const status = document.getElementById('item-status').value;
    
    // Determine effective parent ID for facilities
    const effectiveParentId = type === 'facility' ? (parentRegionId || parentId) : parentId;
    
    if (!name) {
        showToast('Please enter a name', 'error');
        return;
    }
    
    // Only require code for Country, not for Region or Facility
    if (type === 'country' && !code) {
        showToast('Please enter a code', 'error');
        return;
    }
    
    if (id) {
        // Edit existing
        if (type === 'country') {
            const country = orgData.countries.find(c => c.id === id);
            if (country) {
                country.name = name;
                country.code = code;
                country.areaCode = areaCode;
                country.status = status;
            }
        } else if (type === 'region') {
            // Region may need to move to another country
            // First, remove from current parent
            for (const country of orgData.countries) {
                country.regions = country.regions?.filter(r => r.id !== id) || [];
            }
            // Add to new country
            const newCountry = orgData.countries.find(c => c.id === countryId);
            if (newCountry) {
                if (!newCountry.regions) newCountry.regions = [];
                const region = findItem('region', id); // get existing data
                newCountry.regions.push({
                    ...region,
                    name,
                    status
                });
            }
        } else if (type === 'facility') {
            // Facility may need to move to another region
            // First, remove from current parent
            for (const country of orgData.countries) {
                for (const region of country.regions || []) {
                    region.facilities = region.facilities?.filter(f => f.id !== id) || [];
                }
            }
            // Add to new region
            const targetRegion = findItem('region', effectiveParentId);
            if (targetRegion) {
                // Find parent country of target region
                const parentCountry = orgData.countries.find(c => c.regions?.some(r => r.id === effectiveParentId));
                if (parentCountry) {
                    const region = parentCountry.regions?.find(r => r.id === effectiveParentId);
                    if (region) {
                        if (!region.facilities) region.facilities = [];
                        const facility = findItem('facility', id); // get existing data
                        region.facilities.push({
                            ...facility,
                            name,
                            status
                        });
                    }
                }
            }
        }
        showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} updated successfully`, 'success');
    } else {
        // Add new
        let newId;
        if (type === 'country') {
            newId = code;
        } else if (type === 'region') {
            // Generate region ID using countryId + generated suffix
            const suffix = name.toUpperCase().replace(/\s+/g, '-').slice(0, 4);
            newId = countryId + '-' + suffix + '-' + Date.now().toString().slice(-4);
        } else {
            newId = generateId();
        }
        
        if (type === 'country') {
            orgData.countries.push({
                id: newId,
                name,
                code,
                areaCode,
                status,
                regions: []
            });
        } else if (type === 'region') {
            const country = orgData.countries.find(c => c.id === countryId);
            if (country) {
                if (!country.regions) country.regions = [];
                country.regions.push({
                    id: newId,
                    name,
                    status,
                    facilities: []
                });
            }
        } else if (type === 'facility') {
            const region = findItem('region', effectiveParentId);
            if (region) {
                // Find parent country of region
                const parentCountry = orgData.countries.find(c => c.regions?.some(r => r.id === effectiveParentId));
                if (parentCountry) {
                    const targetRegion = parentCountry.regions?.find(r => r.id === effectiveParentId);
                    if (targetRegion) {
                        if (!targetRegion.facilities) targetRegion.facilities = [];
                        targetRegion.facilities.push({
                            id: newId,
                            name,
                            status
                        });
                    }
                }
            }
        }
        showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} added successfully`, 'success');
    }
    
    markChanged();
    renderTree();
    
    // Re-select the item
    if (id) {
        selectItem(type, id);
    } else {
        selectedItem = null;
        selectedType = null;
        document.querySelector('.detail-placeholder').style.display = 'flex';
        elements.detailContent.style.display = 'none';
        updateAddButton('none');
    }
    
    closeItemModal();
}

function editItem(type, id) {
    const item = findItem(type, id);
    if (item) {
        openItemModal(type, null, item);
    }
}

// Make functions globally available
window.selectItem = selectItem;
window.toggleNode = toggleNode;
window.editItem = editItem;
window.saveChanges = saveChanges;
window.cancelChanges = cancelChanges;
window.markChanged = markChanged;

let deletingItem = null;
let deletingType = null;

function confirmDelete(type, id) {
    const item = findItem(type, id);
    if (!item) return;
    
    deletingType = type;
    deletingItem = item;
    
    elements.deleteItemName.textContent = item.name;
    
    // Update warning text based on type
    if (type === 'country') {
        elements.deleteWarning.textContent = `This will also delete all ${item.regions?.length || 0} regions and their facilities. This action cannot be undone.`;
    } else if (type === 'region') {
        elements.deleteWarning.textContent = `This will also delete all ${item.facilities?.length || 0} facilities. This action cannot be undone.`;
    } else {
        elements.deleteWarning.textContent = 'This action cannot be undone.';
    }
    
    elements.deleteModal.classList.add('active');
}

function closeDeleteModal() {
    elements.deleteModal.classList.remove('active');
    deletingItem = null;
    deletingType = null;
}

function deleteItem() {
    if (!deletingItem || !deletingType) return;
    
    if (deletingType === 'country') {
        orgData.countries = orgData.countries.filter(c => c.id !== deletingItem.id);
    } else if (deletingType === 'region') {
        for (const country of orgData.countries) {
            country.regions = country.regions?.filter(r => r.id !== deletingItem.id);
        }
    } else if (deletingType === 'facility') {
        for (const country of orgData.countries) {
            for (const region of country.regions || []) {
                region.facilities = region.facilities?.filter(f => f.id !== deletingItem.id);
            }
        }
    }
    
    markChanged();
    renderTree();
    
    selectedItem = null;
    selectedType = null;
    document.querySelector('.detail-placeholder').style.display = 'flex';
    elements.detailContent.style.display = 'none';
    updateAddButton('none');
    
    showToast(`${deletingType.charAt(0).toUpperCase() + deletingType.slice(1)} deleted successfully`, 'success');
    closeDeleteModal();
}

// Make delete functions globally available
window.confirmDelete = confirmDelete;

// ==================== Password Functions ====================
function checkPasswordStrength(password) {
    // Only check length requirement (minimum 8 characters)
    const meetsRequirement = password.length >= 8;
    elements.reqLength.classList.toggle('met', meetsRequirement);
    return meetsRequirement;
}

async function handlePasswordSubmit(e) {
    e.preventDefault();
    
    const current = elements.currentPassword.value;
    const newPass = elements.newPassword.value;
    const confirm = elements.confirmPassword.value;
    
    if (!current) {
        showToast('Please enter your current password', 'error');
        return;
    }
    
    if (newPass.length < 8) {
        showToast('Password must be at least 8 characters', 'error');
        return;
    }
    
    if (newPass !== confirm) {
        showToast('Passwords do not match', 'error');
        return;
    }
    
    const session = getSession();
    if (!session) {
        showToast('Session expired. Please login again.', 'error');
        return;
    }
    
    const supabaseClient = window.__supabase;
    if (!supabaseClient) {
        showToast('Database not connected', 'error');
        return;
    }
    
    const username = session.user.username;
    
    // Fetch user from Supabase
    const { data: userData, error: fetchError } = await supabaseClient
        .from('profiles')
        .select('password')
        .eq('username', username)
        .limit(1)
        .single();
    
    if (fetchError || !userData) {
        showToast('User account not found. Please login again.', 'error');
        return;
    }
    
    if (userData.password !== current) {
        showToast('Current password is incorrect', 'error');
        return;
    }
    
    if (current === newPass) {
        showToast('New password must be different from current password', 'error');
        return;
    }
    
    // Update password in Supabase
    const { error: updateError } = await supabaseClient
        .from('profiles')
        .update({ password: newPass })
        .eq('username', username);
    
    if (updateError) {
        showToast('Failed to update password: ' + updateError.message, 'error');
        return;
    }
    
    showToast('Password updated successfully', 'success');
    elements.passwordForm.reset();
    elements.reqLength.classList.remove('met');
}

// ==================== Profile Functions ====================
async function loadProfile() {
    try {
        const session = getSession();
        if (!session || !session.user) {
            console.warn('loadProfile: no session or user data');
            return;
        }
        
        const user = session.user;
        let fullUserData = user;
        
        // Try to load from Supabase for latest data
        if (window.__supabase && user.username) {
            try {
                const { data } = await window.__supabase
                    .from('profiles')
                    .select('*')
                    .eq('username', user.username)
                    .limit(1)
                    .single();
                if (data) fullUserData = data;
            } catch (e) {
                console.warn('Could not load profile from Supabase', e);
            }
        }
        
        const setName = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.value = value || '';
        };
        
        setName('profile-name', fullUserData.name || user.name);
        setName('profile-id', fullUserData.id || user.id);
        setName('profile-email', fullUserData.email || user.email);
        setName('profile-phone', fullUserData.phone || user.phone);
        setName('profile-institution', fullUserData.institution || user.institution);
        setName('profile-role', fullUserData.role || user.role);
    } catch (e) {
        console.error('Error loading profile:', e);
    }
}

async function handleProfileSubmit(e) {
    e.preventDefault();
    
    const name = document.getElementById('profile-name').value.trim();
    const email = document.getElementById('profile-email').value.trim();
    const phone = document.getElementById('profile-phone').value.trim();
    const institution = document.getElementById('profile-institution')?.value.trim() || '';
    
    if (!name || !email) {
        showToast('Name and email are required', 'error');
        return;
    }
    
    const session = getSession();
    if (!session) {
        showToast('Session expired. Please login again.', 'error');
        return;
    }
    
    const username = session.user.username;
    const supabaseClient = window.__supabase;
    
    if (!supabaseClient) {
        showToast('Database not connected', 'error');
        return;
    }
    
    // Update in Supabase
    const { error } = await supabaseClient
        .from('profiles')
        .update({ name, email, phone, institution })
        .eq('username', username);
    
    if (error) {
        showToast('Failed to update profile: ' + error.message, 'error');
        return;
    }
    
    // Update session data
    updateSessionUser({ name, email, phone, institution });
    
    showToast('Profile updated successfully', 'success');
}

function resetProfileForm() {
    loadProfile();
}

// ==================== Navigation Functions ====================
function switchTab(tabId) {
    // Update navigation active state
    document.querySelectorAll('.settings-nav-item').forEach(item => {
        if (item.id === 'nav-' + tabId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    // Update section visibility
    document.querySelectorAll('.settings-section').forEach(section => {
        if (section.id === 'section-' + tabId) {
            section.classList.add('active');
        } else {
            section.classList.remove('active');
        }
    });
    
    // Render tree when switching to countries tab
    if (tabId === 'countries') {
        renderTree();
    }
}

// Make switchTab globally available
window.switchTab = switchTab;

function handleLogout() {
    clearSession();
    showToast('You have been logged out', 'success');
    setTimeout(redirectToLogin, 1000);
}

// ==================== Toggle Password Visibility ====================
function initPasswordToggles() {
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.dataset.target;
            const input = document.getElementById(targetId);
            if (input) {
                const type = input.type === 'password' ? 'text' : 'password';
                input.type = type;
            }
        });
    });
}

// ==================== Initialize ====================
function initSettings() {
    // Initialize elements after DOM is ready
    elements = {
        toastContainer: document.getElementById('toast-container'),
        navItems: document.querySelectorAll('.settings-nav-item'),
        logoutBtn: document.getElementById('nav-logout'),
        profileForm: document.getElementById('profile-form'),
        cancelProfile: document.getElementById('cancel-profile'),
        saveProfile: document.getElementById('save-profile'),
        profilePhone: document.getElementById('profile-phone'),
        passwordForm: document.getElementById('password-form'),
        currentPassword: document.getElementById('current-password'),
        newPassword: document.getElementById('new-password'),
        confirmPassword: document.getElementById('confirm-password'),
        cancelPassword: document.getElementById('cancel-password'),
        savePassword: document.getElementById('save-password'),
        reqLength: document.getElementById('req-length'),
        treeContent: document.getElementById('tree-content'),
        treeDetail: document.getElementById('tree-detail'),
        detailContent: document.getElementById('detail-content'),
        itemModal: document.getElementById('item-modal'),
        itemModalTitle: document.getElementById('item-modal-title'),
        closeItemModalBtn: document.getElementById('close-item-modal'),
        cancelItem: document.getElementById('cancel-item'),
        saveItem: document.getElementById('save-item'),
        itemForm: document.getElementById('item-form'),
        codeGroup: document.getElementById('code-group'),
        areaCodeGroup: document.getElementById('area-code-group'),
        regionGroup: document.getElementById('region-group'),
        countryGroup: document.getElementById('country-group'),
        parentRegionGroup: document.getElementById('parent-region-group'),
        deleteModal: document.getElementById('delete-modal'),
        closeDeleteModalBtn: document.getElementById('close-delete-modal'),
        cancelDelete: document.getElementById('cancel-delete'),
        confirmDeleteBtn: document.getElementById('confirm-delete'),
        deleteItemName: document.getElementById('delete-item-name'),
        deleteWarning: document.getElementById('delete-warning'),
        treeSearch: document.getElementById('tree-search')
    };

    const session = getSession();
    if (!session) {
        redirectToLogin();
        return;
    }
    
    // Load profile from Supabase
    loadProfile();
    
    loadOrganization();
    
    initPasswordToggles();
    
    // Tab navigation (ids are nav-profile, nav-password, nav-countries)
    elements.navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            // Extract tab name from id: 'nav-profile' -> 'profile'
            const tabName = item.id.replace('nav-', '');
            if (tabName) switchTab(tabName);
        });
    });
    
    // Logout
    elements.logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (confirm('Are you sure you want to logout?')) {
            handleLogout();
        }
    });
    
    // Profile
    elements.profileForm.addEventListener('submit', handleProfileSubmit);
    elements.cancelProfile.addEventListener('click', resetProfileForm);
    elements.saveProfile.addEventListener('click', () => elements.profileForm.dispatchEvent(new Event('submit')));
    
    // Password
    elements.passwordForm.addEventListener('submit', handlePasswordSubmit);
    elements.newPassword.addEventListener('input', (e) => checkPasswordStrength(e.target.value));
    elements.cancelPassword.addEventListener('click', () => {
        elements.passwordForm.reset();
        elements.reqLength.classList.remove('met');
    });
    elements.savePassword.addEventListener('click', () => elements.passwordForm.dispatchEvent(new Event('submit')));
    
    // Organization - Add buttons are handled via onclick in HTML now

    // Search
    const searchInput = elements.treeSearch;
    const searchBtn = document.getElementById('search-btn');
    
    // Search function
    function performSearch() {
        const query = searchInput.value.trim().toLowerCase();
        filterTree(query);
    }
    
    // Search on button click
    searchBtn.addEventListener('click', performSearch);
    
    // Search on Enter key press
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            performSearch();
        }
    });
    
    // Live search on input (without toast notification for each keystroke)
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim().toLowerCase();
        
        // Delay the filter to improve performance
        searchTimeout = setTimeout(() => {
            // Only show tree update without toast for typing
            window.currentSearchQuery = query;
            
            // If there's a search query, expand all nodes so results are visible
            if (query) {
                orgData.countries.forEach(country => {
                    expandedNodes.add(`country-${country.id}`);
                    country.regions?.forEach(region => {
                        expandedNodes.add(`region-${region.id}`);
                    });
                });
            }
            
            renderTree();
        }, 150);
    });
    
    elements.closeItemModalBtn.addEventListener('click', closeItemModal);
    elements.cancelItem.addEventListener('click', closeItemModal);
    elements.saveItem.addEventListener('click', saveItemData);
    
    // Delete
    elements.closeDeleteModalBtn.addEventListener('click', closeDeleteModal);
    elements.cancelDelete.addEventListener('click', closeDeleteModal);
    elements.confirmDeleteBtn.addEventListener('click', deleteItem);
    
    // Modal overlay clicks
    elements.itemModal.addEventListener('click', (e) => {
        if (e.target === elements.itemModal) closeItemModal();
    });
    elements.deleteModal.addEventListener('click', (e) => {
        if (e.target === elements.deleteModal) closeDeleteModal();
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeItemModal();
            closeDeleteModal();
        }
    });
    
    // Initial render
    window.currentSearchQuery = '';
    renderTree();
    updateAddButton('none');
    updateChangeButtons();
}

document.addEventListener('DOMContentLoaded', initSettings);
