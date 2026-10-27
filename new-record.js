/**
 * Women's Cancer Screening Program - New Record Module
 * Implements Tab-based questionnaire form for creating new screening records
 * Follows PRD section 3.5.1 - 3.5.4 requirements
 */

// VERSION MARKER: v3.0 - With Edit Mode Support
console.log('=== NEW-RECORD.JS v3.0 LOADED ===');

// ==================== State Management ====================
const ORG_KEY = 'wcsp_organization';
const RECORDS_KEY = 'wcsp_records';
const RECORD_SEQUENCE_KEY = 'wcsp_record_sequences';
const AUTH_KEY = 'wcsp_auth';

// Sample organization data (fallback when localStorage is cleared)
const sampleOrganization = {
    countries: [
        { id: 'CN', name: 'China', code: 'CN', areaCode: '86', status: 'active',
            regions: [
                { id: 'CN-BJ', name: 'Beijing', status: 'active',
                    facilities: [
                        { id: 'CN-BJ-001', name: "Beijing Women's Hospital", status: 'active' },
                        { id: 'CN-BJ-002', name: 'China-Japan Friendship Hospital', status: 'active' }
                    ] },
                { id: 'CN-SH', name: 'Shanghai', status: 'active',
                    facilities: [
                        { id: 'CN-SH-001', name: 'Shanghai First Maternity Hospital', status: 'active' }
                    ] }
            ] },
        { id: 'US', name: 'United States', code: 'US', areaCode: '1', status: 'active',
            regions: [
                { id: 'US-CA', name: 'California', status: 'active',
                    facilities: [
                        { id: 'US-CA-001', name: 'UCLA Medical Center', status: 'active' },
                        { id: 'US-CA-002', name: 'Cedars-Sinai Medical Center', status: 'inactive' }
                    ] }
            ] },
        { id: 'UK', name: 'United Kingdom', code: 'UK', areaCode: '44', status: 'active',
            regions: [
                { id: 'UK-EN', name: 'England', status: 'active',
                    facilities: [
                        { id: 'UK-EN-001', name: 'Royal Marsden Hospital', status: 'active' }
                    ] }
            ] }
    ]
};

// ==================== Authentication Functions ====================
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
    // 显示登出成功消息（如果需要，可以添加 toast 功能）
    // 为了简单起见，直接重定向
    setTimeout(redirectToLogin, 100);
}

let formState = {
    activeTab: 'basic',
    currentRecordNumber: null, // 当前记录的编号，保存后才生成
    isEditMode: false, // 是否是编辑模式
    isViewMode: false, // 是否是查看模式（只读）
    editRecordId: null, // 正在编辑的记录ID
    viewRecordId: null, // 正在查看的记录ID
    formData: {
        // Basic module
        patient: {},
        address: {},
        visit: {},
        medicalStatus: {},
        // Cervix screening module
        cervixHistory: {},
        pastScreening: {},
        treatment: {},
        hpvScreening: {},
        via: {},
        preventTreatment: {},
        cervixBiopsy: {},
        cervixDisposition: {},
        // Breast screening module
        breastScreening: {},
        cbe: {},
        breastUltrasound: {},
        breastBiopsy: {},
        breastDisposition: {},
        // Follow up module
        followUp: {}
    },
    validationErrors: {},
    isComplete: false
};

// ==================== Record Storage Functions ====================
async function saveRecordToStorage(recordData, isComplete = false) {
    try {
        // Get existing records from localStorage (for compatibility)
        let records = [];
        const storedRecords = localStorage.getItem(RECORDS_KEY);
        if (storedRecords) {
            records = JSON.parse(storedRecords);
        }
        
        // Helper functions to check screening data
        function hasCervixScreening(data) {
            if (!data) return false;
            const fd = data;
            return !!(fd.cervixHistory && fd.cervixHistory.isFirstScreening !== undefined) ||
                   !!(fd.pastScreening && fd.pastScreening.methods && fd.pastScreening.methods.length > 0) ||
                   !!(fd.hpvScreening && fd.hpvScreening.status) ||
                   !!(fd.via && fd.via.performed) ||
                   !!(fd.cervixBiopsy && fd.cervixBiopsy.performed);
        }
        
        function hasBreastScreening(data) {
            if (!data) return false;
            const fd = data;
            return !!(fd.breastScreening && fd.breastScreening.cbeExam) ||
                   !!(fd.breastUltrasound && fd.breastUltrasound.performed) ||
                   !!(fd.breastBiopsy && fd.breastBiopsy.performed);
        }
        
        const hasCervix = hasCervixScreening(recordData);
        const hasBreast = hasBreastScreening(recordData);
        
        let screeningType = 'blank';
        if (hasCervix && hasBreast) {
            screeningType = 'both';
        } else if (hasCervix) {
            screeningType = 'cervix';
        } else if (hasBreast) {
            screeningType = 'breast';
        }
        
        // Create new record entry
        const newRecord = {
            id: recordData.patient.recordNumber,
            type: screeningType,
            status: isComplete ? 'completed' : 'in-progress',
            hospital: recordData.patient.healthFacility || '',
            name: `${recordData.patient.familyName || ''} ${recordData.patient.givenName || ''}`.trim(),
            created: recordData.visit.visitDate || new Date().toISOString().split('T')[0],
            updated: new Date().toISOString().split('T')[0],
            formData: recordData
        };
        
        // Also save to Supabase
        const supabaseClient = window.__supabase;
        if (supabaseClient) {
            const { error } = await supabaseClient
                .from('medical_surveys')
                .upsert({
                    record_id: newRecord.id,
                    survey_data: newRecord
                }, { onConflict: 'record_id' });
            
            if (error) {
                console.error('Supabase save error:', error);
                // Fall through to localStorage backup
            }
        }
        
        // Save back to localStorage (as backup)
        const existingIndex = records.findIndex(r => r.id === newRecord.id);
        if (existingIndex >= 0) {
            records[existingIndex] = newRecord;
        } else {
            records.unshift(newRecord);
        }
        localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
        
        return true;
    } catch (e) {
        console.error('Failed to save record:', e);
        return false;
    }
}

// ==================== DOM Elements ====================
const elements = {
    tabs: document.querySelectorAll('.tab-btn'),
    tabContents: document.querySelectorAll('.tab-content'),
    btnSave: document.getElementById('btn-save'),
    btnExit: document.getElementById('btn-exit'),
    btnComplete: document.getElementById('btn-complete'),
    modalOverlay: document.getElementById('modal-overlay'),
    modalTitle: document.getElementById('modal-title'),
    modalMessage: document.getElementById('modal-message'),
    modalClose: document.getElementById('modal-close'),
    modalOk: document.getElementById('modal-ok'),
    // Conditional elements
    pastScreeningSection: document.getElementById('past-screening-section'),
    treatmentSection: document.getElementById('treatment-section'),
    treatmentTypeSection: document.getElementById('treatment-type-section'),
    firstScreeningRadios: document.querySelectorAll('input[name="first-screening"]'),
    pastScreeningResultRadios: document.querySelectorAll('input[name="past-screening-result"]'),
    treatmentPerformedRadios: document.querySelectorAll('input[name="treatment-performed"]'),
    navLogout: document.getElementById('nav-logout')
};

// ==================== Record Sequence Management ====================
async function initializeRecordSequences() {
    console.log('Syncing record sequences from existing records...');
    
    const sequences = {};
    
    // 从所有记录源提取编号，计算每个国家的最大序列
    function extractSequences(records) {
        if (!records) return;
        records.forEach(record => {
            const recordNumber = record.formData?.patient?.recordNumber || record.id || '';
            const match = recordNumber.match(/^R([A-Z]+)-(\d+)$/);
            if (match) {
                const countryCode = match[1];
                const num = parseInt(match[2], 10);
                if (!sequences[countryCode] || num > sequences[countryCode]) {
                    sequences[countryCode] = num;
                }
            }
        });
    }
    
    // 1. Try Supabase
    const supabaseClient = window.__supabase;
    if (supabaseClient) {
        try {
            const { data } = await supabaseClient
                .from('medical_surveys')
                .select('survey_data');
            if (data) {
                extractSequences(data.map(r => r.survey_data));
            }
        } catch (e) {
            console.warn('Could not load records from Supabase for sequencing:', e);
        }
    }
    
    // 2. Also check localStorage (backup)
    try {
        const stored = localStorage.getItem(RECORDS_KEY);
        if (stored) {
            extractSequences(JSON.parse(stored));
        }
    } catch (e) {
        console.warn('Could not load localStorage records for sequencing:', e);
    }
    
    localStorage.setItem(RECORD_SEQUENCE_KEY, JSON.stringify(sequences));
    console.log('Record sequences synced:', sequences);
}

// 预览下一个记录编号（不保存到localStorage，用于页面显示）
async function previewPatientRecordNumber() {
    const countryCode = document.getElementById('country')?.value || 'CN';
    
    // 确保序列已初始化
    await initializeRecordSequences();
    
    // 获取当前序列
    let sequences = {};
    const stored = localStorage.getItem(RECORD_SEQUENCE_KEY);
    if (stored) {
        sequences = JSON.parse(stored);
    }
    
    // 预览下一个编号（不保存）
    const nextNum = (sequences[countryCode] || 0) + 1;
    
    // 格式化：R[国家代码]-[8位编号]
    return `R${countryCode}-${nextNum.toString().padStart(8, '0')}`;
}

// 真正生成并记录编号（保存到localStorage，仅在保存记录时调用）
async function generatePatientRecordNumber() {
    const countryCode = document.getElementById('country')?.value || 'CN';
    
    // 确保序列已初始化
    await initializeRecordSequences();
    
    // 获取当前序列
    let sequences = {};
    const stored = localStorage.getItem(RECORD_SEQUENCE_KEY);
    if (stored) {
        sequences = JSON.parse(stored);
    }
    
    // 获取下一个编号并递增
    const nextNum = (sequences[countryCode] || 0) + 1;
    
    // 格式化：R[国家代码]-[8位编号]
    const recordNumber = `R${countryCode}-${nextNum.toString().padStart(8, '0')}`;
    
    // 保存递增后的编号到localStorage
    sequences[countryCode] = nextNum;
    localStorage.setItem(RECORD_SEQUENCE_KEY, JSON.stringify(sequences));
    
    console.log(`Generated record number: ${recordNumber}`);
    
    return recordNumber;
}

// ==================== Utility Functions ====================
function showModal(title, message) {
    elements.modalTitle.textContent = title;
    elements.modalMessage.textContent = message;
    elements.modalOverlay.classList.add('active');
}

function hideModal() {
    elements.modalOverlay.classList.remove('active');
}

function showToast(message, type = 'success') {
    if (window.showToast) {
        window.showToast(message, type);
    } else {
        showModal(type === 'error' ? 'Error' : 'Success', message);
    }
}

