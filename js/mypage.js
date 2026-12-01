document.addEventListener('DOMContentLoaded', async () => {
  const user = currentUser();
  const favoriteList = document.querySelector('#favorite-list');
  function drawFavorites() {
    const favorites = getFavorites().map(findMenu).filter(Boolean);
    const focusedId = favoriteList.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    favoriteList.innerHTML = favorites.length ? favorites.map(menuCard).join('') : '<p class="empty-state">즐겨찾기한 메뉴가 없어요.</p>';
    if (focusedId) (favoriteList.querySelector(`button[data-id="${focusedId}"]`) || document.querySelector('#view-all-saved')).focus({preventScroll: true});
  }
  document.addEventListener('favoritechange', drawFavorites);
  window.addEventListener('pageshow', drawFavorites);
  drawFavorites();
  document.querySelector('#account-panel').hidden = !user;
  document.querySelector('#meals-panel').hidden = !user;
  document.querySelector('#expenses-panel').hidden = !user;
  document.querySelector('#guest-note').hidden = Boolean(user);

  function showRecords(selector, rows, getPrice, empty) {
    document.querySelector(selector).innerHTML = rows.length ? rows.map(row => {
      const menu = findMenu(row.menuId);
      const name = menu?.name || row.name;
      return `<div class="record-row">${safeImage(menu?.image, name)}<div><b>${escapeHTML(name)}</b><p>${escapeHTML(row.date)} · ${getPrice(row)}</p></div></div>`;
    }).join('') : `<p class="empty-state">${empty}</p>`;
  }
  showRecords('#my-recommendations', getStore('tmw_recommendations').slice(-10).reverse(),
    row => expectedPrice({price: row.price}), '아직 추천 기록이 없어요.');
  if (!user) return;

  const note = document.querySelector('#profile-status');
  const nickname = document.querySelector('#my-nickname');
  document.querySelector('#my-email').textContent = user.email;
  nickname.value = user.nickname || '';
  document.querySelector('#nickname-form').onsubmit = async event => {
    event.preventDefault();
    user.nickname = nickname.value.trim();
    if (!user.nickname || !setStore('tmw_user', user)) { note.textContent = '닉네임을 다시 확인해 주세요.'; return; }
    if (!cloudReady()) {
      const users = getStore('tmw_demo_users');
      const demoUser = users.find(item => item.email === user.email);
      if (demoUser) { demoUser.nickname = user.nickname; setStore('tmw_demo_users', users); }
    }
    document.querySelector('.user-greeting').textContent = user.nickname + '님';
    try { await syncProfile(); note.textContent = '닉네임을 변경했어요.'; }
    catch (error) { note.textContent = '이 브라우저에서 닉네임을 변경했으나 서버에 동기화하지 못했어요.'; }
  };
  try { await loadCloudRecords(); }
  catch (error) { document.querySelector('#meal-load-status').textContent = '서버에서 식사 기록을 불러오지 못했어요. 이 브라우저에 남은 기록을 표시해요.'; }
  const month = localDate().slice(0, 7);
  const meals = getMeals();
  const monthly = meals.filter(row => row.date.startsWith(month)).reduce((sum, row) => sum + Number(row.price), 0);
  document.querySelector('#monthly-total').textContent = formatPrice(monthly);
  showRecords('#my-meals', meals.slice(-10).reverse(), row => '실제 지출 ' + formatPrice(row.price), '아직 식사 기록이 없어요.');
});
