document.addEventListener('DOMContentLoaded', () => {
  const grid = document.querySelector('#menu-grid');
  const count = document.querySelector('#menu-count');
  const filterBar = document.querySelector('#category-filters');
  const search = document.querySelector('#menu-search');
  const savedButton = document.querySelector('#saved-only');
  const params = new URLSearchParams(location.search);
  let savedOnly = params.get('saved') === '1';
  let category = 'all';
  const categories = [['all', '전체'], ...Object.entries(CATEGORY_NAMES)];
  filterBar.innerHTML = categories.map(([id, label]) => `<button class="filter-chip" data-category="${id}" type="button">${label}</button>`).join('');
  function textKey(text) { return text.normalize('NFC').replace(/\s+/g, '').toLowerCase(); }
  function draw() {
    const word = textKey(search.value);
    const saved = getFavorites();
    const filtered = MENUS.filter(menu => (!savedOnly || saved.includes(menu.id)) &&
      (category === 'all' || menu.categories.includes(category)) && textKey(menu.name).includes(word));
    savedButton.setAttribute('aria-pressed', String(savedOnly));
    savedButton.classList.toggle('active', savedOnly);
    count.textContent = `${savedOnly ? '저장된 메뉴' : '검색 결과'} ${filtered.length}개`;
    const focusWasInCard = grid.contains(document.activeElement);
    const focusedId = document.activeElement?.dataset.id;
    grid.innerHTML = filtered.length ? filtered.map(menuCard).join('') :
      `<p class="empty-state">${savedOnly && !saved.length ? '즐겨찾기한 메뉴가 없어요. 전체 음식에서 ♡ 버튼을 눌러 보세요.' : '검색과 필터 조건에 맞는 메뉴가 없어요.'}</p>`;
    if (focusWasInCard) (grid.querySelector(`button[data-id="${focusedId}"]`) || savedButton).focus({preventScroll: true});
    filterBar.querySelectorAll('button').forEach(button => {
      const active = button.dataset.category === category;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }
  filterBar.addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (button) { category = button.dataset.category; draw(); }
  });
  savedButton.addEventListener('click', () => {
    savedOnly = !savedOnly;
    if (savedOnly) params.set('saved', '1'); else params.delete('saved');
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params.toString() : ''));
    draw();
  });
  search.addEventListener('input', draw);
  document.addEventListener('favoritechange', () => { if (savedOnly) draw(); });
  window.addEventListener('pageshow', () => { if (savedOnly) draw(); });
  draw();
});
