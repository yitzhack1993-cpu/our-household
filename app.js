const key = 'household-budget-v1';
const categories = { מזון: '🍎', דיור: '🏠', חשבונות: '💡', רכב: '🚗', בילויים: '🎬', קניות: '🛍️', בריאות: '💊', מנויים: '📱', הלוואות: '💳', מעון: '👶', ביטוחים: '🛡️', אחר: '📌' };
const categoryColors = { מזון: '#f59e0b', דיור: '#0f766e', חשבונות: '#38bdf8', רכב: '#8b5cf6', בילויים: '#ec4899', קניות: '#f97316', בריאות: '#22c55e', מנויים: '#6366f1', הלוואות: '#14b8a6', מעון: '#f43f5e', ביטוחים: '#64748b', אחר: '#94a3b8' };
const cycleKeyForDate = (date, resetDay = 10) => { const d = new Date(date); if (d.getDate() < Number(resetDay)) d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const defaults = {
  month: cycleKeyForDate(new Date(), 10), resetDay: 10, myIncome: 9000, moriaIncome: 8500,
  fixed: [{ name: 'שכירות', amount: 4500, owner: 'משותפת', category: 'דיור' }, { name: 'חשמל ומים', amount: 450, owner: 'משותפת', category: 'חשבונות' }, { name: 'מנויים', amount: 180, owner: 'יצחק', category: 'מנויים' }],
  expenses: [], events: [], annualEvents: [], resources: { cash: 0, giftCards: [] }, profile: { householdName: 'הבית שלנו', me: 'יצחק', partner: 'מוריה' }, monthData: {}
};
let state = JSON.parse(localStorage.getItem(key) || 'null') || defaults;
const parseStoredAmount = value => { const number = Number(String(value ?? '').trim().replace(/[₪\s,]/g, '')); return Number.isFinite(number) ? number : 0; };
function normalizeState(value) {
  const next = value && typeof value === 'object' ? value : {};
  state = { ...structuredClone(defaults), ...next };
  state.fixed = (Array.isArray(next.fixed) ? next.fixed : defaults.fixed).map(x => ({ ...x, category: x.category || 'אחר', owner: x.owner === 'שלי' ? 'יצחק' : (x.owner || 'משותפת') }));
  state.expenses = (Array.isArray(next.expenses) ? next.expenses : []).map(x => ({ id: x.id || crypto.randomUUID(), ...x, date: x.date || null, owner: x.owner === 'שלי' ? 'יצחק' : (x.owner || 'משותפת') }));
  state.events = (Array.isArray(next.events) ? next.events : []).filter(x => x.source !== 'calendar' && !String(x.date || '').endsWith('-12-27')).map(x => ({ id: x.id || crypto.randomUUID(), ...x }));
  state.annualEvents = Array.isArray(next.annualEvents) ? next.annualEvents : [];
  const savedGiftCards = next.resources?.giftCards;
  const giftCards = Array.isArray(savedGiftCards) ? savedGiftCards.map(x => ({ id: x.id || crypto.randomUUID(), name: x.name || 'גיפט קארד', amount: parseStoredAmount(x.amount) })) : (parseStoredAmount(savedGiftCards) ? [{ id: crypto.randomUUID(), name: 'גיפט קארד', amount: parseStoredAmount(savedGiftCards) }] : []);
  state.resources = { cash: parseStoredAmount(next.resources?.cash), giftCards };
  state.profile = { ...defaults.profile, ...(next.profile || {}) };
  state.resetDay = Math.min(28, Math.max(1, Number(next.resetDay || 10)));
  state.monthData = next.monthData && typeof next.monthData === 'object' ? next.monthData : {};
  return state;
}
normalizeState(state);
const cloud = window.householdCloud;
let editingExpenseId = null;
const parseAmount = value => { const normalized = String(value ?? '').trim().replace(/[₪\s]/g, '').replace(/,/g, ''); const number = Number(normalized); return Number.isFinite(number) ? number : 0; };
const money = n => '₪' + Math.round(parseAmount(n)).toLocaleString('he-IL');
const monthName = month => new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(new Date(month + '-01'));
const annualFamilyEvents = [
  [1, 1, 'יום הולדת למיה'], [1, 2, 'יום הולדת יצחק'], [1, 15, 'יום הולדת של שמעון'], [3, 20, 'יום הולדת יוסף'],
  [4, 11, 'יום הולדת דודי'], [4, 27, 'יום הולדת אלמה'], [5, 15, 'יום הולדת עדנה'], [6, 22, 'יום נישואין'],
  [6, 28, 'יום הולדת שרית'], [7, 1, 'יום הולדת סהר'], [7, 26, 'יום הולדת אייר נחמן'], [8, 9, 'יום הולדת מוריה'],
  [10, 20, 'יום הולדת בארי'], [10, 20, 'יום הולדת ליבי'], [11, 5, 'יום הולדת ליאון דוד'], [11, 9, 'יום הולדת חן אוחיון'], [11, 18, 'יום הולדת אימרי נחמן']
];
const isoDate = date => { const y = date.getFullYear(); const m = String(date.getMonth() + 1).padStart(2, '0'); const d = String(date.getDate()).padStart(2, '0'); return `${y}-${m}-${d}`; };
function lastFridayOfNovember(year) { const date = new Date(year, 10, 30); while (date.getDay() !== 5) date.setDate(date.getDate() - 1); return date; }
function tuBavDate(year) { try { const formatter = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long' }); for (let month = 6; month <= 8; month += 1) for (let day = 1; day <= 31; day += 1) { const date = new Date(year, month - 1, day); if (date.getMonth() !== month - 1) continue; const parts = Object.fromEntries(formatter.formatToParts(date).map(x => [x.type, x.value])); if (parts.day === '15' && parts.month === 'Av') return isoDate(date); } } catch (error) {} return `${year}-08-01`; }
function annualEventsFor(year) {
  const events = annualFamilyEvents.map(([month, day, title]) => ({ id: `annual-${year}-${month}-${day}-${title}`, title, date: isoDate(new Date(year, month - 1, day)), cost: 0, recurring: true }));
  const blackFriday = lastFridayOfNovember(year);
  const cyberMonday = new Date(blackFriday); cyberMonday.setDate(cyberMonday.getDate() + 3);
  return [...events,
    { id: `annual-valentine-${year}`, title: 'ולנטיין — כדאי להיערך למתנה/בילוי', date: `${year}-02-14`, cost: 400, recurring: true },
    { id: `annual-tubav-${year}`, title: 'ט״ו באב — יום האהבה העברי', date: tuBavDate(year), cost: 400, recurring: true },
    { id: `annual-black-friday-${year}`, title: 'Black Friday — מתקרב חודש קניות, כדאי לחסוך מראש', date: isoDate(blackFriday), cost: 800, recurring: true },
    { id: `annual-cyber-monday-${year}`, title: 'Cyber Monday — לבדוק מבצעים רק לפי תקציב', date: isoDate(cyberMonday), cost: 500, recurring: true }
  ];
}
function upcomingEvents() { const year = new Date().getFullYear(); const now = new Date(); return [...annualEventsFor(year), ...annualEventsFor(year + 1), ...state.events].filter(x => new Date(`${x.date}T00:00:00`) >= now).sort((a, b) => new Date(a.date) - new Date(b.date)); }
function snapshotCurrentMonth() { state.monthData[state.month] = { myIncome: state.myIncome, moriaIncome: state.moriaIncome, fixed: structuredClone(state.fixed) }; }
function ensureCurrentCycle() { const currentCycle = cycleKeyForDate(new Date(), state.resetDay); if (currentCycle !== state.month) { snapshotCurrentMonth(); state.month = currentCycle; } }
function save() { snapshotCurrentMonth(); localStorage.setItem(key, JSON.stringify(state)); if (cloud?.enabled) cloud.save(state); }
function loadMonth(month) { snapshotCurrentMonth(); const saved = state.monthData[month]; if (saved) { state.myIncome = saved.myIncome; state.moriaIncome = saved.moriaIncome; state.fixed = structuredClone(saved.fixed); } state.month = month; }
function totals() { const fixed = state.fixed.reduce((s, x) => s + parseAmount(x.amount), 0); const variable = state.expenses.filter(x => x.month === state.month).reduce((s, x) => s + parseAmount(x.amount), 0); const income = parseAmount(state.myIncome) + parseAmount(state.moriaIncome); return { fixed, variable, income, total: fixed + variable, remaining: income - fixed - variable }; }
function notificationCandidate() {
  const now = new Date();
  const variable = state.expenses.filter(x => x.month === state.month && x.date);
  const recentDates = new Set(variable.filter(x => { const diff = (now - new Date(`${x.date}T00:00:00`)) / 86400000; return diff >= 0 && diff <= 7; }).map(x => x.date));
  const lastExpense = variable.map(x => x.date).sort().pop();
  const daysSince = lastExpense ? Math.max(0, Math.floor((new Date(`${isoDate(now)}T00:00:00`) - new Date(`${lastExpense}T00:00:00`)) / 86400000)) : now.getDate();
  const nextEvent = upcomingEvents().find(x => { const diff = Math.ceil((new Date(`${x.date}T00:00:00`) - new Date(`${isoDate(now)}T00:00:00`)) / 86400000); return diff >= 0 && diff <= 10; });
  const remaining = totals().remaining;
  if (nextEvent) return { type: 'event', title: `מתקרב ${nextEvent.title} 🎂`, body: 'כדאי להיערך מראש כדי שההוצאה לא תפתיע אתכם.', amount: `הסכום הפנוי החודש: ${money(remaining)}` };
  if (recentDates.size >= 5) return { type: 'reminder', title: 'תזכורת קטנה עם דאגה 💛', body: 'היו הוצאות ברוב הימים האחרונים. היום אפשר לעצור רגע ולבדוק אם באמת צריך להוציא.', amount: `הסכום הפנוי שלכם: ${money(remaining)}` };
  if (daysSince >= 3) return { type: 'positive', title: `כל הכבוד, ${state.profile.me} ומוריה 🌿`, body: `עברו ${daysSince} ימים בלי הוצאה משתנה — אתם מתקדמים יפה ושומרים על הכיוון.`, amount: `נשאר לכם החודש: ${money(remaining)}` };
  return null;
}
function notificationKey() { return `household-notification-${state.month}-${isoDate(new Date())}`; }
function renderNotificationPreview() {
  const candidate = notificationCandidate(); const preview = document.querySelector('#notificationPreview'); const badge = document.querySelector('#notificationBadge');
  if (!preview) return;
  preview.innerHTML = candidate ? `<div class="notification-card ${candidate.type}"><div class="notification-card-head"><span>₪ ניהול כלכלי</span><small>היום · 10:00</small></div><b>${candidate.title}</b><p>${candidate.body}</p><strong>${candidate.amount}</strong></div>` : '<div class="notification-empty">אין כרגע התראה שצריך לשלוח. זה סימן טוב 🌿</div>';
  if (badge) badge.hidden = !candidate;
}
function maybeSendNotification() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const candidate = notificationCandidate();
  if (!candidate || localStorage.getItem(notificationKey()) === candidate.title) return;
  new Notification('ניהול כלכלי', { body: `${candidate.title}\n${candidate.body}\n${candidate.amount}`, icon: 'app-icon-v2.png', tag: 'household-budget-daily' });
  localStorage.setItem(notificationKey(), candidate.title);
}
function checkNotificationsOnOpen() { renderNotificationPreview(); maybeSendNotification(); }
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
function applyProfile() { const me = state.profile.me || 'אישי'; const partner = state.profile.partner || 'בן/בת הזוג'; document.querySelector('#householdNameTitle').textContent = state.profile.householdName || 'הבית שלנו'; document.querySelector('#menuHouseholdName').textContent = state.profile.householdName || 'הבית שלנו'; document.querySelector('#menuMembers').textContent = `${me} ו${partner}`; document.querySelector('#menuResetDay').textContent = `${state.resetDay} בחודש`; document.querySelector('#myNameLabel').textContent = me; document.querySelector('#partnerNameLabel').textContent = partner; document.querySelector('#myIncomeLabel').childNodes[0].textContent = `ההכנסה של ${me}`; document.querySelector('#partnerIncomeLabel').childNodes[0].textContent = `ההכנסה של ${partner}`; const owner = document.querySelector('#expenseOwner'); if (owner) owner.innerHTML = `<option>${me}</option><option>${partner}</option><option>משותפת</option>`; }
function renderGiftCards(targetId) { const container = document.querySelector(`#${targetId}`); if (!container) return; container.innerHTML = state.resources.giftCards.map((card, index) => `<div class="gift-card-row"><input data-gift-index="${index}" data-gift-key="name" value="${card.name || ''}" placeholder="שם הכרטיס"/><input data-gift-index="${index}" data-gift-key="amount" type="text" inputmode="decimal" value="${card.amount || ''}" placeholder="סכום"/><button type="button" class="remove" data-gift-remove="${index}">×</button></div>`).join(''); }
function readGiftCards(targetId) { const container = document.querySelector(`#${targetId}`); if (!container) return; container.querySelectorAll('.gift-card-row').forEach(row => { const index = Number(row.querySelector('[data-gift-index]').dataset.giftIndex); const name = row.querySelector('[data-gift-key="name"]').value.trim(); const amount = parseAmount(row.querySelector('[data-gift-key="amount"]').value); if (state.resources.giftCards[index]) state.resources.giftCards[index] = { ...state.resources.giftCards[index], name: name || 'גיפט קארד', amount }; }); }
function render() {
  applyProfile();
  const t = totals(); document.querySelector('#monthTitle').textContent = monthName(state.month); document.querySelector('#income').textContent = money(t.income); document.querySelector('#expenses').textContent = money(t.total); document.querySelector('#remaining').textContent = money(t.remaining); document.querySelector('#fixedTotal').textContent = money(t.fixed); document.querySelector('#variableTotal').textContent = money(t.variable); document.querySelector('#myTotal').textContent = money(state.expenses.filter(x => x.month === state.month && x.owner === 'יצחק').reduce((s, x) => s + Number(x.amount || 0), 0)); document.querySelector('#moriaTotal').textContent = money(state.expenses.filter(x => x.month === state.month && x.owner === 'מוריה').reduce((s, x) => s + Number(x.amount || 0), 0)); document.querySelector('#progressBar').style.width = Math.min(100, Math.max(0, t.total / (t.income || 1) * 100)) + '%'; document.querySelector('#resourcesBtn').title = `מזומן: ${money(state.resources.cash)} · גיפט קארד: ${money(state.resources.giftCards.reduce((sum, card) => sum + parseAmount(card.amount), 0))}`;
  document.querySelector('#myTotal').textContent = money(state.expenses.filter(x => x.month === state.month && x.owner === state.profile.me).reduce((s, x) => s + parseAmount(x.amount), 0)); document.querySelector('#moriaTotal').textContent = money(state.expenses.filter(x => x.month === state.month && x.owner === state.profile.partner).reduce((s, x) => s + parseAmount(x.amount), 0));
  const upcoming = upcomingEvents().slice(0, 6); document.querySelector('#events').innerHTML = upcoming.length ? upcoming.map(x => `<article class="event"><div><b>${x.title}</b><span>${new Date(`${x.date}T00:00:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div><span class="tag">${x.cost ? `מומלץ לחסוך ${money(x.cost)}` : (x.recurring ? 'אירוע שנתי' : 'תזכורת')}</span></article>`).join('') : '<div class="empty">אין אירועים קרובים</div>';
  const items = state.expenses.filter(x => x.month === state.month).slice().reverse().slice(0, 5); document.querySelector('#expensesList').innerHTML = items.length ? items.map(x => `<article class="expense"><div><b>💸 ${x.description}</b><small>${x.owner}</small></div><div class="expense-actions"><span class="amount">-${money(x.amount)}</span><button type="button" class="expense-action edit-expense" data-edit-expense="${x.id || ''}" aria-label="עריכת הוצאה">✎</button><button type="button" class="expense-action delete-expense" data-delete-expense="${x.id || ''}" aria-label="מחיקת הוצאה">×</button></div></article>`).join('') : '<div class="empty">עדיין לא הוזנו הוצאות משתנות</div>';
  renderChart(); renderNotificationPreview(); save();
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
  const resetDay = form.elements.namedItem('resetDay');
  if (resetDay) resetDay.value = state.resetDay;
  const cash = form.elements.namedItem('cash');
  if (cash) cash.value = state.resources.cash;
  renderGiftCards('giftCardsSettings');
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
const sideMenu = document.querySelector('#sideMenu'); const menuBackdrop = document.querySelector('#menuBackdrop');
function closeMenu() { sideMenu.hidden = true; menuBackdrop.hidden = true; }
function openMenu() { applyProfile(); sideMenu.hidden = false; menuBackdrop.hidden = false; }
document.querySelector('#menuBtn')?.addEventListener('click', openMenu);
document.querySelector('#menuClose')?.addEventListener('click', closeMenu);
menuBackdrop?.addEventListener('click', closeMenu);
document.querySelectorAll('[data-menu-action]').forEach(button => button.addEventListener('click', async () => {
  const action = button.dataset.menuAction; closeMenu();
  if (action === 'home') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (action === 'history') { renderHistory(); document.querySelector('#historyDialogList').innerHTML = document.querySelector('#historyList').innerHTML; document.querySelector('#historyDialog').showModal(); return; }
  if (action === 'notifications') { renderNotificationPreview(); document.querySelector('#notificationsDialog').showModal(); return; }
  if (action === 'settings' || action === 'reset') { await openSettings(); return; }
  if (action === 'logout') { if (cloud?.getUser()) await cloud.signOut(); }
}));
document.querySelector('#notificationsBtn')?.addEventListener('click', () => { renderNotificationPreview(); document.querySelector('#notificationsDialog').showModal(); });
document.querySelector('#enableNotificationsBtn')?.addEventListener('click', async () => { if (!('Notification' in window)) { document.querySelector('#notificationStatus').textContent = 'הדפדפן הזה לא תומך בהתראות.'; return; } const permission = await Notification.requestPermission(); document.querySelector('#notificationStatus').textContent = permission === 'granted' ? 'ההתראות הופעלו. בדיקה תתבצע בכל פתיחת האפליקציה.' : 'ההתראות לא הופעלו. אפשר לאשר אותן דרך הגדרות הדפדפן.'; if (permission === 'granted') maybeSendNotification(); });
document.querySelector('#authBtn').onclick = async () => { if (cloud?.getUser()) await cloud.signOut(); else if (cloud?.enabled) await cloud.signIn(); else alert('כדי להתחבר לענן, יש להכניס את פרטי Supabase בקובץ supabase-config.js.'); };
document.querySelector('#loginGoogleBtn').onclick = async () => { cloud?.setRememberDevice(document.querySelector('#rememberDevice').checked); if (cloud?.enabled) await cloud.signIn(); else alert('כדי להתחבר, יש להכניס את פרטי Supabase בקובץ supabase-config.js.'); };
const openEventDialog = () => { const form = document.querySelector('#eventForm'); form.reset(); form.elements.namedItem('date').value = isoDate(new Date()); document.querySelector('#eventDialog').showModal(); };
document.querySelectorAll('dialog .close').forEach(button => button.addEventListener('click', e => { e.preventDefault(); button.closest('dialog').close(); }));
document.querySelector('#addEventBtn').onclick = openEventDialog;
document.querySelector('#sideAddEventBtn').onclick = openEventDialog;
document.querySelector('#resourcesBtn').onclick = () => { const form = document.querySelector('#resourcesForm'); form.elements.namedItem('cash').value = state.resources.cash; renderGiftCards('giftCardsResources'); document.querySelector('#resourcesDialog').showModal(); };
document.querySelector('#eventForm').onsubmit = e => { if (e.submitter?.value === 'cancel') { e.preventDefault(); document.querySelector('#eventDialog').close(); return; } e.preventDefault(); const f = new FormData(e.target); state.events.push({ id: crypto.randomUUID(), title: String(f.get('title') || '').trim(), date: f.get('date'), cost: parseAmount(f.get('cost')), oneTime: true }); document.querySelector('#eventDialog').close(); render(); };
document.querySelector('#resourcesForm').onsubmit = e => { if (e.submitter?.value === 'cancel') { e.preventDefault(); document.querySelector('#resourcesDialog').close(); return; } e.preventDefault(); const f = new FormData(e.target); readGiftCards('giftCardsResources'); state.resources.cash = parseAmount(f.get('cash')); document.querySelector('#resourcesDialog').close(); render(); };
document.querySelectorAll('.month-arrow').forEach(button => button.onclick = () => { const d = new Date(state.month + '-01'); d.setMonth(d.getMonth() + Number(button.dataset.shift)); loadMonth(d.toISOString().slice(0, 7)); render(); });
document.querySelector('#expenseForm').onsubmit = e => { if (e.submitter?.value === 'cancel') { e.preventDefault(); document.querySelector('#expenseDialog').close(); return; } e.preventDefault(); const f = new FormData(e.target); const values = { description: String(f.get('description') || '').trim(), amount: parseAmount(f.get('amount')), owner: f.get('owner'), month: state.month, date: new Date().toISOString().slice(0, 10) }; const existing = state.expenses.find(x => x.id === editingExpenseId); if (existing) Object.assign(existing, values); else state.expenses.push({ id: crypto.randomUUID(), ...values }); editingExpenseId = null; document.querySelector('#expenseDialog').close(); render(); };
document.querySelector('#expensesList').onclick = e => { const editButton = e.target.closest('[data-edit-expense]'); const deleteButton = e.target.closest('[data-delete-expense]'); const id = (editButton || deleteButton)?.dataset.editExpense || (editButton || deleteButton)?.dataset.deleteExpense; if (!id) return; const item = state.expenses.find(x => x.id === id); if (!item) return; if (deleteButton) { if (confirm('למחוק את ההוצאה הזו?')) { state.expenses = state.expenses.filter(x => x.id !== id); render(); } return; } editingExpenseId = id; const form = document.querySelector('#expenseForm'); form.elements.namedItem('description').value = item.description || ''; form.elements.namedItem('amount').value = item.amount || ''; form.elements.namedItem('owner').value = item.owner || 'משותפת'; document.querySelector('#expenseDialogTitle').textContent = 'עריכת הוצאה'; document.querySelector('#expenseSubmit').textContent = 'שמירת שינוי'; document.querySelector('#expenseDialog').showModal(); };
document.querySelector('#settingsForm').onsubmit = e => { if (e.submitter?.value === 'cancel') { e.preventDefault(); document.querySelector('#settingsDialog').close(); return; } e.preventDefault(); const f = new FormData(e.target); state.myIncome = parseAmount(f.get('myIncome')); state.moriaIncome = parseAmount(f.get('moriaIncome')); state.resetDay = Math.min(28, Math.max(1, Number(f.get('resetDay') || 10))); readGiftCards('giftCardsSettings'); state.resources.cash = parseAmount(f.get('cash')); document.querySelectorAll('.fixed-row [data-k]').forEach(input => { state.fixed[input.dataset.i][input.dataset.k] = input.dataset.k === 'amount' ? parseAmount(input.value) : input.value; }); document.querySelector('#settingsDialog').close(); render(); };
const addGiftCard = () => { state.resources.giftCards.push({ id: crypto.randomUUID(), name: '', amount: 0 }); renderGiftCards('giftCardsSettings'); renderGiftCards('giftCardsResources'); };
document.querySelector('#addGiftCardSettings').onclick = addGiftCard;
document.querySelector('#addGiftCardResources').onclick = addGiftCard;
document.querySelector('#settingsDialog').onclick = e => { if (e.target.dataset.giftRemove) { state.resources.giftCards.splice(Number(e.target.dataset.giftRemove), 1); renderGiftCards('giftCardsSettings'); } };
document.querySelector('#resourcesDialog').onclick = e => { if (e.target.dataset.giftRemove) { state.resources.giftCards.splice(Number(e.target.dataset.giftRemove), 1); renderGiftCards('giftCardsResources'); } };
document.querySelector('#addFixedBtn').onclick = () => { state.fixed.push({ name: 'הוצאה חדשה', amount: 0, owner: 'משותפת', category: 'אחר' }); renderFixed(); };
document.querySelector('#fixedSettings').onclick = e => { if (e.target.dataset.remove) { state.fixed.splice(Number(e.target.dataset.remove), 1); renderFixed(); } };
document.querySelector('#historyList').onclick = e => { const button = e.target.closest('[data-month]'); if (!button) return; loadMonth(button.dataset.month); document.querySelector('#settingsDialog').close(); render(); };
document.querySelector('#historyDialogList').onclick = e => { const button = e.target.closest('[data-month]'); if (!button) return; loadMonth(button.dataset.month); document.querySelector('#historyDialog').close(); render(); };
document.querySelector('#createHouseholdBtn').onclick = async () => { try { const form = document.querySelector('#householdForm'); const displayName = String(form.displayName.value || '').trim(); const householdName = String(form.householdName.value || '').trim() || 'הבית שלנו'; const partner = String(form.partnerName.value || '').trim() || 'בן/בת הזוג'; await cloud.createHousehold(displayName); state.profile = { householdName, me: displayName, partner }; document.querySelector('#householdDialog').close(); render(); } catch (err) { alert('לא ניתן ליצור משק בית: ' + err.message); } };
document.querySelector('#joinHouseholdBtn').onclick = async () => {
  try {
    if (!cloud?.getUser()) throw new Error('יש להתחבר באמצעות Google לפני ההצטרפות.');
    const f = document.querySelector('#householdForm');
    const code = String(f.inviteCode.value || '').trim().toUpperCase();
    if (!code) throw new Error('יש להזין קוד הזמנה.');
    await cloud.joinHousehold(code, f.displayName.value);
    const remote = await cloud.load();
    if (remote) normalizeState(remote);
    else state.profile = { householdName: String(f.householdName.value || '').trim() || 'הבית שלנו', me: String(f.displayName.value || '').trim(), partner: String(f.partnerName.value || '').trim() || 'בן/בת הזוג' };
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
async function bootstrap() { showLogin(); if (cloud?.enabled) { const result = await cloud.init(); if (result.user) { const remote = await cloud.load(); if (remote) normalizeState(remote); ensureCurrentCycle(); document.querySelector('#authBtn').textContent = 'יציאה'; showApp(); render(); checkNotificationsOnOpen(); if (!cloud.hasMembership()) document.querySelector('#householdDialog').showModal(); } } }
window.addEventListener('household-auth-changed', async () => { if (cloud.getUser()) { const remote = await cloud.load(); if (remote) normalizeState(remote); ensureCurrentCycle(); document.querySelector('#authBtn').textContent = 'יציאה'; showApp(); render(); checkNotificationsOnOpen(); if (!cloud.hasMembership()) document.querySelector('#householdDialog').showModal(); } else showLogin(); });
bootstrap();
