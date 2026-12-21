(function () {
  const cfg = window.HOUSEHOLD_SUPABASE || {};
  const ready = Boolean(cfg.url && cfg.publishableKey && window.supabase);
  let client = null;
  let user = null;
  let householdId = null;

  if (ready) client = window.supabase.createClient(cfg.url, cfg.publishableKey);

  async function init() {
    if (!client) return { enabled: false };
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

  async function createHousehold(displayName) {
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

  async function signIn() {
    return client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href } });
  }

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

  window.householdCloud = { enabled: ready, init, signIn, signOut, load, save, createHousehold, joinHousehold, getHouseholdInfo, hasMembership: () => Boolean(householdId), getUser: () => user };
})();
