// 로그인 방식에 따라 즐겨찾기와 식사 기록을 저장하는 곳이 달라집니다.
function cloudReady() {
  return Boolean(window.APP_CONFIG?.url && window.APP_CONFIG?.key && currentUser()?.id && localStorage.getItem('tmw_access_token'));
}

let refreshRequest;
function refreshCloudSession() {
  if (refreshRequest) return refreshRequest;
  const refreshToken = localStorage.getItem('tmw_refresh_token');
  if (!refreshToken) return Promise.resolve(false);
  const userId = currentUser()?.id;
  refreshRequest = (async () => {
    const cfg = window.APP_CONFIG;
    const response = await fetch(cfg.url.replace(/\/$/, '') + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: {apikey: cfg.key, 'Content-Type': 'application/json'},
      body: JSON.stringify({refresh_token: refreshToken})
    });
    if (!response.ok || currentUser()?.id !== userId) return false;
    const session = await response.json();
    if (!session.access_token || currentUser()?.id !== userId) return false;
    localStorage.setItem('tmw_access_token', session.access_token);
    if (session.refresh_token) localStorage.setItem('tmw_refresh_token', session.refresh_token);
    return true;
  })().finally(() => { refreshRequest = null; });
  return refreshRequest;
}

async function cloudRequest(table, method = 'GET', body = null, query = '', canRefresh = true) {
  if (!cloudReady()) return null;
  const cfg = window.APP_CONFIG;
  const url = `${cfg.url.replace(/\/$/, '')}/rest/v1/${table}${query ? '?' + query : ''}`;
  const response = await fetch(url, {
    method,
    headers: {apikey: cfg.key, Authorization: `Bearer ${localStorage.getItem('tmw_access_token')}`,
      'Content-Type': 'application/json', Prefer: 'return=minimal,resolution=merge-duplicates'},
    body: body ? JSON.stringify(body) : null,
    keepalive: method !== 'GET'
  });
  if (response.status === 401 && canRefresh && await refreshCloudSession()) return cloudRequest(table, method, body, query, false);
  if (!response.ok) throw new Error('Supabase 요청 실패 (' + response.status + ')');
  return method === 'GET' ? response.json() : [];
}

function favoriteKeys() {
  const user = currentUser();
  if (!user) return {ids: 'tmw_favorites'};
  const suffix = (cloudReady() ? 'cloud:' : 'demo:') + user.id;
  return {ids: 'tmw_favorites:' + suffix, pending: 'tmw_favorites_pending:' + suffix};
}
function normalizeFavoriteIds(ids) {
  return [...new Set(ids.map(id => findMenu(id)?.id).filter(Boolean))];
}
function getFavorites() {
  if (typeof MENUS === 'undefined') return [];
  const keys = favoriteKeys();
  return normalizeFavoriteIds(getStore(keys.ids));
}
function withFavorite(ids, id, added) {
  return added ? [...new Set([...ids, id])] : ids.filter(item => item !== id);
}
function favoritesChanged() { document.dispatchEvent(new Event('favoritechange')); }
function showFavoriteSync(message) {
  let status = document.querySelector('#favorite-sync');
  if (!status && message) {
    status = document.createElement('p');
    status.id = 'favorite-sync';
    status.className = 'sync-notice';
    status.setAttribute('role', 'status');
    document.body.append(status);
  }
  if (status) {
    status.textContent = message;
    status.hidden = !message;
  }
}
function toggleFavorite(id) {
  const menu = findMenu(id);
  if (!menu) return;
  const keys = favoriteKeys();
  const ids = getFavorites();
  const added = !ids.includes(menu.id);
  const saved = setStore(keys.ids, withFavorite(ids, menu.id, added));
  if (cloudReady()) {
    // 마지막 상태를 보관하므로 삭제가 실패해도 다음 접속 때 다시 삭제합니다.
    const pending = getStore(keys.pending, {});
    pending[menu.id] = added;
    setStore(keys.pending, pending);
    loadCloudFavorites();
  } else if (!saved) {
    showFavoriteSync('브라우저가 저장을 막고 있어요. 새로고침하면 변경 사항이 사라질 수 있어요.');
  }
  favoritesChanged();
}

