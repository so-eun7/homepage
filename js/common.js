// 메뉴 가격은 1,000원 단위 추정값, 식사 기록은 사용자가 입력한 실제 지출입니다.
function formatPrice(price) { return Math.round(Number(price) || 0).toLocaleString('ko-KR') + '원'; }
function expectedPrice(menu) { return '예상 약 ' + formatPrice(Math.round(menu.price / 1000) * 1000); }
const PRICE_NOTE = '실제 판매 가격이 아닌 참고용 예상 가격이에요. 매장·지역·양에 따라 달라질 수 있어요.';
const FALLBACK_IMAGE = './images/menus/placeholder.svg';
const BAEMIN_URL = 'https://www.baemin.com/';

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
}

function safeImage(src, name, cls = '') {
  return `<figure class="food-art ${cls}"><img src="${escapeHTML(src || FALLBACK_IMAGE)}" alt="${src ? escapeHTML(name) + ' 일러스트' : ''}" loading="lazy" width="320" height="320"><figcaption ${src ? 'hidden' : ''}>음식 일러스트 준비 중</figcaption></figure>`;
}

// 이미지 로딩에 실패하면 다른 음식 대신 중립 이미지와 안내를 표시해요.
document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  const art = image.closest('.food-art');
  if (!art) return;
  art.querySelector('figcaption').hidden = false;
  image.alt = '';
  if (image.getAttribute('src') !== FALLBACK_IMAGE) image.src = FALLBACK_IMAGE;
}, true);

const temporaryStore = new Map();
function getStore(key, fallback = []) {
  if (temporaryStore.has(key)) return JSON.parse(temporaryStore.get(key));
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (error) { return fallback; }
}
function setStore(key, value) {
  const json = JSON.stringify(value);
  try {
    localStorage.setItem(key, json);
    temporaryStore.delete(key);
    return true;
  } catch (error) {
    temporaryStore.set(key, json);
    return false;
  }
}
function currentUser() { return getStore('tmw_user', null); }
function localDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function requireLogin(next = './calendar.html') {
  if (currentUser()) return true;
  location.href = './login.html?next=' + encodeURIComponent(next);
  return false;
}
function addMealRecord(menu) {
  const next = './calendar.html?menu=' + encodeURIComponent(menu.id);
  if (requireLogin(next)) location.href = next;
}

function categoryTags(menu) {
  return menu.categoryNames.map((name, index) => `<span class="tag ${index === 0 ? 'category' : ''}">${name}</span>`).join('');
}
function favoriteButton(menu, classes = 'small-button') {
  const saved = getFavorites().includes(menu.id);
  return `<button class="${classes} favorite-toggle" data-id="${menu.id}" type="button" aria-pressed="${saved}">${saved ? '♥ 즐겨찾기됨' : '♡ 즐겨찾기'}</button>`;
}
function menuCard(menu) {
  return `<article class="menu-card">${safeImage(menu.image, menu.name)}<div class="menu-card-body">
    <h3>${menu.name}</h3><div class="tags"><span class="tag">${expectedPrice(menu)}</span>${categoryTags(menu)}</div>
    <p>${menu.desc}</p><a class="card-link" href="./detail.html?id=${encodeURIComponent(menu.id)}">상세 정보 보기 →</a>
    ${favoriteButton(menu)}</div></article>`;
}
function baeminLink() {
  return `<a class="button button-ghost" href="${BAEMIN_URL}" target="_blank" rel="noopener noreferrer">배달의민족에서 메뉴 찾기 ↗</a>`;
}
function baeminNote(menu) {
  return `<p class="small-note">공식 사이트가 새 탭에 열려요. 메뉴 결과로 바로 연결되지는 않으니 배달의민족 앱에서 ‘${menu.name}’을 직접 검색해 주세요.</p>`;
}

function refreshFavoriteButtons() {
  const ids = getFavorites();
  document.querySelectorAll('button.favorite-toggle').forEach(button => {
    const saved = ids.includes(button.dataset.id);
    button.setAttribute('aria-pressed', String(saved));
    button.textContent = saved ? '♥ 즐겨찾기됨' : '♡ 즐겨찾기';
  });
}
document.addEventListener('click', event => {
  const button = event.target.closest('button.favorite-toggle');
  if (button) toggleFavorite(button.dataset.id);
});
document.addEventListener('favoritechange', refreshFavoriteButtons);
window.addEventListener('pageshow', () => {
  refreshFavoriteButtons();
  loadCloudFavorites();
});
window.addEventListener('storage', event => {
  if (event.key?.startsWith('tmw_favorites')) document.dispatchEvent(new Event('favoritechange'));
});

function homeLink() {
  try { if (localStorage.getItem('tmw_welcome_seen') === '1') return './index.html'; } catch (error) {}
  return './index.html?enter=1';
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.documentElement.classList.contains('route-pending')) return;
  // 딥 링크로 접속했다면 다시 인트로로 돌려보내지 않아요.
  setStore('tmw_welcome_seen', 1);
  const activePage = location.pathname.split('/').pop() || 'index.html';
  const nav = document.querySelector('.main-nav');
  if (nav) {
    const items = [['index.html', '홈'], ['recommend.html', '메뉴 추천'], ['list.html', '음식 목록'], ['calendar.html', '캘린더'], ['mypage.html', '마이페이지']];
    nav.setAttribute('aria-label', '주요 메뉴');
    nav.innerHTML = items.map(([page, title]) => `<a href="${page === 'index.html' ? homeLink() : './' + page}" ${page === activePage ? 'class="active" aria-current="page"' : ''}>${title}</a>`).join('');
  }
  document.querySelectorAll('a.logo[href^="./index.html"]').forEach(link => { link.href = homeLink(); });
  const user = currentUser();
  const auth = document.querySelector('#auth-area');
  if (auth) {
    auth.innerHTML = user ? `<span class="user-greeting">${escapeHTML(user.nickname || '회원')}님</span><button class="small-button" id="logout-btn" type="button">로그아웃</button>` : '<a class="small-button" href="./login.html">로그인</a>';
    document.querySelector('#logout-btn')?.addEventListener('click', () => {
      localStorage.removeItem('tmw_user');
      localStorage.removeItem('tmw_access_token');
      localStorage.removeItem('tmw_refresh_token');
      location.href = homeLink();
    });
  }
});
