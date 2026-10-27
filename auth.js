/**
 * Authentication Module - Login, Register, Password Reset
 * Now backed by Supabase
 */

// ==================== State Management ====================
const AUTH_KEY = 'wcsp_auth';

// ==================== DOM Elements ====================
const authElements = {
    loginForm: document.getElementById('login-form'),
    username: document.getElementById('username'),
    password: document.getElementById('password'),
    remember: document.getElementById('remember'),
    togglePassword: document.getElementById('toggle-password'),
    eyeIcon: document.getElementById('eye-icon'),
    loginError: document.getElementById('login-error'),
    errorMessage: document.getElementById('error-message'),
    btnLogin: document.getElementById('btn-login'),
    forgotPassword: document.getElementById('forgot-password'),
    registerLink: document.getElementById('register-link'),
    registerModal: document.getElementById('register-modal'),
    closeRegisterModal: document.getElementById('close-register-modal'),
    cancelRegister: document.getElementById('cancel-register'),
    confirmRegister: document.getElementById('confirm-register'),
    registerForm: document.getElementById('register-form'),
    forgotModal: document.getElementById('forgot-modal'),
    closeForgotModal: document.getElementById('close-forgot-modal'),
    cancelForgot: document.getElementById('cancel-forgot'),
    sendReset: document.getElementById('send-reset'),
    forgotForm: document.getElementById('forgot-form'),
    toastContainer: document.getElementById('toast-container')
};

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
    
    authElements.toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease-out forwards';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

function setLoading(isLoading) {
    const btnText = authElements.btnLogin.querySelector('.btn-text');
    const btnLoader = authElements.btnLogin.querySelector('.btn-loader');
    
    if (isLoading) {
        btnText.style.display = 'none';
        btnLoader.style.display = 'inline-flex';
        authElements.btnLogin.disabled = true;
    } else {
        btnText.style.display = 'inline';
        btnLoader.style.display = 'none';
        authElements.btnLogin.disabled = false;
    }
}

function showError(message) {
    authElements.loginError.style.display = 'flex';
    authElements.errorMessage.textContent = message;
}

function hideError() {
    authElements.loginError.style.display = 'none';
}

function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
    return password.length >= 6;
}

// ==================== Supabase Auth Functions ====================
function isEmail(input) {
    return input.includes('@') && validateEmail(input);
}

async function login(usernameOrEmail, password) {
    const supabaseClient = window.__supabase;
    if (!supabaseClient) throw new Error('Database not connected');
    
    let query = supabaseClient
        .from('profiles')
        .select('*')
        .limit(1);
    
    if (isEmail(usernameOrEmail)) {
        query = query.eq('email', usernameOrEmail.toLowerCase());
    } else {
        query = query.eq('username', usernameOrEmail.toLowerCase());
    }
    
    const { data, error } = await query;
    
    if (error) throw new Error('Database error: ' + error.message);
    if (!data || data.length === 0) throw new Error('Invalid username/email or password');
    
    const user = data[0];
    if (user.password !== password) throw new Error('Invalid username/email or password');
    
    return {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        institution: user.institution,
        phone: user.phone || ''
    };
}

function validateUsername(username) {
    return /^[a-zA-Z0-9_]{3,20}$/.test(username);
}

async function register(userData) {
    const supabaseClient = window.__supabase;
    if (!supabaseClient) throw new Error('Database not connected');
    
    if (!validateUsername(userData.username)) {
        throw new Error('Username must be 3-20 characters, letters, numbers and underscores only');
    }
    
    const lowerUsername = userData.username.toLowerCase();
    const lowerEmail = userData.email.toLowerCase();
    
    // Check if username already exists
    const { data: existingUser } = await supabaseClient
        .from('profiles')
        .select('id')
        .eq('username', lowerUsername)
        .limit(1);
    
    if (existingUser && existingUser.length > 0) {
        throw new Error('Username already exists');
    }
    
    // Check if email already exists
    const { data: existingEmail } = await supabaseClient
        .from('profiles')
        .select('id')
        .eq('email', lowerEmail)
        .limit(1);
    
    if (existingEmail && existingEmail.length > 0) {
        throw new Error('Email already registered');
    }
    
    if (!validateEmail(userData.email) || !validatePassword(userData.password)) {
        throw new Error('Invalid email or password');
    }
    
    if (userData.password !== userData.confirm) {
        throw new Error('Passwords do not match');
    }
    
    if (userData.password.length < 8) {
        throw new Error('Password must be at least 8 characters');
    }
    
    const { error } = await supabaseClient
        .from('profiles')
        .insert({
            username: lowerUsername,
            name: userData.name,
            email: lowerEmail,
            password: userData.password,
            role: 'Medical Officer',
            institution: userData.institution || 'City Hospital A',
            phone: ''
        });
    
    if (error) throw new Error('Registration failed: ' + error.message);
    
    return { success: true, message: 'Account created successfully' };
}

function sendPasswordReset(email) {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            if (validateEmail(email)) {
                resolve({ success: true, message: 'Password reset link sent to your email' });
            } else {
                reject(new Error('Invalid email address'));
            }
        }, 1000);
    });
}