let favoriteRequest;
function loadCloudFavorites() {
  if (typeof MENUS === 'undefined' || !cloudReady() || favoriteRequest) return favoriteRequest;
  const keys = favoriteKeys();
  const userId = currentUser().id;
  const owner = 'user_id=eq.' + encodeURIComponent(userId);
  favoriteRequest = (async () => {
    try {
      // 먼저 저장 대기 중인 조작을 순서대로 전송한 뒤 서버 저장 목록을 읽어요.
      while (favoriteKeys().ids === keys.ids) {
        const entry = Object.entries(getStore(keys.pending, {}))[0];
        if (!entry) break;
        const [id, added] = entry;
        if (added) {
          await cloudRequest('favorites', 'POST', {user_id: userId, menu_id: id}, 'on_conflict=user_id,menu_id');
        } else {
          const legacy = Object.keys(MENU_ID_ALIASES).filter(oldId => MENU_ID_ALIASES[oldId] === id);
          const ids = [id, ...legacy].map(encodeURIComponent).join(',');
          await cloudRequest('favorites', 'DELETE', null, owner + '&menu_id=in.(' + ids + ')');
        }
        const pending = getStore(keys.pending, {});
        if (pending[id] === added) delete pending[id];
        setStore(keys.pending, pending);
      }
      if (favoriteKeys().ids !== keys.ids) return;
      const rows = await cloudRequest('favorites', 'GET', null, 'select=menu_id&' + owner);
      if (!rows || favoriteKeys().ids !== keys.ids) return;
      let ids = normalizeFavoriteIds(rows.map(row => row.menu_id));
      const pending = Object.entries(getStore(keys.pending, {}));
      for (const [id, added] of pending) ids = withFavorite(ids, id, added);
      setStore(keys.ids, ids);
      favoritesChanged();
      showFavoriteSync('');
      return pending.length > 0;
    } catch (error) {
      showFavoriteSync('즐겨찾기를 서버와 동기화하지 못했어요. 이 브라우저에 보관하고 다시 접속하거나 온라인 상태가 되면 재시도해요. 필요하면 다시 로그인해 주세요.');
    }
  })().then(retry => {
    favoriteRequest = null;
    if (retry) loadCloudFavorites();
  });
  return favoriteRequest;
}
window.addEventListener('online', () => {
  if (favoriteRequest) favoriteRequest.then(loadCloudFavorites);
  else loadCloudFavorites();
});

async function syncProfile() {
  const user = currentUser();
  if (!cloudReady()) return;
  await cloudRequest('profiles', 'POST', {id: user.id, nickname: user.nickname || '회원'}, 'on_conflict=id');
}
function mealKey() {
  return cloudReady() ? 'tmw_meals:cloud:' + currentUser().id : 'tmw_meals';
}
function getMeals() { return getStore(mealKey()); }
async function loadCloudRecords() {
  if (!cloudReady()) return;
  const rows = await cloudRequest('meal_records', 'GET', null,
    'select=client_id,menu_id,meal_name,eaten_on,actual_price&order=eaten_on.asc&user_id=eq.' + encodeURIComponent(currentUser().id));
  if (rows) setStore(mealKey(), rows.map(row => ({
    id: row.client_id, menuId: row.menu_id, name: row.meal_name, date: row.eaten_on, price: row.actual_price
  })));
}
async function storeMeal(record) {
  if (cloudReady()) await cloudRequest('meal_records', 'POST', {
    user_id: currentUser().id, client_id: record.id, menu_id: record.menuId,
    meal_name: record.name, eaten_on: record.date, actual_price: record.price
  }, 'on_conflict=client_id');
  if (!setStore(mealKey(), [...getMeals(), record]) && !cloudReady()) throw new Error('브라우저에 저장할 수 없어요.');
}
async function removeMeal(id) {
  if (cloudReady()) await cloudRequest('meal_records', 'DELETE', null,
    `user_id=eq.${encodeURIComponent(currentUser().id)}&client_id=eq.${encodeURIComponent(id)}`);
  if (!setStore(mealKey(), getMeals().filter(row => String(row.id) !== id)) && !cloudReady()) throw new Error('브라우저 저장을 변경할 수 없어요.');
}
