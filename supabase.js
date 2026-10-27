/**
 * Supabase Client Configuration
 * Women's Cancer Screening Program
 */

const SUPABASE_URL = 'https://vofrbhgmvtsbandcygmj.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZvZnJiaGdtdnRzYmFuZGN5Z21qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzczNjMzMTMsImV4cCI6MjA5MjkzOTMxM30.w0ThdejLLZ5fiE8j-0t1nElhUdUfABx2IwbD5kDaLr8';

// Initialize Supabase client and expose globally
const _supabase = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
window.__supabase = _supabase;

console.log('Supabase client:', _supabase ? 'OK' : 'FAILED');

// ==================== Compatibility functions for settings.js ====================
// These replace the old localStorage-based user functions

async function __loadUsers() {
    if (!window.__supabase) return {};
    try {
        const { data } = await window.__supabase.from('profiles').select('*');
        if (!data) return {};
        const map = {};
        data.forEach(u => { map[u.username] = u; });
        return map;
    } catch (e) {
        console.error('loadUsers error:', e);
        return {};
    }
}

async function __saveUsers(users) {
    // This is a compatibility shim; individual profile updates use direct Supabase calls
    console.warn('saveUsers called (bulk) - use individual profile updates instead');
}

async function __initUsers() {
    // Users are already seeded via SQL migration; no-op
}

async function __getProfile(username) {
    if (!window.__supabase) return null;
    try {
        const { data } = await window.__supabase
            .from('profiles')
            .select('*')
            .eq('username', username)
            .limit(1)
            .single();
        return data;
    } catch { return null; }
}

async function __updateProfile(username, updates) {
    if (!window.__supabase) return false;
    try {
        const { error } = await window.__supabase
            .from('profiles')
            .update(updates)
            .eq('username', username);
        return !error;
    } catch { return false; }
}

// Expose async compatibility functions globally
window.initUsers = __initUsers;
window.loadUsers = __loadUsers;
window.saveUsers = __saveUsers;
window.getProfile = __getProfile;
window.updateProfile = __updateProfile;