// ==================== Age Calculation Functions ====================
function calculateAge(dateOfBirth) {
    if (!dateOfBirth) return '';
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age >= 0 ? age : '';
}

function updateAgeFromDateOfBirth() {
    const dobField = document.getElementById('date-of-birth');
    const ageField = document.getElementById('age');
    if (dobField && ageField) {
        const age = calculateAge(dobField.value);
        ageField.value = age;
    }
}

function setupDateOfBirthListener() {
    const dobField = document.getElementById('date-of-birth');
    if (dobField) {
        dobField.addEventListener('change', updateAgeFromDateOfBirth);
        // Also handle manual age input - if age is manually set, clear DOB validation
        dobField.addEventListener('input', () => {
            const ageField = document.getElementById('age');
            if (ageField && dobField.value) {
                const age = calculateAge(dobField.value);
                ageField.value = age;
            }
        });
    }
    
    // Allow manual age input and clear DOB if it conflicts
    const ageField = document.getElementById('age');
    if (ageField) {
        ageField.addEventListener('input', () => {
            const dobField = document.getElementById('date-of-birth');
            // If age is manually set to a value, we don't clear DOB
            // but we could add validation here if needed
        });
    }
}

// ==================== Country & Facility Dynamic Loading ====================
function loadOrganization() {
    try {
        const stored = localStorage.getItem(ORG_KEY);
        if (stored) {
            return JSON.parse(stored);
        }
    } catch (e) {
        console.warn('Failed to load organization data:', e);
    }
    // Fallback: seed with sample data if localStorage was cleared
    localStorage.setItem(ORG_KEY, JSON.stringify(sampleOrganization));
    console.log('Organization data seeded from sample');
    return JSON.parse(JSON.stringify(sampleOrganization));
}

function loadCountries() {
    const orgData = loadOrganization();
    const countrySelect = document.getElementById('country');
    if (!countrySelect) return;
    
    // 保存当前选中的值（如果存在）
    const currentValue = countrySelect.value;
    console.log('loadCountries() called. Current value:', currentValue);
    
    // 清空并重新填充下拉框
    countrySelect.innerHTML = '';
    
    // 添加默认选项
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Select country';
    countrySelect.appendChild(defaultOption);
    
    // 使用createElement代替innerHTML，更可靠
    orgData.countries.forEach(country => {
        const option = document.createElement('option');
        option.value = country.code;  // 存储code（如"JP"）
        option.textContent = country.name;  // 显示name（如"Japan"）
        option.dataset.areaCode = country.areaCode || '';
        option.dataset.id = country.id;
        countrySelect.appendChild(option);
    });
    
    console.log('Countries loaded:', countrySelect.options.length - 1, 'countries');
    
    // 尝试恢复之前选中的值
    if (currentValue) {
        countrySelect.value = currentValue;
        console.log('Restored country value to:', countrySelect.value);
    }
}

function loadHealthFacilities(countryIdOrCode) {
    const orgData = loadOrganization();
    const facilitySelect = document.getElementById('health-facility');
    if (!facilitySelect) return;
    
    facilitySelect.innerHTML = '<option value="">Select facility</option>';
    
    if (!countryIdOrCode) return;
    
    // 同时支持country id和code
    const country = orgData.countries.find(c => c.id === countryIdOrCode || c.code === countryIdOrCode);
    if (!country || !country.regions) return;
    
    country.regions.forEach(region => {
        if (region.facilities) {
            region.facilities.forEach(facility => {
                if (facility.status === 'active') {
                    facilitySelect.innerHTML += `<option value="${facility.id}">${facility.name} (${region.name})</option>`;
                }
            });
        }
    });
}

function loadRegions(countryIdOrCode) {
    const orgData = loadOrganization();
    const stateSelect = document.getElementById('state');
    if (!stateSelect) return;
    
    stateSelect.innerHTML = '<option value="">Select state</option>';
    
    if (!countryIdOrCode) return;
    
    // 同时支持country id和code
    const country = orgData.countries.find(c => c.id === countryIdOrCode || c.code === countryIdOrCode);
    if (!country || !country.regions) return;
    
    country.regions.forEach(region => {
        if (region.status === 'active') {
            stateSelect.innerHTML += `<option value="${region.id}">${region.name}</option>`;
        }
    });
}

function updatePhoneCodes(countryIdOrCode) {
    const orgData = loadOrganization();
    const phoneCodeSelect = document.getElementById('phone-code');
    const contactCodeSelect = document.getElementById('contact-code');
    
    if (!countryIdOrCode) {
        // Clear phone codes when no country selected
        if (phoneCodeSelect) {
            phoneCodeSelect.innerHTML = '<option value="">--</option>';
        }
        if (contactCodeSelect) {
            contactCodeSelect.innerHTML = '<option value="">--</option>';
        }
        return;
    }
    
    // 同时支持country id和code
    const country = orgData.countries.find(c => c.id === countryIdOrCode || c.code === countryIdOrCode);
    const areaCode = country?.areaCode ? `+${country.areaCode}` : '';
    
    if (phoneCodeSelect) {
        phoneCodeSelect.innerHTML = `<option value="">--</option><option value="${areaCode}">${areaCode}</option>`;
    }
    if (contactCodeSelect) {
        contactCodeSelect.innerHTML = `<option value="">--</option><option value="${areaCode}">${areaCode}</option>`;
    }
}

function setupCountryListeners() {
    const countrySelect = document.getElementById('country');
    if (!countrySelect) return;
    
    countrySelect.addEventListener('change', async function() {
        const selectedCountry = this.value;
        updatePhoneCodes(selectedCountry);
        loadHealthFacilities(selectedCountry);
        loadRegions(selectedCountry);
        
        // 国家变化时，重新生成患者记录编号（预览，不递增序列）
        const recordNumberField = document.getElementById('patient-record-number');
        if (recordNumberField && !recordNumberField.readOnly) {
            // 只有在新建记录时才重新生成编号（预览模式，不递增序列）
            const newNumber = await previewPatientRecordNumber();
            recordNumberField.value = newNumber;
            console.log('Record number preview for country change:', newNumber);
        }
    });
}

// ==================== Radio Button Toggle ====================
function setupRadioToggle() {
    // Store the last clicked radio for each name group
    const lastClicked = {};
    
    document.querySelectorAll('input[type="radio"]').forEach(radio => {
        const name = radio.getAttribute('name');
        
        radio.addEventListener('click', function() {
            // If clicking the same radio that was just clicked, toggle it off
            if (lastClicked[name] === this) {
                this.checked = false;
                lastClicked[name] = null;
            } else {
                // Mark this as the last clicked for this group
                lastClicked[name] = this;
            }
        });
    });
}

// ==================== Tab Navigation ====================
function switchTab(tabName) {
    formState.activeTab = tabName;
    
    // Update tab button states
    elements.tabs.forEach(tab => {
        tab.classList.remove('active');
        if (tab.dataset.tab === tabName) {
            tab.classList.add('active');
        }
    });
    
    // Update tab content visibility
    elements.tabContents.forEach(content => {
        content.classList.remove('active');
        if (content.id === `tab-${tabName}`) {
            content.classList.add('active');
        }
    });
    
    // Initialize sub-navigation for cervix and breast tabs
    if (tabName === 'cervix' || tabName === 'breast') {
        initSubNav(tabName);
    }
}

// ==================== Sub-navigation ====================
function initSubNav(tabName) {
    const tabContent = document.getElementById(`tab-${tabName}`);
    if (!tabContent) return;
    
    const subNavBtns = tabContent.querySelectorAll('.sub-nav-btn');
    const subContents = tabContent.querySelectorAll('.sub-content');
    
    subNavBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const subId = this.dataset.sub;
            
            // Update button states
            subNavBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            // Update content visibility
            subContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === `sub-${subId}`) {
                    content.classList.add('active');
                }
            });
        });
    });
}

