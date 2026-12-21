const key = 'household-budget-v1';
const categories = { מזון: '🍎', דיור: '🏠', חשבונות: '💡', רכב: '🚗', בילויים: '🎬', קניות: '🛍️', בריאות: '💊', מנויים: '📱', הלוואות: '💳', מעון: '👶', ביטוחים: '🛡️', אחר: '📌' };
const categoryColors = { מזון: '#f59e0b', דיור: '#0f766e', חשבונות: '#38bdf8', רכב: '#8b5cf6', בילויים: '#ec4899', קניות: '#f97316', בריאות: '#22c55e', מנויים: '#6366f1', הלוואות: '#14b8a6', מעון: '#f43f5e', ביטוחים: '#64748b', אחר: '#94a3b8' };
const defaults = {
  month: new Date().toISOString().slice(0, 7), myIncome: 9000, moriaIncome: 8500,
  fixed: [{ name: 'שכירות', amount: 4500, owner: 'משותפת', category: 'דיור' }, { name: 'חשמל ומים', amount: 450, owner: 'משותפת', category: 'חשבונות' }, { name: 'מנויים', amount: 180, owner: 'יצחק', category: 'מנויים' }],
  expenses: [], events: [{ title: 'יום הולדת במשפחה', date: '2026-12-27', cost: 350 }, { title: 'Black Friday', date: '2026-11-27', cost: 800 }], monthData: {}
};
let state = JSON.parse(localStorage.getItem(key) || 'null') || defaults;
function normalizeState(value) {
  const next = value && typeof value === 'object' ? value : {};
  state = { ...structuredClone(defaults), ...next };
  state.fixed = (Array.isArray(next.fixed) ? next.fixed : defaults.fixed).map(x => ({ ...x, category: x.category || 'אחר', owner: x.owner === 'שלי' ? 'יצחק' : (x.owner || 'משותפת') }));
  state.expenses = (Array.isArray(next.expenses) ? next.expenses : []).map(x => ({ id: x.id || crypto.randomUUID(), ...x, owner: x.owner === 'שלי' ? 'יצחק' : (x.owner || 'משותפת') }));
  state.events = Array.isArray(next.events) ? next.events : structuredClone(defaults.events);
  state.monthData = next.monthData && typeof next.monthData === 'object' ? next.monthData : {};
  return state;
}
normalizeState(state);
const cloud = window.householdCloud;
let editingExpenseId = null;
const parseAmount = value => { const normalized = String(value ?? '').trim().replace(/[₪\s]/g, '').replace(/,/g, ''); const number = Number(normalized); return Number.isFinite(number) ? number : 0; };
const money = n => '₪' + Math.round(parseAmount(n)).toLocaleString('he-IL');
const monthName = month => new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(new Date(month + '-01'));
function snapshotCurrentMonth() { state.monthData[state.month] = { myIncome: state.myIncome, moriaIncome: state.moriaIncome, fixed: structuredClone(state.fixed) }; }
function save() { snapshotCurrentMonth(); localStorage.setItem(key, JSON.stringify(state)); if (cloud?.enabled) cloud.save(state); }
function loadMonth(month) { snapshotCurrentMonth(); const saved = state.monthData[month]; if (saved) { state.myIncome = saved.myIncome; state.moriaIncome = saved.moriaIncome; state.fixed = structuredClone(saved.fixed); } state.month = month; }
function totals() { const fixed = state.fixed.reduce((s, x) => s + parseAmount(x.amount), 0); const variable = state.expenses.filter(x => x.month === state.month).reduce((s, x) => s + parseAmount(x.amount), 0); const income = parseAmount(state.myIncome) + parseAmount(state.moriaIncome); return { fixed, variable, income, total: fixed + variable, remaining: income - fixed - variable }; }
function renderChart() {
  const sums = {};
  state.fixed.forEach(x => { sums[x.category || 'אחר'] = (sums[x.category || 'אחר'] || 0) + parseAmount(x.amount); });
  state.expenses.filter(x => x.month === state.month).forEach(x => { sums[x.category || 'אחר'] = (sums[x.category || 'אחר'] || 0) + parseAmount(x.amount); });
  const entries = Object.entries(sums).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, value]) => s + value, 0); let cursor = 0;
  const stops = entries.map(([category, value]) => { const start = cursor; cursor += value / total * 100; return `${categoryColors[category] || categoryColors.אחר} ${start}% ${cursor}%`; });
  document.querySelector('#categoryChart').style.background = entries.length ? `conic-gradient(${stops.join(',')})` : '#dbe7e6';
  document.querySelector('#categoryLegend').innerHTML = entries.length ? entries.map(([category, value]) => `<div class="legend-row"><span><i style="background:${categoryColors[category] || categoryColors.אחר}"></i>${categories[category] || '📌'} ${category}</span><b>${money(value)}</b></div>`).join('') : '<div class="empty">אין עדיין הוצאות להצגה</div>';
}
function renderHistory() {
  const months = new Set([...Object.keys(state.monthData), ...state.expenses.map(x => x.month)]); const ordered = [...months].filter(Boolean).sort().reverse().slice(0, 8);
  document.querySelector('#historyList').innerHTML = ordered.length ? ordered.map(month => { const data = state.monthData[month]; const variable = state.expenses.filter(x => x.month === month).reduce((s, x) => s + parseAmount(x.amount), 0); const fixed = data?.fixed?.reduce((s, x) => s + parseAmount(x.amount), 0) || 0; const income = data ? parseAmount(data.myIncome) + parseAmount(data.moriaIncome) : 0; return `<button type="button" class="history-row" data-month="${month}"><span>${monthName(month)}</span><small>${income ? `הכנסות ${money(income)} · ` : ''}הוצאות ${money(fixed + variable)}</small></button>`; }).join('') : '<div class="empty">היסטוריית חודשים תופיע לאחר שמירת נתונים</div>';
}
function renderFixed() { document.querySelector('#fixedSettings').innerHTML = state.fixed.map((x, i) => `<div class="fixed-row"><input data-i="${i}" data-k="name" value="${x.name}" placeholder="שם"/><input data-i="${i}" data-k="amount" type="text" inputmode="decimal" value="${x.amount}" placeholder="סכום"/><select data-i="${i}" data-k="category">${Object.keys(categories).map(c => `<option ${c === x.category ? 'selected' : ''}>${c}</option>`).join('')}</select><button type="button" class="remove" data-remove="${i}">×</button></div>`).join(''); }
function render() {
  const t = totals(); document.querySelector('#monthTitle').textContent = monthName(state.month); document.querySelector('#income').textContent = money(t.income); document.querySelector('#expenses').textContent = money(t.total); document.querySelector('#remaining').textContent = money(t.remaining); document.querySelector('#fixedTotal').textContent = money(t.fixed); document.querySelector('#variableTotal').textContent = money(t.variable); document.querySelector('#myTotal').textContent = money(state.expenses.filter(x => x.month === state.month && x.owner === 'יצחק').reduce((s, x) => s + Number(x.amount || 0), 0)); document.querySelector('#moriaTotal').textContent = money(state.expenses.filter(x => x.month === state.month && x.owner === 'מוריה').reduce((s, x) => s + Number(x.amount || 0), 0)); document.querySelector('#progressBar').style.width = Math.min(100, Math.max(0, t.total / (t.income || 1) * 100)) + '%';
  const upcoming = state.events.filter(x => new Date(x.date) >= new Date()).slice(0, 3); document.querySelector('#events').innerHTML = upcoming.length ? upcoming.map(x => `<article class="event"><div><b>${x.title}</b><span>${new Date(x.date).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}</span></div><span class="tag">מומלץ לחסוך ${money(x.cost)}</span></article>`).join('') : '<div class="empty">אין אירועים קרובים</div>';
  const items = state.expenses.filter(x => x.month === state.month).slice().reverse().slice(0, 5); document.querySelector('#expensesList').innerHTML = items.length ? items.map(x => `<article class="expense"><div><b>💸 ${x.description}</b><small>${x.owner}</small></div><div class="expense-actions"><span class="amount">-${money(x.amount)}</span><button type="button" class="expense-action edit-expense" data-edit-expense="${x.id || ''}" aria-label="עריכת הוצאה">✎</button><button type="button" class="expense-action delete-expense" data-delete-expense="${x.id || ''}" aria-label="מחיקת הוצאה">×</button></div></article>`).join('') : '<div class="empty">עדיין לא הוזנו הוצאות משתנות</div>';
  renderChart(); save();
}
async function openSettings(event) {
  event?.preventDefault();
  const dialog = document.querySelector('#settingsDialog');
  const form = document.querySelector('#settingsForm');
  if (!dialog || !form) return;
  const myIncome = form.elements.namedItem('myIncome');
  const moriaIncome = form.elements.namedItem('moriaIncome');
  if (myIncome) myIncome.value = state.myIncome;
  if (moriaIncome) moriaIncome.value = state.moriaIncome;
  renderFixed();
  renderHistory();
  if (!dialog.open) dialog.showModal();
  try {
    const info = await cloud?.getHouseholdInfo();
    document.querySelector('#inviteCode').value = info?.invite_code || 'לא מחובר לענן';
  } catch (error) {
    document.querySelector('#inviteCode').value = 'לא מחובר לענן';
  }
}
document.querySelector('#addExpenseBtn').onclick = () => { editingExpenseId = null; document.querySelector('#expenseForm').reset(); document.querySelector('#expenseDialogTitle').textContent = 'הוצאה משתנה'; document.querySelector('#expenseSubmit').textContent = 'הוסף הוצאה'; document.querySelector('#expenseDialog').showModal(); };
document.querySelector('#settingsBtn')?.addEventListener('click', openSettings);
document.querySelector('#authBtn').onclick = async () => { if (cloud?.getUser()) await cloud.signOut(); else if (cloud?.enabled) await cloud.signIn(); else alert('כדי להתחבר לענן, יש להכניס את פרטי Supabase בקובץ supabase-config.js.'); };
document.querySelector('#loginGoogleBtn').onclick = async () => { cloud?.setRememberDevice(document.querySelector('#rememberDevice').checked); if (cloud?.enabled) await cloud.signIn(); else alert('כדי להתחבר, יש להכניס את פרטי Supabase בקובץ supabase-config.js.'); };
document.querySelector('#calendarBtn').onclick = async () => {
  if (!cloud?.getUser()) { alert('יש להתחבר באמצעות Google לפני סנכרון היומן.'); return; }
  try {
    const calendarEvents = await cloud.getCalendarEvents();
    state.events = [...state.events.filter(x => x.source !== 'calendar'), ...calendarEvents];
    save();
    render();
    alert(`סונכרנו ${calendarEvents.length} אירועים קרובים מהיומן.`);
  } catch (error) {
    if (error?.code === 'CALENDAR_SCOPE_REQUIRED') await cloud.signIn({ calendar: true });
    else alert('סנכרון היומן נכשל: ' + (error?.message || 'שגיאה לא ידועה'));
  }
};
document.querySelectorAll('.month-arrow').forEach(button => button.onclick = () => { const d = new Date(state.month + '-01'); d.setMonth(d.getMonth() + Number(button.dataset.shift)); loadMonth(d.toISOString().slice(0, 7)); render(); });
document.querySelector('#expenseForm').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); const values = { description: String(f.get('description') || '').trim(), amount: parseAmount(f.get('amount')), owner: f.get('owner'), month: state.month }; const existing = state.expenses.find(x => x.id === editingExpenseId); if (existing) Object.assign(existing, values); else state.expenses.push({ id: crypto.randomUUID(), ...values }); editingExpenseId = null; document.querySelector('#expenseDialog').close(); render(); };
document.querySelector('#expensesList').onclick = e => { const editButton = e.target.closest('[data-edit-expense]'); const deleteButton = e.target.closest('[data-delete-expense]'); const id = (editButton || deleteButton)?.dataset.editExpense || (editButton || deleteButton)?.dataset.deleteExpense; if (!id) return; const item = state.expenses.find(x => x.id === id); if (!item) return; if (deleteButton) { if (confirm('למחוק את ההוצאה הזו?')) { state.expenses = state.expenses.filter(x => x.id !== id); render(); } return; } editingExpenseId = id; const form = document.querySelector('#expenseForm'); form.elements.namedItem('description').value = item.description || ''; form.elements.namedItem('amount').value = item.amount || ''; form.elements.namedItem('owner').value = item.owner || 'משותפת'; document.querySelector('#expenseDialogTitle').textContent = 'עריכת הוצאה'; document.querySelector('#expenseSubmit').textContent = 'שמירת שינוי'; document.querySelector('#expenseDialog').showModal(); };
document.querySelector('#settingsForm').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); state.myIncome = parseAmount(f.get('myIncome')); state.moriaIncome = parseAmount(f.get('moriaIncome')); document.querySelectorAll('.fixed-row [data-k]').forEach(input => { state.fixed[input.dataset.i][input.dataset.k] = input.dataset.k === 'amount' ? parseAmount(input.value) : input.value; }); document.querySelector('#settingsDialog').close(); render(); };
document.querySelector('#addFixedBtn').onclick = () => { state.fixed.push({ name: 'הוצאה חדשה', amount: 0, owner: 'משותפת', category: 'אחר' }); renderFixed(); };
document.querySelector('#fixedSettings').onclick = e => { if (e.target.dataset.remove) { state.fixed.splice(Number(e.target.dataset.remove), 1); renderFixed(); } };
document.querySelector('#historyList').onclick = e => { const button = e.target.closest('[data-month]'); if (!button) return; loadMonth(button.dataset.month); document.querySelector('#settingsDialog').close(); render(); };
document.querySelector('#createHouseholdBtn').onclick = async () => { try { await cloud.createHousehold(document.querySelector('#householdForm').displayName.value); document.querySelector('#householdDialog').close(); render(); } catch (err) { alert('לא ניתן ליצור משק בית: ' + err.message); } };
document.querySelector('#joinHouseholdBtn').onclick = async () => {
  try {
    if (!cloud?.getUser()) throw new Error('יש להתחבר באמצעות Google לפני ההצטרפות.');
    const f = document.querySelector('#householdForm');
    const code = String(f.inviteCode.value || '').trim().toUpperCase();
    if (!code) throw new Error('יש להזין קוד הזמנה.');
    await cloud.joinHousehold(code, f.displayName.value);
    const remote = await cloud.load();
    if (remote) normalizeState(remote);
    document.querySelector('#householdDialog').close();
    render();
  } catch (err) {
    const message = err?.message || 'ההצטרפות נכשלה.';
    alert('ההצטרפות נכשלה: ' + message);
  }
};
const loginScreen = document.querySelector('#loginScreen'); const appShell = document.querySelector('#appShell');
function showApp() { loginScreen.hidden = true; loginScreen.style.display = 'none'; appShell.hidden = false; appShell.style.display = 'block'; window.scrollTo({ top: 0, behavior: 'instant' }); }
function showLogin() { loginScreen.hidden = false; loginScreen.style.display = 'grid'; appShell.hidden = true; appShell.style.display = 'none'; window.scrollTo({ top: 0, behavior: 'instant' }); }
async function bootstrap() { showLogin(); if (cloud?.enabled) { const result = await cloud.init(); if (result.user) { const remote = await cloud.load(); if (remote) normalizeState(remote); document.querySelector('#authBtn').textContent = 'יציאה'; showApp(); render(); if (!cloud.hasMembership()) document.querySelector('#householdDialog').showModal(); } } }
window.addEventListener('household-auth-changed', async () => { if (cloud.getUser()) { const remote = await cloud.load(); if (remote) normalizeState(remote); document.querySelector('#authBtn').textContent = 'יציאה'; showApp(); render(); if (!cloud.hasMembership()) document.querySelector('#householdDialog').showModal(); } else showLogin(); });
bootstrap();
