(function () {
  const cfg = window.HOUSEHOLD_SUPABASE || {};
  const ready = Boolean(cfg.url && cfg.publishableKey && window.supabase);
  let client = null;
  let user = null;
  let householdId = null;

  const rememberKey = 'household-remember-device';
  const shouldRemember = () => localStorage.getItem(rememberKey) !== 'false';
  const createClient = () => window.supabase.createClient(cfg.url, cfg.publishableKey, { auth: { persistSession: shouldRemember(), autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'household-budget-auth' } });
  if (ready) client = createClient();

  async function init() {
    if (!client) return { enabled: false };
    const code = new URLSearchParams(window.location.search).get('code');
    if (code) {
      try { await client.auth.exchangeCodeForSession(code); } catch (error) { console.error('Google session exchange failed', error); }
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    const { data } = await client.auth.getSession();
    user = data.session?.user || null;
    if (user) await ensureMembership();
    client.auth.onAuthStateChange((_event, session) => {
      user = session?.user || null;
      setTimeout(async () => {
        if (user) await ensureMembership();
        window.dispatchEvent(new CustomEvent('household-auth-changed'));
      }, 0);
    });
    return { enabled: true, user };
  }

  async function ensureMembership() {
    const { data } = await client.from('household_members').select('household_id').eq('user_id', user.id).limit(1).maybeSingle();
    householdId = data?.household_id || null;
  }

  async function createHousehold(displayName, householdName) {
    const { data, error } = await client.rpc('create_household_for_user', { display_name: displayName || user?.user_metadata?.full_name || 'יצחק' });
    if (error) throw error;
    householdId = data;
    return householdId;
  }

  async function joinHousehold(code, displayName) {
    const { data, error } = await client.rpc('join_household_by_code', { code, display_name: displayName || user?.user_metadata?.full_name || 'מוריה' });
    if (error) throw error;
    householdId = data;
    return householdId;
  }

  async function getHouseholdInfo() {
    if (!client || !householdId) return null;
    const { data } = await client.from('households').select('name,invite_code').eq('id', householdId).maybeSingle();
    return data || null;
  }

  async function signIn(options = {}) {
    const calendarOptions = options.calendar ? { scopes: 'https://www.googleapis.com/auth/calendar.readonly', queryParams: { access_type: 'offline', prompt: 'consent' } } : {};
    return client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href, ...calendarOptions } });
  }

  async function getCalendarEvents() {
    if (!client || !user) throw new Error('יש להתחבר באמצעות Google לפני סנכרון היומן.');
    const { data } = await client.auth.getSession();
    const token = data.session?.provider_token || localStorage.getItem('household-google-provider-token');
    if (!token) { const error = new Error('נדרש אישור גישה ליומן Google.'); error.code = 'CALENDAR_SCOPE_REQUIRED'; throw error; }
    const timeMax = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
    const params = new URLSearchParams({ timeMin: new Date().toISOString(), timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '50' });
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) { const error = new Error('נדרש אישור גישה ליומן Google.'); error.code = 'CALENDAR_SCOPE_REQUIRED'; throw error; }
    const payload = await response.json();
    return (payload.items || []).filter(item => item.status !== 'cancelled').map(item => ({ id: `calendar:${item.id}`, title: item.summary || 'אירוע ביומן', date: (item.start?.date || item.start?.dateTime || '').slice(0, 10), cost: 0, source: 'calendar' })).filter(item => item.date);
  }

  function setRememberDevice(value) { localStorage.setItem(rememberKey, value ? 'true' : 'false'); }

  async function signOut() { if (client) await client.auth.signOut(); }

  async function load() {
    if (!client || !user || !householdId) return null;
    const { data, error } = await client.from('household_snapshots').select('payload').eq('household_id', householdId).maybeSingle();
    if (error) throw error;
    return data?.payload || null;
  }

  async function save(payload) {
    if (!client || !user || !householdId) return;
    const { error } = await client.from('household_snapshots').upsert({ household_id: householdId, payload, updated_by: user.id, updated_at: new Date().toISOString() });
    if (error) console.warn('Cloud save failed', error);
  }

  window.householdCloud = { enabled: ready, init, signIn, signOut, load, save, createHousehold, joinHousehold, getHouseholdInfo, getCalendarEvents, setRememberDevice, hasMembership: () => Boolean(householdId), getUser: () => user };
})();