// ==================== Conditional Field Logic ====================
function updateConditionalFields() {
    // ==================== Cervix History ====================
    // Check if first screening (only show past screening if "No" is explicitly selected)
    const firstScreeningRadio = document.querySelector('input[name="first-screening"]:checked');
    const isFirstScreening = firstScreeningRadio?.value === 'yes';
    const isNotFirstScreening = firstScreeningRadio?.value === 'no';
    
    // Show/hide past screening section (only if "No" is selected)
    const pastScreeningSection = document.getElementById('past-screening-section');
    if (pastScreeningSection) {
        pastScreeningSection.style.display = isNotFirstScreening ? 'block' : 'none';
    }
    
    // Check past screening result
    const pastScreeningResult = document.querySelector('input[name="past-screening-result"]:checked')?.value;
    const showTreatment = isNotFirstScreening && pastScreeningResult === 'positive';
    
    // Show/hide treatment section
    const treatmentSection = document.getElementById('treatment-section');
    if (treatmentSection) {
        treatmentSection.style.display = showTreatment ? 'block' : 'none';
    }
    
    // Check if treatment performed
    const treatmentPerformedRadio = document.querySelector('input[name="treatment-performed"]:checked');
    const treatmentPerformed = treatmentPerformedRadio?.value;
    const treatmentTypeSection = document.getElementById('treatment-type-section');
    if (treatmentTypeSection) {
        treatmentTypeSection.style.display = treatmentPerformed === 'yes' ? 'block' : 'none';
    }
    
    // Show/hide last screening/treatment dates (only if treatment performed = yes)
    const lastScreeningDateGroup = document.getElementById('last-screening-date-group');
    const lastTreatmentDateGroup = document.getElementById('last-treatment-date-group');
    if (lastScreeningDateGroup) {
        lastScreeningDateGroup.style.display = treatmentPerformed === 'yes' ? 'block' : 'none';
    }
    if (lastTreatmentDateGroup) {
        lastTreatmentDateGroup.style.display = treatmentPerformed === 'yes' ? 'block' : 'none';
    }
    
    // ==================== HPV Screening ====================
    // Show/hide Type of Positive HPV and HPV Follow Up Calls
    const hpvStatus = document.querySelector('input[name="hpv-status"]:checked')?.value;
    const hpvPositiveTypeSection = document.getElementById('hpv-positive-type-section');
    const hpvFollowupSection = document.getElementById('hpv-followup-section');
    
    if (hpvPositiveTypeSection) {
        hpvPositiveTypeSection.style.display = hpvStatus === 'positive' ? 'block' : 'none';
    }
    if (hpvFollowupSection) {
        hpvFollowupSection.style.display = hpvStatus === 'positive' ? 'block' : 'none';
    }
    
    // ==================== VIA ====================
    // Show/hide VIA Procedure Details
    const viaPerformed = document.querySelector('input[name="via-performed"]:checked')?.value;
    const viaPerformDateSection = document.getElementById('via-perform-date-section');
    
    if (viaPerformDateSection) {
        viaPerformDateSection.style.display = viaPerformed === 'yes' ? 'block' : 'none';
    }
    
    // ==================== Prevented Treatment ====================
    // Show/hide Treatment Details
    const preventTreatmentPerformed = document.querySelector('input[name="prevent-treatment-performed"]:checked')?.value;
    const preventDateSection = document.getElementById('prevent-date-section');
    
    if (preventDateSection) {
        preventDateSection.style.display = preventTreatmentPerformed === 'yes' ? 'block' : 'none';
    }
    
    // ==================== Cervix Biopsy ====================
    // Show/hide Biopsy Details
    const cervixBiopsyPerformed = document.querySelector('input[name="cervix-biopsy-performed"]:checked')?.value;
    const cervixBiopsyDetailsSection = document.getElementById('cervix-biopsy-details-section');
    
    if (cervixBiopsyDetailsSection) {
        cervixBiopsyDetailsSection.style.display = cervixBiopsyPerformed === 'yes' ? 'block' : 'none';
    }
    
    // Show/hide abnormal detail input and nested options
    const cervixBiopsyResult = document.querySelector('input[name="cervix-biopsy-result"]:checked')?.value;
    const cervixBiopsyAbnormalDetail = document.getElementById('cervix-biopsy-abnormal-detail');
    const cervixBiopsyAbnormalOptions = document.getElementById('cervix-biopsy-abnormal-options');

    if (cervixBiopsyAbnormalDetail) {
        cervixBiopsyAbnormalDetail.style.display = cervixBiopsyResult === 'abnormal' ? 'inline-block' : 'none';
    }
    if (cervixBiopsyAbnormalOptions) {
        cervixBiopsyAbnormalOptions.style.display = cervixBiopsyResult === 'abnormal' ? 'block' : 'none';
    }
    
    // ==================== Cervix Disposition ====================
    // Show/hide Reason for Referral
    const cervixDisposition = document.querySelector('input[name="cervix-disposition"]:checked')?.value;
    const cervixReferralSection = document.getElementById('cervix-referral-section');
    
    if (cervixReferralSection) {
        cervixReferralSection.style.display = cervixDisposition === 'referred' ? 'block' : 'none';
    }
    
    // ==================== Breast Screening (3.5.6.1) ====================
    // CBE Examination - Show/hide abnormal section
    const cbeExam = document.querySelector('input[name="cbe-exam"]:checked')?.value;
    const cbeAbnormalSection = document.getElementById('cbe-abnormal-section');
    const cbeMassSection = document.getElementById('cbe-mass-section');
    const cbeNippleRetractionSection = document.getElementById('cbe-nipple-retraction-section');
    const cbeNippleDischargeSection = document.getElementById('cbe-nipple-discharge-section');
    const cbeSkinChangesSection = document.getElementById('cbe-skin-changes-section');
    const cbeLymphadenopathySection = document.getElementById('cbe-lymphadenopathy-section');
    const cbeDiagnosisSection = document.getElementById('cbe-diagnosis-section');
    const cbeManagementSection = document.getElementById('cbe-management-section');
    
    const isCBEAbnormal = cbeExam === 'abnormal';
    
    if (cbeAbnormalSection) {
        cbeAbnormalSection.style.display = isCBEAbnormal ? 'block' : 'none';
    }
    
    // Check for Breast Mass checkbox (value="breast-mass")
    const breastMassChecked = document.getElementById('cbe-breast-mass')?.checked;
    if (cbeMassSection) {
        cbeMassSection.style.display = breastMassChecked ? 'block' : 'none';
    }
    
    // Check for Nipple Retraction checkbox (value="nipple-retraction")
    const nippleRetractionChecked = document.getElementById('cbe-nipple-retraction')?.checked;
    if (cbeNippleRetractionSection) {
        cbeNippleRetractionSection.style.display = nippleRetractionChecked ? 'block' : 'none';
    }
    
    // Check for Nipple Discharge checkbox (value="nipple-discharge")
    const nippleDischargeChecked = document.getElementById('cbe-nipple-discharge')?.checked;
    if (cbeNippleDischargeSection) {
        cbeNippleDischargeSection.style.display = nippleDischargeChecked ? 'block' : 'none';
    }
    
    // Check for Skin Changes checkbox (value="skin-changes")
    const skinChangesChecked = document.getElementById('cbe-skin-changes')?.checked;
    if (cbeSkinChangesSection) {
        cbeSkinChangesSection.style.display = skinChangesChecked ? 'block' : 'none';
    }
    
    if (cbeLymphadenopathySection) {
        cbeLymphadenopathySection.style.display = isCBEAbnormal ? 'block' : 'none';
    }
    if (cbeDiagnosisSection) {
        cbeDiagnosisSection.style.display = isCBEAbnormal ? 'block' : 'none';
    }
    if (cbeManagementSection) {
        cbeManagementSection.style.display = isCBEAbnormal ? 'block' : 'none';
    }
    
    // ==================== Breast Ultrasound (3.5.6.2) ====================
    const ultrasoundPerformed = document.querySelector('input[name="breast-ultrasound-performed"]:checked')?.value;
    const ultrasoundDetailsSection = document.getElementById('breast-ultrasound-details-section');
    if (ultrasoundDetailsSection) {
        ultrasoundDetailsSection.style.display = ultrasoundPerformed === 'yes' ? 'block' : 'none';
    }
    
    // Show mass selection when radiologic diagnosis includes breast mass
    const usDiagnosisValues = Array.from(document.querySelectorAll('input[name="breast-us-diagnosis"]:checked'))
        .map(cb => cb.value);
    const usMassSection = document.getElementById('breast-us-mass-section');
    if (usMassSection) {
        usMassSection.style.display = usDiagnosisValues.includes('breast-mass') ? 'block' : 'none';
    }
    
    // ==================== Breast Biopsy (3.5.6.3) ====================
    const breastBiopsyPerformed = document.querySelector('input[name="breast-biopsy-performed"]:checked')?.value;
    const breastBiopsyDetailsSection = document.getElementById('breast-biopsy-details-section');
    if (breastBiopsyDetailsSection) {
        breastBiopsyDetailsSection.style.display = breastBiopsyPerformed === 'yes' ? 'block' : 'none';
    }
    
    // Show abnormal details section when biopsy result is abnormal
    const breastBiopsyResult = document.querySelector('input[name="breast-biopsy-result"]:checked')?.value;
    const breastBiopsyAbnormalOptions = document.getElementById('breast-biopsy-abnormal-options');
    if (breastBiopsyAbnormalOptions) {
        breastBiopsyAbnormalOptions.style.display = breastBiopsyResult === 'abnormal' ? 'block' : 'none';
    }
    
    // ==================== Breast Disposition (3.5.6.4) ====================
    const breastDisposition = document.querySelector('input[name="breast-disposition"]:checked')?.value;
    const breastReferralSection = document.getElementById('breast-referral-section');
    const breastFollowupSection = document.getElementById('breast-followup-section');
    
    if (breastReferralSection) {
        breastReferralSection.style.display = breastDisposition === 'referred' ? 'block' : 'none';
    }
    if (breastFollowupSection) {
        breastFollowupSection.style.display = breastDisposition === 'rescreen' || breastDisposition === 'followup' ? 'block' : 'none';
    }
    
    // ==================== HIV Result Date logic ====================
    // Only set date when HIV Status is Positive or Negative
    const hivResultDateField = document.getElementById('hiv-result-date');
    const hivStatus = document.querySelector('input[name="hiv-status"]:checked')?.value;
    if (hivResultDateField) {
        if (hivStatus === 'positive' || hivStatus === 'negative') {
            hivResultDateField.value = new Date().toISOString().split('T')[0];
        } else {
            hivResultDateField.value = '';
        }
    }
    
    // ==================== Cancer Follow Up (3.5.7) ====================
    // Show/hide cervical cancer section when Cervix is selected
    const cancerSiteCervix = document.getElementById('cancer-site-cervix')?.checked;
    const cervicalCancerSection = document.getElementById('cervical-cancer-section');
    if (cervicalCancerSection) {
        cervicalCancerSection.style.display = cancerSiteCervix ? 'block' : 'none';
    }
    
    // Show/hide breast cancer section when Breast is selected
    const cancerSiteBreast = document.getElementById('cancer-site-breast')?.checked;
    const breastCancerSection = document.getElementById('breast-cancer-section');
    if (breastCancerSection) {
        breastCancerSection.style.display = cancerSiteBreast ? 'block' : 'none';
    }
}