function saveSession(user) {
    localStorage.setItem(AUTH_KEY, JSON.stringify({
        user: user,
        token: 'supabase-token-' + Date.now(),
        expiresAt: Date.now() + 24 * 60 * 60 * 1000
    }));
}

function getSession() {
    try {
        const session = JSON.parse(localStorage.getItem(AUTH_KEY));
        if (session && session.expiresAt > Date.now()) {
            return session;
        }
        clearSession();
        return null;
    } catch {
        return null;
    }
}

function clearSession() {
    localStorage.removeItem(AUTH_KEY);
}

// Make auth utilities globally accessible
window.getSession = getSession;
window.clearSession = clearSession;

function redirectToHome() {
    window.location.href = 'index.html';
}

function redirectToLogin() {
    window.location.href = 'login.html';
}

// ==================== Event Handlers ====================
async function handleLogin(e) {
    e.preventDefault();
    hideError();
    
    const usernameOrEmail = authElements.username.value.trim();
    const password = authElements.password.value;
    
    if (!usernameOrEmail || !password) {
        showError('Please enter both username/email and password');
        return;
    }
    
    if (isEmail(usernameOrEmail) && !validateEmail(usernameOrEmail)) {
        showError('Please enter a valid email address');
        return;
    }
    
    if (!isEmail(usernameOrEmail) && (usernameOrEmail.length < 3 || usernameOrEmail.length > 20)) {
        showError('Username must be 3-20 characters');
        return;
    }
    
    setLoading(true);
    
    try {
        const user = await login(usernameOrEmail, password);
        saveSession(user);
        showToast('Login successful! Redirecting...', 'success');
        setTimeout(redirectToHome, 1000);
    } catch (error) {
        showError(error.message);
    } finally {
        setLoading(false);
    }
}

function togglePasswordVisibility() {
    const type = authElements.password.type === 'password' ? 'text' : 'password';
    authElements.password.type = type;
    
    const eyeOpen = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
    const eyeClosed = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>';
    
    authElements.eyeIcon.innerHTML = authElements.password.type === 'password' ? eyeOpen : eyeClosed;
}

function openRegisterModal() {
    authElements.registerModal.classList.add('active');
}

function closeRegisterModal() {
    authElements.registerModal.classList.remove('active');
    authElements.registerForm.reset();
}

async function handleRegister(e) {
    e.preventDefault();
    
    const formData = {
        username: document.getElementById('reg-username').value.trim(),
        name: document.getElementById('reg-name').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        password: document.getElementById('reg-password').value,
        confirm: document.getElementById('reg-confirm').value
    };
    
    if (!formData.username || !formData.name || !formData.email || !formData.password || !formData.confirm) {
        showToast('Please fill in all required fields', 'error');
        return;
    }
    
    try {
        await register(formData);
        showToast('Account created successfully! Please login.', 'success');
        closeRegisterModal();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function openForgotModal() {
    authElements.forgotModal.classList.add('active');
}

function closeForgotModal() {
    authElements.forgotModal.classList.remove('active');
    authElements.forgotForm.reset();
}

async function handleForgotPassword(e) {
    e.preventDefault();
    
    const email = document.getElementById('forgot-email').value.trim();
    
    if (!email || !validateEmail(email)) {
        showToast('Please enter a valid email address', 'error');
        return;
    }
    
    try {
        await sendPasswordReset(email);
        showToast('Password reset link sent to your email', 'success');
        closeForgotModal();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// ==================== Initialize ====================
function initAuth() {
    // Check if already logged in
    const session = getSession();
    if (session && window.location.pathname.includes('login.html')) {
        redirectToHome();
        return;
    }
    
    // Only run auth UI setup on login.html
    if (!window.location.pathname.includes('login.html')) return;
    if (!authElements.loginForm) return;
    
    authElements.loginForm.addEventListener('submit', handleLogin);
    authElements.togglePassword.addEventListener('click', togglePasswordVisibility);
    authElements.forgotPassword.addEventListener('click', (e) => {
        e.preventDefault();
        openForgotModal();
    });
    authElements.registerLink.addEventListener('click', (e) => {
        e.preventDefault();
        openRegisterModal();
    });
    authElements.closeRegisterModal.addEventListener('click', closeRegisterModal);
    authElements.cancelRegister.addEventListener('click', closeRegisterModal);
    authElements.confirmRegister.addEventListener('click', handleRegister);
    authElements.closeForgotModal.addEventListener('click', closeForgotModal);
    authElements.cancelForgot.addEventListener('click', closeForgotModal);
    authElements.sendReset.addEventListener('click', handleForgotPassword);
    
    authElements.registerModal.addEventListener('click', (e) => {
        if (e.target === authElements.registerModal) closeRegisterModal();
    });
    authElements.forgotModal.addEventListener('click', (e) => {
        if (e.target === authElements.forgotModal) closeForgotModal();
    });
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeRegisterModal();
            closeForgotModal();
        }
    });
    
    authElements.username.addEventListener('input', hideError);
    authElements.password.addEventListener('input', hideError);
}

document.addEventListener('DOMContentLoaded', initAuth);