function setupConditionalListeners() {
    // First screening change
    elements.firstScreeningRadios.forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // Past screening result change
    elements.pastScreeningResultRadios.forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // Treatment performed change
    elements.treatmentPerformedRadios.forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // HIV Status change - for HIV Result Date
    document.querySelectorAll('input[name="hiv-status"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // ==================== Cervix Cancer Screening - New Conditional Listeners ====================

    // HPV Status change - show/hide positive type and followup sections
    document.querySelectorAll('input[name="hpv-status"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // VIA Performed change - show/hide VIA procedure details
    document.querySelectorAll('input[name="via-performed"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // Prevent Treatment Performed change - show/hide treatment date and type
    document.querySelectorAll('input[name="prevent-treatment-performed"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // Cervix Biopsy Performed change - show/hide biopsy details
    document.querySelectorAll('input[name="cervix-biopsy-performed"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // Cervix Biopsy Result change - show/hide abnormal detail
    document.querySelectorAll('input[name="cervix-biopsy-result"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });

    // Cervix Disposition change - show/hide referral section
    document.querySelectorAll('input[name="cervix-disposition"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });
    
    // ==================== Breast Cancer Screening (3.5.6) ====================
    // CBE Examination change - show/hide abnormal section
    document.querySelectorAll('input[name="cbe-exam"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });
    
    // CBE Abnormal checkboxes - show/hide detailed sections
    document.querySelectorAll('#cbe-abnormal-section input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', updateConditionalFields);
    });
    
    // Breast Ultrasound performed change
    document.querySelectorAll('input[name="breast-ultrasound-performed"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });
    
    // Breast Ultrasound diagnosis change - show/hide mass section
    document.querySelectorAll('input[name="breast-us-diagnosis"]').forEach(cb => {
        cb.addEventListener('change', updateConditionalFields);
    });
    
    // Breast Biopsy performed change
    document.querySelectorAll('input[name="breast-biopsy-performed"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });
    
    // Breast Biopsy result change - show/hide cancer details
    document.querySelectorAll('input[name="breast-biopsy-result"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });
    
    // Breast Disposition change - show/hide referral/followup sections
    document.querySelectorAll('input[name="breast-disposition"]').forEach(radio => {
        radio.addEventListener('change', updateConditionalFields);
    });
    
    // Cancer Follow Up (3.5.7) - Cancer site checkbox change
    document.querySelectorAll('input[name="cancer-site"]').forEach(cb => {
        cb.addEventListener('change', updateConditionalFields);
    });
}

// ==================== Form Validation ====================
function validateBasicTab() {
    let isValid = true;
    const requiredFields = [
        { id: 'country', name: 'Country' },
        { id: 'family-name', name: 'Family Name' },
        { id: 'given-name', name: 'Given Name' },
        { id: 'gender', name: 'Gender' },
        { id: 'phone-number', name: 'Phone Number' },
        { id: 'id-number', name: 'ID Number' },
        { id: 'health-facility', name: 'Health Facility' }
    ];
    
    const missingFields = [];
    
    requiredFields.forEach(field => {
        const element = document.getElementById(field.id);
        if (!element || !element.value.trim()) {
            missingFields.push(field.name);
            isValid = false;
        }
    });
    
    // Check HIV status
    const hivStatus = document.querySelector('input[name="hiv-status"]:checked');
    if (!hivStatus) {
        missingFields.push('HIV Status');
        isValid = false;
    }
    
    return { isValid, missingFields };
}

function validateForm() {
    // Only validate Basic tab fields (as per PRD 3.5.3)
    const basicValidation = validateBasicTab();
    
    if (!basicValidation.isValid) {
        // 使用模态框显示错误，更加明显
        const errorMsg = `Please fill in all required fields:\n\n• ${basicValidation.missingFields.join('\n• ')}`;
        showModal('Validation Error', errorMsg);
        
        // 同时高亮缺失的字段
        highlightMissingFields(basicValidation.missingFields);
        
        return false;
    }
    
    return true;
}

// 高亮显示缺失的必填字段
function highlightMissingFields(missingFieldNames) {
    // 清除之前的高亮
    document.querySelectorAll('.form-group.has-error').forEach(group => {
        group.classList.remove('has-error');
    });
    
    // 字段名到ID的映射
    const fieldMapping = {
        'Country': 'country',
        'Family Name': 'family-name',
        'Given Name': 'given-name',
        'Gender': 'gender',
        'Phone Number': 'phone-number',
        'ID Number': 'id-number',
        'Health Facility': 'health-facility',
        'HIV Status': null  // HIV Status是单选按钮组
    };
    
    // 为缺失的字段添加高亮
    missingFieldNames.forEach(fieldName => {
        const fieldId = fieldMapping[fieldName];
        if (fieldId) {
            const field = document.getElementById(fieldId);
            if (field) {
                const formGroup = field.closest('.form-group');
                if (formGroup) {
                    formGroup.classList.add('has-error');
                }
            }
        } else if (fieldName === 'HIV Status') {
            // HIV Status是单选按钮组，高亮整个radio-group
            const radioGroup = document.querySelector('input[name="hiv-status"]')?.closest('.form-group');
            if (radioGroup) {
                radioGroup.classList.add('has-error');
            }
        }
    });
}

// ==================== Form Data Collection ====================
function collectFormData() {
    // Basic module data
    const countryCode = document.getElementById('phone-code')?.value || '+86';
    const contactCountryCode = document.getElementById('contact-code')?.value || '+86';
    
    formState.formData.patient = {
        recordNumber: document.getElementById('patient-record-number')?.value || '',
        country: document.getElementById('country')?.value || '',
        familyName: document.getElementById('family-name')?.value || '',
        givenName: document.getElementById('given-name')?.value || '',
        gender: document.getElementById('gender')?.value || '',
        dateOfBirth: document.getElementById('date-of-birth')?.value || '',
        age: document.getElementById('age')?.value || '',
        phoneCode: countryCode,
        phoneNumber: document.getElementById('phone-number')?.value || '',
        idNumber: document.getElementById('id-number')?.value || '',
        healthFacility: document.getElementById('health-facility')?.value || '',
        contactName: document.getElementById('contact-name')?.value || '',
        contactCode: contactCountryCode,
        contactNumber: document.getElementById('contact-number')?.value || ''
    };
    
    // Address data
    formState.formData.address = {
        state: document.getElementById('state')?.value || '',
        district: document.getElementById('district')?.value || '',
        town: document.getElementById('town')?.value || ''
    };
    
    // Visit data
    const firstVisit = document.querySelector('input[name="first-visit"]:checked')?.value;
    formState.formData.visit = {
        visitDate: document.getElementById('visit-date')?.value || '',
        visitTime: document.getElementById('visit-time')?.value || ''
    };
    if (firstVisit !== undefined) {
        formState.formData.visit.firstVisit = firstVisit === 'yes';
    }
    
    // Medical status
    const pregnant = document.querySelector('input[name="pregnant"]:checked')?.value;
    const breastfeeding = document.querySelector('input[name="breastfeeding"]:checked')?.value;
    const hivStatus = document.querySelector('input[name="hiv-status"]:checked')?.value;

    formState.formData.medicalStatus = {
        hivStatus: hivStatus || 'unknown',
        hivResultDate: document.getElementById('hiv-result-date')?.value || ''
    };
    if (pregnant !== undefined) {
        formState.formData.medicalStatus.pregnant = pregnant === 'yes';
    }
    if (breastfeeding !== undefined) {
        formState.formData.medicalStatus.breastfeeding = breastfeeding === 'yes';
    }
    
    // Cervix history
    const cervixFamilyHistory = document.querySelector('input[name="cervix-family-history"]:checked')?.value;
    const firstScreening = document.querySelector('input[name="first-screening"]:checked')?.value;

    formState.formData.cervixHistory = {};
    if (cervixFamilyHistory !== undefined) {
        formState.formData.cervixHistory.familyHistory = cervixFamilyHistory === 'yes';
    }
    if (firstScreening !== undefined) {
        formState.formData.cervixHistory.isFirstScreening = firstScreening === 'yes';
    };
    
    // Past screening
    const screeningMethods = Array.from(document.querySelectorAll('input[name="screening-method"]:checked'))
        .map(cb => cb.value);
    const pastResult = document.querySelector('input[name="past-screening-result"]:checked')?.value;
    
    formState.formData.pastScreening = {
        methods: screeningMethods,
        result: pastResult || ''
    };
    
    // Treatment
    const treatmentPerformed = document.querySelector('input[name="treatment-performed"]:checked')?.value;
    const treatmentTypes = Array.from(document.querySelectorAll('input[name="treatment-type"]:checked'))
        .map(cb => cb.value);

    formState.formData.treatment = {
        types: treatmentTypes,
        lastScreeningDate: document.getElementById('last-screening-date')?.value || '',
        lastTreatmentDate: document.getElementById('last-treatment-date')?.value || ''
    };
    if (treatmentPerformed !== undefined) {
        formState.formData.treatment.performed = treatmentPerformed === 'yes';
    }
    
    // HPV Screening (PRD 3.5.5.2)
    const hpvSamplingMethods = Array.from(document.querySelectorAll('input[name="hpv-sampling-method"]:checked'))
        .map(cb => cb.value);
    const hpvPositiveTypes = Array.from(document.querySelectorAll('input[name="hpv-positive-type"]:checked'))
        .map(cb => cb.value);

    formState.formData.hpvScreening = {
        sampleDate: document.getElementById('hpv-sample-date')?.value || '',
        resultDate: document.getElementById('hpv-result-date')?.value || '',
        samplingMethods: hpvSamplingMethods,
        clinicalInfo: document.getElementById('hpv-clinical-info')?.value || '',
        status: document.querySelector('input[name="hpv-status"]:checked')?.value || '',
        positiveTypes: hpvPositiveTypes,
        positiveTypeOther: document.getElementById('hpv-positive-type-other')?.value || '',
        // Called on 1
        call1Date: document.getElementById('hpv-call1-date')?.value || '',
        call1Status: document.querySelector('input[name="hpv-call1-status"]:checked')?.value || '',
        call1AppointmentDate: document.getElementById('hpv-call1-appointment-date')?.value || '',
        // Called on 2
        call2Date: document.getElementById('hpv-call2-date')?.value || '',
        call2Status: document.querySelector('input[name="hpv-call2-status"]:checked')?.value || '',
        call2AppointmentDate: document.getElementById('hpv-call2-appointment-date')?.value || '',
        // Called on 3
        call3Date: document.getElementById('hpv-call3-date')?.value || '',
        call3Status: document.querySelector('input[name="hpv-call3-status"]:checked')?.value || '',
        call3AppointmentDate: document.getElementById('hpv-call3-appointment-date')?.value || ''
    };
    
    // VIA (PRD 3.5.5.3)
    const viaPerformed = document.querySelector('input[name="via-performed"]:checked')?.value;
    const viaImageTaken = document.querySelector('input[name="via-image"]:checked')?.value;

    formState.formData.via = {
        visitDate: document.getElementById('via-visit-date')?.value || '',
        performDate: document.getElementById('via-perform-date')?.value || '',
        type: document.querySelector('input[name="via-type"]:checked')?.value || '',
        resultDate: document.getElementById('via-result-date')?.value || '',
        result: document.querySelector('input[name="via-result"]:checked')?.value || '',
        transformationZone: document.querySelector('input[name="via-transformation"]:checked')?.value || ''
    };
    if (viaPerformed !== undefined) {
        formState.formData.via.performed = viaPerformed === 'yes';
    }
    if (viaImageTaken !== undefined) {
        formState.formData.via.imageTaken = viaImageTaken === 'yes';
    }
    
    // Prevented Treatment (PRD 3.5.5.4)
    const preventTreatmentPerformed = document.querySelector('input[name="prevent-treatment-performed"]:checked')?.value;

    formState.formData.preventTreatment = {
        date: document.getElementById('prevent-treatment-date')?.value || '',
        type: document.querySelector('input[name="prevent-treatment-type"]:checked')?.value || ''
    };
    if (preventTreatmentPerformed !== undefined) {
        formState.formData.preventTreatment.performed = preventTreatmentPerformed === 'yes';
    }
    
    // Cervix Biopsy (PRD 3.5.5.5)
    const cervixBiopsyPerformed = document.querySelector('input[name="cervix-biopsy-performed"]:checked')?.value;
    const cervixBiopsyResult = document.querySelector('input[name="cervix-biopsy-result"]:checked')?.value;

    formState.formData.cervixBiopsy = {
        date: document.getElementById('cervix-biopsy-date')?.value || '',
        result: cervixBiopsyResult || '',
        resultAbnormalDetail: document.getElementById('cervix-biopsy-abnormal-detail')?.value || '',
        confirmedCervicalCancer: document.getElementById('cervix-confirmed-cancer')?.checked || false
    };
    if (cervixBiopsyPerformed !== undefined) {
        formState.formData.cervixBiopsy.performed = cervixBiopsyPerformed === 'yes';
    }
    
    // Cervix Disposition (PRD 3.5.5.6)
    const cervixDisposition = document.querySelector('input[name="cervix-disposition"]:checked')?.value;

    formState.formData.cervixDisposition = {
        disposition: cervixDisposition || '',
        referredTo: document.getElementById('cervix-referred-to')?.value || '',
        referralReason: document.querySelector('input[name="cervix-referral-reason"]:checked')?.value || '',
        referralReasonOther: document.getElementById('cervix-referral-reason-other')?.value || '',
        nextVisitDate: document.getElementById('cervix-next-visit')?.value || ''
    };
    
    // Breast Screening (3.5.6.1)
    const breastFamilyHistory = document.querySelector('input[name="breast-family-history"]:checked')?.value;
    const cbeExam = document.querySelector('input[name="cbe-exam"]:checked')?.value;
    const cbeAbnormalFindings = Array.from(document.querySelectorAll('input[name="cbe-findings"]:checked'))
        .map(cb => cb.value);
    const cbeDiagnosis = Array.from(document.querySelectorAll('input[name="cbe-diagnosis"]:checked'))
        .map(cb => cb.value);
    const cbeManagement = Array.from(document.querySelectorAll('input[name="cbe-management"]:checked'))
        .map(cb => cb.value);
    
    formState.formData.breastScreening = {
        cbeExam: cbeExam || '',
        abnormalFindings: cbeAbnormalFindings,
        abnormalDetail: document.getElementById('cbe-other-finding-detail')?.value || '',
        // Mass details (up to 3) - HTML uses 'mass1-location' etc.
        mass1: {
            location: document.querySelector('input[name="mass1-location"]:checked')?.value || '',
            clockFace: document.getElementById('mass1-clock')?.value || '',
            distance: document.getElementById('mass1-distance')?.value || '',
            size: document.getElementById('mass1-size')?.value || '',
            x: document.getElementById('mass1-x')?.value || ''
        },
        mass2: {
            location: document.querySelector('input[name="mass2-location"]:checked')?.value || '',
            clockFace: document.getElementById('mass2-clock')?.value || '',
            distance: document.getElementById('mass2-distance')?.value || '',
            size: document.getElementById('mass2-size')?.value || '',
            x: document.getElementById('mass2-x')?.value || ''
        },
        mass3: {
            location: document.querySelector('input[name="mass3-location"]:checked')?.value || '',
            clockFace: document.getElementById('mass3-clock')?.value || '',
            distance: document.getElementById('mass3-distance')?.value || '',
            size: document.getElementById('mass3-size')?.value || '',
            x: document.getElementById('mass3-x')?.value || ''
        },
        // Nipple retraction details
        nippleRetractionDetail: document.getElementById('nipple-retraction-detail')?.value || '',
        // Nipple discharge
        nippleDischarge: document.querySelector('input[name="nipple-discharge-type"]:checked')?.value || '',
        nippleDischargeOther: document.getElementById('nipple-discharge-other')?.value || '',
        // Skin changes
        skinChangesType: document.querySelector('input[name="skin-changes-type"]:checked')?.value || '',
        // Lymphadenopathy - HTML uses 'lymph-cervical', 'lymph-axillary' etc.
        lymphCervical: document.querySelector('input[name="lymph-cervical"]:checked')?.value || '',
        lymphSupraclavicular: document.querySelector('input[name="lymph-supraclavicular"]:checked')?.value || '',
        lymphInfraclavicular: document.querySelector('input[name="lymph-infraclavicular"]:checked')?.value || '',
        lymphAxillary: document.querySelector('input[name="lymph-axillary"]:checked')?.value || '',
        // Diagnosis and management
        diagnosis: cbeDiagnosis,
        diagnosisOther: document.getElementById('cbe-diagnosis-other')?.value || '',
        management: cbeManagement
    };
    if (breastFamilyHistory !== undefined) {
        formState.formData.breastScreening.familyHistory = breastFamilyHistory === 'yes';
    }
    
    // Clinical Breast Exam (backward compatibility)
    formState.formData.cbe = {
        date: document.getElementById('cbe-date')?.value || '',
        findings: document.getElementById('cbe-findings')?.value || '',
        exam: cbeExam || '',
        abnormalFindings: cbeAbnormalFindings
    };
    
    // Breast Ultrasound (3.5.6.2)
    const ultrasoundPerformed = document.querySelector('input[name="breast-ultrasound-performed"]:checked')?.value;
    const usDiagnosis = Array.from(document.querySelectorAll('input[name="breast-us-diagnosis"]:checked'))
        .map(cb => cb.value);
    const usMassSelect = Array.from(document.querySelectorAll('input[name="breast-us-mass-select"]:checked'))
        .map(cb => cb.value);

    formState.formData.breastUltrasound = {
        date: document.getElementById('breast-ultrasound-date')?.value || '',
        diagnosis: usDiagnosis,
        diagnosisOther: document.getElementById('breast-us-other-detail')?.value || '',
        massSelect: usMassSelect,
        massSelectOther: document.getElementById('breast-us-mass-other')?.value || '',
        maxCorticalThickness: document.getElementById('breast-ultrasound-cortical')?.value || ''
    };
    if (ultrasoundPerformed !== undefined) {
        formState.formData.breastUltrasound.performed = ultrasoundPerformed === 'yes';
    }
    
    // Breast Biopsy (3.5.6.3)
    const breastBiopsyPerformed = document.querySelector('input[name="breast-biopsy-performed"]:checked')?.value;
    const breastBiopsyResult = document.querySelector('input[name="breast-biopsy-result"]:checked')?.value;
    const confirmedCancer = document.getElementById('breast-confirmed-cancer')?.checked || false;

    formState.formData.breastBiopsy = {
        date: document.getElementById('breast-biopsy-date')?.value || '',
        result: breastBiopsyResult || '',
        resultAbnormalDetail: document.getElementById('breast-biopsy-abnormal-detail')?.value || '',
        confirmedCancer: confirmedCancer
    };
    if (breastBiopsyPerformed !== undefined) {
        formState.formData.breastBiopsy.performed = breastBiopsyPerformed === 'yes';
    }
    
    // Breast Disposition (3.5.6.4)
    const breastDisposition = document.querySelector('input[name="breast-disposition"]:checked')?.value;
    
    formState.formData.breastDisposition = {
        disposition: breastDisposition || '',
        referredTo: document.getElementById('breast-referred-to')?.value || '',
        referralReason: document.querySelector('input[name="breast-referral-reason"]:checked')?.value || '',
        referralReasonOther: document.getElementById('breast-referral-reason-other')?.value || '',
        nextVisitDate: document.getElementById('breast-next-visit')?.value || ''
    };
    
    // Follow Up
    // Cancer Follow Up (3.5.7)
    const cancerSiteCervix = document.getElementById('cancer-site-cervix')?.checked || false;
    const cancerSiteBreast = document.getElementById('cancer-site-breast')?.checked || false;
    
    const cervicalTreatmentTypes = Array.from(document.querySelectorAll('input[name="cervical-treatment-type"]:checked'))
        .map(cb => cb.value);
    const cervicalTreatmentOther = document.getElementById('cervical-treatment-other')?.value || '';
    
    const breastTreatmentTypes = Array.from(document.querySelectorAll('input[name="breast-treatment-type"]:checked'))
        .map(cb => cb.value);
    const breastTreatmentOther = document.getElementById('breast-treatment-other')?.value || '';
    
    formState.formData.cancerFollowUp = {
        consultationDate: document.getElementById('cancer-consultation-date')?.value || '',
        diagnosisDate: document.getElementById('cancer-diagnosis-date')?.value || '',
        cancerSite: {
            cervix: cancerSiteCervix,
            breast: cancerSiteBreast
        },
        cervicalCancer: {
            diagnosis: document.getElementById('cervical-cancer-diagnosis')?.value || '',
            treatmentStartDate: document.getElementById('cervical-treatment-start-date')?.value || '',
            treatmentTypes: cervicalTreatmentTypes,
            treatmentOther: cervicalTreatmentOther
        },
        breastCancer: {
            diagnosis: document.getElementById('breast-cancer-diagnosis')?.value || '',
            treatmentStartDate: document.getElementById('breast-treatment-start-date')?.value || '',
            treatmentTypes: breastTreatmentTypes,
            treatmentOther: breastTreatmentOther
        }
    };
}

// ==================== Button Actions ====================
async function saveForm() {
    console.log('saveForm() called'); // 调试日志
    
    // 验证表单，如果失败会显示错误信息
    if (!validateForm()) {
        // validateForm() 内部会调用 showToast 或 showModal 显示错误
        console.log('Validation failed');
        return;
    }
    
    // 编辑模式：使用现有记录编号，不生成新编号
    if (formState.isEditMode && formState.editRecordId) {
        formState.currentRecordNumber = formState.editRecordId;
        // 确保DOM中的记录编号字段与编辑的记录ID一致
        const recordNumberField = document.getElementById('patient-record-number');
        if (recordNumberField) {
            recordNumberField.value = formState.editRecordId;
        }
        console.log('Edit mode: using existing record number:', formState.editRecordId);
    }
    // 新建模式：只有在保存时才生成正式的记录编号（递增序列）
    else if (!formState.currentRecordNumber) {
        // 生成正式编号并保存到localStorage
        const finalNumber = await generatePatientRecordNumber();
        formState.currentRecordNumber = finalNumber;
        
        // 将正式编号设置到字段中
        const recordNumberField = document.getElementById('patient-record-number');
        if (recordNumberField) {
            recordNumberField.value = finalNumber;
        }
        console.log('Formal record number generated:', finalNumber);
    }
    
    collectFormData();
    
    // 编辑模式：确保formData中的记录编号与编辑的记录ID一致
    if (formState.isEditMode && formState.editRecordId) {
        formState.formData.patient.recordNumber = formState.editRecordId;
    }
    
    // Save to Supabase + localStorage
    const saved = await saveRecordToStorage(formState.formData, false);
    
    if (saved) {
        // 保存成功，显示提示并跳转
        alert('✅ Record saved successfully!\n\nRedirecting to home page...');
        // 延迟跳转，让用户看到成功提示
        setTimeout(() => {
            window.location.href = 'index.html?t=' + Date.now();
        }, 2000);
    } else {
        // 保存失败，显示错误提示
        alert('❌ Error: Failed to save record.\n\nPlease check your input and try again.');
    }
}

function exitForm() {
    // 检查是否有填写的数据（简单的检查：姓名或ID是否有值）
    const familyName = document.getElementById('family-name')?.value || '';
    const givenName = document.getElementById('given-name')?.value || '';
    const idNumber = document.getElementById('id-number')?.value || '';
    
    const hasUnsavedChanges = familyName || givenName || idNumber;
    
    let confirmMessage = 'Are you sure you want to exit?';
    
    if (hasUnsavedChanges) {
        confirmMessage = '⚠️ Warning: You have unsaved changes!\n\n' +
                        'Are you sure you want to exit without saving?\n' +
                        'All entered data will be lost.';
    } else {
        confirmMessage = 'Are you sure you want to exit?\n' +
                        'Any unsaved changes will be lost.';
    }
    
    if (confirm(confirmMessage)) {
        showModal('Exit', 'Exiting... Redirecting to home page.');
        setTimeout(() => {
            window.location.href = 'index.html?t=' + Date.now();
        }, 1000);
    }
}

async function completeRecord() {
    // 先验证表单
    if (!validateForm()) {
        return;
    }
    
    // 完成前确认提示：数据完成后将无法修改
    const confirmComplete = confirm(
        'Are you sure to complete this record?\n\n' +
        '⚠️ Warning: After completion, the data cannot be changed!\n\n' +
        'Click "OK" to complete, or "Cancel" to continue editing.'
    );
    
    if (!confirmComplete) {
        return; // 用户取消完成操作
    }
    
    // 编辑模式：使用现有记录编号，不生成新编号
    if (formState.isEditMode && formState.editRecordId) {
        formState.currentRecordNumber = formState.editRecordId;
        // 确保DOM中的记录编号字段与编辑的记录ID一致
        const recordNumberField = document.getElementById('patient-record-number');
        if (recordNumberField) {
            recordNumberField.value = formState.editRecordId;
        }
        console.log('Edit mode (complete): using existing record number:', formState.editRecordId);
    }
    // 新建模式：只有在保存时才生成正式的记录编号（递增序列）
    else if (!formState.currentRecordNumber) {
        // 生成正式编号并保存到localStorage
        const finalNumber = await generatePatientRecordNumber();
        formState.currentRecordNumber = finalNumber;
        
        // 将正式编号设置到字段中
        const recordNumberField = document.getElementById('patient-record-number');
        if (recordNumberField) {
            recordNumberField.value = finalNumber;
        }
        console.log('Formal record number generated for complete:', finalNumber);
    }
    
    collectFormData();
    
    // 编辑模式：确保formData中的记录编号与编辑的记录ID一致
    if (formState.isEditMode && formState.editRecordId) {
        formState.formData.patient.recordNumber = formState.editRecordId;
    }
    
    formState.isComplete = true;
    
    // Save to Supabase + localStorage with completed status
    const saved = await saveRecordToStorage(formState.formData, true);
    
    if (saved) {
        // 完成成功，显示提示
        showModal(
            'Record Completed',
            'Record has been completed successfully!\n\n' +
            'This record is now locked and cannot be edited.\n' +
            'Redirecting to home page...'
        );
        
        // 延迟跳转，让用户看到成功提示
        setTimeout(() => {
            window.location.href = 'index.html?t=' + Date.now();
        }, 2500);
    } else {
        // 保存失败，显示错误提示
        showModal('Error', 'Failed to complete record. Please try again.');
    }
}

// ==================== Date Field Initialization ====================
function initEmptyDateFields() {
    // All date fields should be empty by default except visit-date (PRD 3.5.5)
    const dateFields = [
        // Basic module
        'hiv-result-date',
        'last-screening-date',
        'last-treatment-date',
        // Cervix History
        // HPV Screening (3.5.5.2)
        'hpv-sample-date',
        'hpv-result-date',
        // HPV Follow Up Calls - Called on 1
        'hpv-call1-date',
        'hpv-call1-appointment-date',
        // HPV Follow Up Calls - Called on 2
        'hpv-call2-date',
        'hpv-call2-appointment-date',
        // HPV Follow Up Calls - Called on 3
        'hpv-call3-date',
        'hpv-call3-appointment-date',
        // VIA (3.5.5.3)
        'via-visit-date',
        'via-perform-date',
        'via-result-date',
        // Prevented Treatment (3.5.5.4)
        'prevent-treatment-date',
        // Cervix Biopsy (3.5.5.5)
        'cervix-biopsy-date',
        // Cervix Disposition (3.5.5.6)
        'cervix-next-visit',
        // Breast module (3.5.6)
        'breast-us-date',
        'breast-biopsy-date',
        'breast-next-visit',
        // Follow up
        'followup-date'
    ];

    dateFields.forEach(fieldId => {
        const field = document.getElementById(fieldId);
        if (field) {
            field.value = '';
        }
    });
}

// ==================== Event Listeners ====================
function setupEventListeners() {
    // Tab navigation
    elements.tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            switchTab(tab.dataset.tab);
        });
    });
    
    // Button actions
    if (elements.btnSave) {
        elements.btnSave.addEventListener('click', saveForm);
    }
    
    if (elements.btnExit) {
        elements.btnExit.addEventListener('click', exitForm);
    }
    
    if (elements.btnComplete) {
        elements.btnComplete.addEventListener('click', completeRecord);
    }
    
    // Modal controls
    if (elements.modalClose) {
        elements.modalClose.addEventListener('click', hideModal);
    }
    
    if (elements.modalOk) {
        elements.modalOk.addEventListener('click', hideModal);
    }
    
    if (elements.modalOverlay) {
        elements.modalOverlay.addEventListener('click', (e) => {
            if (e.target === elements.modalOverlay) {
                hideModal();
            }
        });
    }
    
    // Logout button
    if (elements.navLogout) {
        elements.navLogout.addEventListener('click', (e) => {
            e.preventDefault();
            if (confirm('Are you sure you want to logout?')) {
                handleLogout(); // 使用新添加的函数
            }
        });
    }
    
    // Conditional field listeners
    setupConditionalListeners();
    
    // Date of Birth listener for auto-calculating age
    setupDateOfBirthListener();
    
    // Initialize conditional fields immediately (don't wait for window.load)
    updateConditionalFields();
}

// 在 init 之前注册模态框事件监听，确保错误提示框可以正常交互
function setupModalEventListeners() {
    // Modal controls
    if (elements.modalClose) {
        elements.modalClose.addEventListener('click', hideModal);
    }
    
    if (elements.modalOk) {
        elements.modalOk.addEventListener('click', function() {
            // 如果当前是记录加载失败的错误状态，点击OK返回主页
            if (formState.isViewMode || formState.isEditMode) {
                if (document.getElementById('modal-title')?.textContent === 'Error') {
                    window.location.href = 'index.html?t=' + Date.now();
                    return;
                }
            }
            hideModal();
        });
    }
    
    if (elements.modalOverlay) {
        elements.modalOverlay.addEventListener('click', (e) => {
            if (e.target === elements.modalOverlay) {
                hideModal();
            }
        });
    }
}

// ==================== Date Input Wrapper ====================
// 动态为所有 <input type="date"> 添加 date-input-wrapper 包装，显示 yyyy/mm/dd 格式提示
function wrapDateInputs() {
    const dateInputs = document.querySelectorAll('input[type="date"]');
    dateInputs.forEach(input => {
        // 跳过已经被包装过的
        if (input.closest('.date-input-wrapper')) return;
        
        const wrapper = document.createElement('div');
        wrapper.className = 'date-input-wrapper';
        
        const hint = document.createElement('span');
        hint.className = 'date-format-hint';
        hint.textContent = 'YYYY/MM/DD';
        
        // 将 input 包装在 wrapper 中
        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);
        wrapper.appendChild(hint);
    });
}

// ==================== Initialize ====================
async function init() {
    console.log('=== Page Loaded ===');
    
    // 为所有 date input 添加 date-input-wrapper 包装，显示格式提示
    wrapDateInputs();
    
    // 优先注册模态框事件监听（必须在 URL 参数处理之前），确保错误提示框可以交互
    setupModalEventListeners();
    
    // 检查 URL 参数
    const urlParams = new URLSearchParams(window.location.search);
    const editRecordId = urlParams.get('edit');
    const viewRecordId = urlParams.get('view');
    
    if (viewRecordId) {
        // 查看模式：加载现有记录（只读）
        formState.isViewMode = true;
        formState.viewRecordId = viewRecordId;
        console.log('View mode: Loading record', viewRecordId);
        
        // 加载记录数据并填充表单
        const loaded = await loadRecordForViewing(viewRecordId);
        if (!loaded) {
            showModal('Error', 'Record not found! Please go back to home page and try again.');
            return;
        }
        
        // 设置表单为只读模式
        setFormReadOnly();
        
        // 更新页面标题
        document.title = `View Record - ${viewRecordId}`;
        const pageTitle = document.querySelector('.page-title h2');
        if (pageTitle) {
            pageTitle.textContent = `View Record: ${viewRecordId}`;
        }
    } else if (editRecordId) {
        // 编辑模式：加载现有记录
        formState.isEditMode = true;
        formState.editRecordId = editRecordId;
        console.log('Edit mode: Loading record', editRecordId);
        
        // 加载记录数据并填充表单
        const loaded = await loadRecordForEditing(editRecordId);
        if (!loaded) {
            showModal('Error', 'Record not found! Please go back to home page and try again.');
            return;
        }
        
        // 更新页面标题
        document.title = `Edit Record - ${editRecordId}`;
        const pageTitle = document.querySelector('.page-title h2');
        if (pageTitle) {
            pageTitle.textContent = `Edit Record: ${editRecordId}`;
        }
    } else {
        // 新建模式：初始化序列号和默认日期
        console.log('New record mode');
        await initializeRecordSequences();
        
        // Auto-generate patient record number (preview only, don't increment sequence)
        const recordNumberField = document.getElementById('patient-record-number');
        if (recordNumberField) {
            recordNumberField.value = await previewPatientRecordNumber();
        }
        
        // Set default visit date to today
        const visitDateField = document.getElementById('visit-date');
        if (visitDateField) {
            visitDateField.value = new Date().toISOString().split('T')[0];
        }
        
        // Set default visit time
        const visitTimeField = document.getElementById('visit-time');
        if (visitTimeField) {
            const now = new Date();
            visitTimeField.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        }
        
        // Initialize all other date fields to empty
        initEmptyDateFields();
    }
    
    setupEventListeners();
    
    // Load countries and setup country-based dropdowns
    // 注意：在编辑/查看模式下，loadRecordForEditing/Viewing 已经加载了国家和设施数据
    // 这里再次调用是为了确保所有下拉框都有正确的选项
    loadCountries();
    setupCountryListeners();
    setupRadioToggle();
    
    console.log('New Record module initialized');
    console.log('saveForm function exists:', typeof saveForm === 'function');
    console.log('exitForm function exists:', typeof exitForm === 'function');
    console.log('completeRecord function exists:', typeof completeRecord === 'function');
    
    // Scroll to top button
    const scrollBtn = document.getElementById('scroll-to-top');
    if (scrollBtn) {
        window.addEventListener('scroll', () => {
            scrollBtn.classList.toggle('show', window.scrollY > 50);
        });
        scrollBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
}

// ==================== Load Record for Editing ====================
async function loadRecordForEditing(recordId) {
    try {
        let record = null;
        
        // 1. Try Supabase first
        const supabaseClient = window.__supabase;
        if (supabaseClient) {
            const { data, error } = await supabaseClient
                .from('medical_surveys')
                .select('survey_data')
                .eq('record_id', recordId)
                .limit(1);
            
            if (!error && data && data.length > 0 && data[0].survey_data) {
                record = data[0].survey_data;
                console.log('Record loaded from Supabase:', recordId);
            } else if (error) {
                console.warn('Supabase query error:', error);
            }
        }
        
        // 2. Fallback to localStorage
        if (!record) {
            const storedRecords = localStorage.getItem(RECORDS_KEY);
            if (storedRecords) {
                const records = JSON.parse(storedRecords);
                record = records.find(r => r.id === recordId);
            }
        }
        
        if (!record) {
            console.error('Record not found in Supabase or localStorage:', recordId);
        }
        
        if (!record) {
            console.error('Record not found:', recordId);
            return false;
        }
        
        console.log('Loading record for editing:', record);
        
        formState.currentRecordNumber = record.id;
        
        // 兼容旧版本记录：如果没有 formData，从基本字段构造
        if (!record.formData) {
            console.warn('Record has no formData, constructing minimal formData from basic fields');
            record.formData = {
                patient: {
                    recordNumber: record.id || '',
                    familyName: '',
                    givenName: record.name || '',
                    healthFacility: record.hospital || ''
                },
                address: {},
                visit: {
                    visitDate: record.created || ''
                },
                medicalStatus: {},
                cervixHistory: {},
                pastScreening: {},
                treatment: {},
                hpvScreening: {},
                via: {},
                preventTreatment: {},
                cervixBiopsy: {},
                cervixDisposition: {},
                breastScreening: {},
                cbe: {},
                breastUltrasound: {},
                breastBiopsy: {},
                breastDisposition: {},
                cancerFollowUp: {}
            };
        }
        
        const fd = record.formData;
        
        // 声明 storedCountry 在 if 块外部，以便闭包可以访问
        let storedCountry = null;
        
        // 1. Basic info
        if (fd.patient) {
            storedCountry = fd.patient.country;
            
            // 确保国家下拉框已加载
            loadCountries();
            
            const countrySelect = document.getElementById('country');
            
            // 调试日志
            console.log('Loading country. Stored value:', storedCountry);
            console.log('Country dropdown element:', countrySelect);
            console.log('Country dropdown options:', countrySelect ? countrySelect.options.length : 0);
            
            // 设置国家值
            if (countrySelect && storedCountry) {
                // 检查该值是否存在于下拉选项中
                const optionExists = Array.from(countrySelect.options).some(opt => opt.value === storedCountry);
                console.log('Country option exists:', optionExists);
                
                if (optionExists) {
                    // 方法1：直接设置value
                    countrySelect.value = storedCountry;
                    console.log('Method 1 - Country set to:', countrySelect.value);
                    
                    // 方法2：如果方法1失败，尝试设置selectedIndex
                    if (countrySelect.value !== storedCountry) {
                        for (let i = 0; i < countrySelect.options.length; i++) {
                            if (countrySelect.options[i].value === storedCountry) {
                                countrySelect.selectedIndex = i;
                                console.log('Method 2 - Set selectedIndex to:', i);
                                break;
                            }
                        }
                    }
                    
                    // 触发change事件
                    countrySelect.dispatchEvent(new Event('change'));
                    console.log('Change event dispatched. Final value:', countrySelect.value);
                    
                    // 更新依赖的下拉框
                    updatePhoneCodes(storedCountry);
                    loadHealthFacilities(storedCountry);
                    loadRegions(storedCountry);
                } else {
                    console.warn('Country code not found in dropdown:', storedCountry);
                    // 尝试通过name查找
                    for (let i = 0; i < countrySelect.options.length; i++) {
                        console.log('Option', i, ':', countrySelect.options[i].value, countrySelect.options[i].textContent);
                    }
                }
            } else {
                console.error('Cannot set country - countrySelect:', countrySelect, 'storedCountry:', storedCountry);
            }
            
            // 设置其他字段
            setFieldValue('patient-record-number', fd.patient.recordNumber);
            setFieldValue('family-name', fd.patient.familyName);
            setFieldValue('given-name', fd.patient.givenName);
            setFieldValue('gender', fd.patient.gender);
            setFieldValue('date-of-birth', fd.patient.dateOfBirth);
            setFieldValue('age', fd.patient.age);
            setFieldValue('phone-number', fd.patient.phoneNumber);
            setFieldValue('id-number', fd.patient.idNumber);
            setFieldValue('contact-name', fd.patient.contactName);
            setFieldValue('contact-number', fd.patient.contactNumber);
            
            // 设置依赖字段
            setTimeout(() => {
                setFieldValue('phone-code', fd.patient.phoneCode);
                setFieldValue('contact-code', fd.patient.contactCode);
                setFieldValue('health-facility', fd.patient.healthFacility);
                console.log('Dependent fields set. Country value now:', document.getElementById('country')?.value);
            }, 100);
        }
        
        // 2. Address (需要在regions加载完成后设置)
        if (fd.address) {
            setTimeout(() => {
                setFieldValue('state', fd.address.state);
                setFieldValue('district', fd.address.district);
                setFieldValue('town', fd.address.town);
                console.log('Address loaded:', fd.address);
            }, 300);
        }
        
        // 持续确保country值正确设置（防止被其他代码重置）
        const ensureCountrySet = () => {
            const countrySelect = document.getElementById('country');
            if (countrySelect && storedCountry) {
                if (countrySelect.value !== storedCountry) {
                    console.log('Re-setting country to:', storedCountry, '(was:', countrySelect.value + ')');
                    countrySelect.value = storedCountry;
                    
                    // 确保依赖的下拉框也正确加载
                    updatePhoneCodes(storedCountry);
                    loadHealthFacilities(storedCountry);
                    loadRegions(storedCountry);
                    
                    // 重新设置address
                    setTimeout(() => {
                        if (fd.address && fd.address.state) {
                            setFieldValue('state', fd.address.state);
                        }
                    }, 100);
                }
            }
        };
        
        // 立即执行一次
        ensureCountrySet();
        
        // 每隔500ms检查一次，持续5秒
        const countryCheckInterval = setInterval(() => {
            ensureCountrySet();
        }, 500);
        
        setTimeout(() => {
            clearInterval(countryCheckInterval);
            console.log('Country check interval cleared');
        }, 5000);
        
        // 3. Visit info
        if (fd.visit) {
            if (fd.visit.firstVisit !== undefined) {
                setRadioValue('first-visit', fd.visit.firstVisit ? 'yes' : 'no');
            }
            setFieldValue('visit-date', fd.visit.visitDate);
            setFieldValue('visit-time', fd.visit.visitTime);
        }
        
        // 4. Medical status
        if (fd.medicalStatus) {
            if (fd.medicalStatus.pregnant !== undefined) {
                setRadioValue('pregnant', fd.medicalStatus.pregnant ? 'yes' : 'no');
            }
            if (fd.medicalStatus.breastfeeding !== undefined) {
                setRadioValue('breastfeeding', fd.medicalStatus.breastfeeding ? 'yes' : 'no');
            }
            setRadioValue('hiv-status', fd.medicalStatus.hivStatus);
            setFieldValue('hiv-result-date', fd.medicalStatus.hivResultDate);
        }
        
        // 5. Cervix history
        if (fd.cervixHistory) {
            if (fd.cervixHistory.familyHistory !== undefined) {
                setRadioValue('cervix-family-history', fd.cervixHistory.familyHistory ? 'yes' : 'no');
            }
            if (fd.cervixHistory.isFirstScreening !== undefined) {
                setRadioValue('first-screening', fd.cervixHistory.isFirstScreening ? 'yes' : 'no');
            }
        }
        
        // 6. Past screening
        if (fd.pastScreening) {
            setCheckboxValues('screening-method', fd.pastScreening.methods);
            setRadioValue('past-screening-result', fd.pastScreening.result);
        }
        
        // 7. Treatment
        if (fd.treatment) {
            if (fd.treatment.performed !== undefined) {
                setRadioValue('treatment-performed', fd.treatment.performed ? 'yes' : 'no');
            }
            setCheckboxValues('treatment-type', fd.treatment.types);
            setFieldValue('last-screening-date', fd.treatment.lastScreeningDate);
            setFieldValue('last-treatment-date', fd.treatment.lastTreatmentDate);
        }
        
        // 8-18. Other modules (HPV, VIA, Biopsy, etc.)
        // HPV Screening
        if (fd.hpvScreening) {
            setFieldValue('hpv-sample-date', fd.hpvScreening.sampleDate);
            setFieldValue('hpv-result-date', fd.hpvScreening.resultDate);
            setCheckboxValues('hpv-sampling-method', fd.hpvScreening.samplingMethods);
            setFieldValue('hpv-clinical-info', fd.hpvScreening.clinicalInfo);
            setRadioValue('hpv-status', fd.hpvScreening.status);
            setCheckboxValues('hpv-positive-type', fd.hpvScreening.positiveTypes);
            setFieldValue('hpv-positive-type-other', fd.hpvScreening.positiveTypeOther);
            setFieldValue('hpv-call1-date', fd.hpvScreening.call1Date);
            setRadioValue('hpv-call1-status', fd.hpvScreening.call1Status);
            setFieldValue('hpv-call1-appointment-date', fd.hpvScreening.call1AppointmentDate);
            setFieldValue('hpv-call2-date', fd.hpvScreening.call2Date);
            setRadioValue('hpv-call2-status', fd.hpvScreening.call2Status);
            setFieldValue('hpv-call2-appointment-date', fd.hpvScreening.call2AppointmentDate);
            setFieldValue('hpv-call3-date', fd.hpvScreening.call3Date);
            setRadioValue('hpv-call3-status', fd.hpvScreening.call3Status);
            setFieldValue('hpv-call3-appointment-date', fd.hpvScreening.call3AppointmentDate);
        }
        
        // VIA
        if (fd.via) {
            setFieldValue('via-visit-date', fd.via.visitDate);
            if (fd.via.performed !== undefined) {
                setRadioValue('via-performed', fd.via.performed ? 'yes' : 'no');
            }
            setFieldValue('via-perform-date', fd.via.performDate);
            setRadioValue('via-type', fd.via.type);
            if (fd.via.imageTaken !== undefined) {
                setRadioValue('via-image', fd.via.imageTaken ? 'yes' : 'no');
            }
            setFieldValue('via-result-date', fd.via.resultDate);
            setRadioValue('via-result', fd.via.result);
            setRadioValue('via-transformation', fd.via.transformationZone);
        }
        
        // Prevented Treatment
        if (fd.preventTreatment) {
            if (fd.preventTreatment.performed !== undefined) {
                setRadioValue('prevent-treatment-performed', fd.preventTreatment.performed ? 'yes' : 'no');
            }
            setFieldValue('prevent-treatment-date', fd.preventTreatment.date);
            setRadioValue('prevent-treatment-type', fd.preventTreatment.type);
        }
        
        // Cervix Biopsy
        if (fd.cervixBiopsy) {
            if (fd.cervixBiopsy.performed !== undefined) {
                setRadioValue('cervix-biopsy-performed', fd.cervixBiopsy.performed ? 'yes' : 'no');
            }
            setFieldValue('cervix-biopsy-date', fd.cervixBiopsy.date);
            setRadioValue('cervix-biopsy-result', fd.cervixBiopsy.result);
            setFieldValue('cervix-biopsy-abnormal-detail', fd.cervixBiopsy.resultAbnormalDetail);
            if (fd.cervixBiopsy.confirmedCervicalCancer) {
                setCheckbox('cervix-confirmed-cancer', true);
            }
        }
        
        // Cervix Disposition
        if (fd.cervixDisposition) {
            setRadioValue('cervix-disposition', fd.cervixDisposition.disposition);
            setFieldValue('cervix-referred-to', fd.cervixDisposition.referredTo);
            setRadioValue('cervix-referral-reason', fd.cervixDisposition.referralReason);
            setFieldValue('cervix-referral-reason-other', fd.cervixDisposition.referralReasonOther);
            setFieldValue('cervix-next-visit', fd.cervixDisposition.nextVisitDate);
        }
        
        // Breast Screening (3.5.6.1)
        if (fd.breastScreening) {
            if (fd.breastScreening.familyHistory !== undefined) {
                setRadioValue('breast-family-history', fd.breastScreening.familyHistory ? 'yes' : 'no');
            }
            setRadioValue('cbe-exam', fd.breastScreening.cbeExam);
            setCheckboxValues('cbe-findings', fd.breastScreening.abnormalFindings);
            setFieldValue('cbe-other-finding-detail', fd.breastScreening.abnormalDetail);
            // Mass details - HTML uses 'mass1-location' etc. without 'cbe-' prefix
            if (fd.breastScreening.mass1) {
                setRadioValue('mass1-location', fd.breastScreening.mass1.location);
                setFieldValue('mass1-clock', fd.breastScreening.mass1.clockFace);
                setFieldValue('mass1-distance', fd.breastScreening.mass1.distance);
                setFieldValue('mass1-size', fd.breastScreening.mass1.size);
                setFieldValue('mass1-x', fd.breastScreening.mass1.x);
            }
            if (fd.breastScreening.mass2) {
                setRadioValue('mass2-location', fd.breastScreening.mass2.location);
                setFieldValue('mass2-clock', fd.breastScreening.mass2.clockFace);
                setFieldValue('mass2-distance', fd.breastScreening.mass2.distance);
                setFieldValue('mass2-size', fd.breastScreening.mass2.size);
                setFieldValue('mass2-x', fd.breastScreening.mass2.x);
            }
            if (fd.breastScreening.mass3) {
                setRadioValue('mass3-location', fd.breastScreening.mass3.location);
                setFieldValue('mass3-clock', fd.breastScreening.mass3.clockFace);
                setFieldValue('mass3-distance', fd.breastScreening.mass3.distance);
                setFieldValue('mass3-size', fd.breastScreening.mass3.size);
                setFieldValue('mass3-x', fd.breastScreening.mass3.x);
            }
            setFieldValue('nipple-retraction-detail', fd.breastScreening.nippleRetractionDetail);
            setRadioValue('nipple-discharge-type', fd.breastScreening.nippleDischarge);
            setFieldValue('nipple-discharge-other', fd.breastScreening.nippleDischargeOther);
            setRadioValue('skin-changes-type', fd.breastScreening.skinChangesType);
            setRadioValue('lymph-cervical', fd.breastScreening.lymphCervical);
            setRadioValue('lymph-supraclavicular', fd.breastScreening.lymphSupraclavicular);
            setRadioValue('lymph-infraclavicular', fd.breastScreening.lymphInfraclavicular);
            setRadioValue('lymph-axillary', fd.breastScreening.lymphAxillary);
            setCheckboxValues('cbe-diagnosis', fd.breastScreening.diagnosis);
            setFieldValue('cbe-diagnosis-other', fd.breastScreening.diagnosisOther);
            setCheckboxValues('cbe-management', fd.breastScreening.management);
        }
        
        // CBE (backward compatibility)
        if (fd.cbe) {
            setFieldValue('cbe-findings', fd.cbe.findings);
        }
        
        // Breast Ultrasound (3.5.6.2)
        if (fd.breastUltrasound) {
            if (fd.breastUltrasound.performed !== undefined) {
                setRadioValue('breast-ultrasound-performed', fd.breastUltrasound.performed ? 'yes' : 'no');
            }
            setFieldValue('breast-ultrasound-date', fd.breastUltrasound.date);
            setCheckboxValues('breast-us-diagnosis', fd.breastUltrasound.diagnosis);
            setFieldValue('breast-us-other-detail', fd.breastUltrasound.diagnosisOther);
            setCheckboxValues('breast-us-mass-select', fd.breastUltrasound.massSelect);
            setFieldValue('breast-us-mass-other', fd.breastUltrasound.massSelectOther);
            setFieldValue('breast-ultrasound-cortical', fd.breastUltrasound.maxCorticalThickness);
        }
        
        // Breast Biopsy (3.5.6.3)
        if (fd.breastBiopsy) {
            if (fd.breastBiopsy.performed !== undefined) {
                setRadioValue('breast-biopsy-performed', fd.breastBiopsy.performed ? 'yes' : 'no');
            }
            setFieldValue('breast-biopsy-date', fd.breastBiopsy.date);
            setRadioValue('breast-biopsy-result', fd.breastBiopsy.result);
            setFieldValue('breast-biopsy-abnormal-detail', fd.breastBiopsy.resultAbnormalDetail);
            setCheckbox('breast-confirmed-cancer', fd.breastBiopsy.confirmedCancer);
        }
        
        // Breast Disposition (3.5.6.4)
        if (fd.breastDisposition) {
            setRadioValue('breast-disposition', fd.breastDisposition.disposition);
            setFieldValue('breast-referred-to', fd.breastDisposition.referredTo);
            setRadioValue('breast-referral-reason', fd.breastDisposition.referralReason);
            setFieldValue('breast-referral-reason-other', fd.breastDisposition.referralReasonOther);
            setFieldValue('breast-next-visit', fd.breastDisposition.nextVisitDate);
        }
        
        // Follow Up
        // Cancer Follow Up (3.5.7)
        if (fd.cancerFollowUp) {
            setFieldValue('cancer-consultation-date', fd.cancerFollowUp.consultationDate);
            setFieldValue('cancer-diagnosis-date', fd.cancerFollowUp.diagnosisDate);
            if (fd.cancerFollowUp.cancerSite) {
                if (fd.cancerFollowUp.cancerSite.cervix) {
                    setCheckbox('cancer-site-cervix', true);
                }
                if (fd.cancerFollowUp.cancerSite.breast) {
                    setCheckbox('cancer-site-breast', true);
                }
            }
            if (fd.cancerFollowUp.cervicalCancer) {
                setFieldValue('cervical-cancer-diagnosis', fd.cancerFollowUp.cervicalCancer.diagnosis);
                setFieldValue('cervical-treatment-start-date', fd.cancerFollowUp.cervicalCancer.treatmentStartDate);
                setCheckboxValues('cervical-treatment-type', fd.cancerFollowUp.cervicalCancer.treatmentTypes);
                setFieldValue('cervical-treatment-other', fd.cancerFollowUp.cervicalCancer.treatmentOther);
            }
            if (fd.cancerFollowUp.breastCancer) {
                setFieldValue('breast-cancer-diagnosis', fd.cancerFollowUp.breastCancer.diagnosis);
                setFieldValue('breast-treatment-start-date', fd.cancerFollowUp.breastCancer.treatmentStartDate);
                setCheckboxValues('breast-treatment-type', fd.cancerFollowUp.breastCancer.treatmentTypes);
                setFieldValue('breast-treatment-other', fd.cancerFollowUp.breastCancer.treatmentOther);
            }
        }
        
        updateConditionalFields();
        console.log('Record loaded successfully for editing');
        return true;
        
    } catch (e) {
        console.error('Failed to load record for editing:', e);
        return false;
    }
}

// ==================== Load Record for Viewing ====================
function loadRecordForViewing(recordId) {
    // 查看模式和编辑模式使用相同的加载逻辑
    return loadRecordForEditing(recordId);
}

// ==================== Set Form Read-Only ====================
function setFormReadOnly() {
    console.log('Setting form to read-only mode');
    
    // 1. 将所有 input、select、textarea 设置为 readonly 或 disabled
    document.querySelectorAll('input, select, textarea').forEach(element => {
        if (element.type === 'radio' || element.type === 'checkbox') {
            element.disabled = true;
        } else {
            element.readOnly = true;
        }
    });
    
    // 2. 隐藏操作按钮（Save、Complete、Exit）
    const btnSave = document.getElementById('btn-save');
    const btnComplete = document.getElementById('btn-complete');
    const btnExit = document.getElementById('btn-exit');
    
    if (btnSave) btnSave.style.display = 'none';
    if (btnComplete) btnComplete.style.display = 'none';
    if (btnExit) {
        btnExit.textContent = 'Back to Home';
        btnExit.onclick = () => {
            window.location.href = 'index.html?t=' + Date.now();
        };
    }
    
    // 3. 添加查看模式样式
    document.body.classList.add('view-mode');
    
    // 4. 添加提示信息
    const pageTitle = document.querySelector('.page-title');
    if (pageTitle) {
        const badge = document.createElement('span');
        badge.className = 'view-mode-badge';
        badge.textContent = 'Read Only';
        badge.style.cssText = 'background: #f59e0b; color: white; padding: 4px 12px; border-radius: 12px; font-size: 12px; margin-left: 12px;';
        pageTitle.appendChild(badge);
    }
}

// ==================== Helper Functions ====================
function setFieldValue(fieldId, value) {
    const field = document.getElementById(fieldId);
    if (field && value !== null && value !== undefined) {
        field.value = value;
        // 调试日志：查看日期字段的值
        if (field.type === 'date') {
            console.log(`setFieldValue: ${fieldId} = "${value}" -> field.value = "${field.value}"`);
        }
    } else {
        if (field && (value === null || value === undefined)) {
            console.log(`setFieldValue: ${fieldId} - value is null/undefined, not setting`);
        }
    }
}

function setRadioValue(name, value) {
    if (!value) return;
    const radio = document.querySelector(`input[name="${name}"][value="${value}"]`);
    if (radio) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change'));
    }
}


function setCheckboxValues(name, values) {
    if (!values || !Array.isArray(values)) return;
    document.querySelectorAll(`input[name="${name}"]`).forEach(cb => cb.checked = false);
    values.forEach(value => {
        const checkbox = document.querySelector(`input[name="${name}"][value="${value}"]`);
        if (checkbox) {
            checkbox.checked = true;
        }
    });
}

function setCheckbox(id, checked) {
    const checkbox = document.getElementById(id);
    if (checkbox) {
        checkbox.checked = checked;
    }
}

// Start the application when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
