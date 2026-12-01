// 조건을 모두 만족하는 메뉴만 남깁니다.
function filterRecommendations(menus, criteria) {
  return menus.filter((menu) => {
    // 1. 예산 조건 (AND: 반드시 예산 범위 내에 있어야 함)
    const budgetOK =
      criteria.budgetMode === "min"
        ? menu.price >= criteria.budget
        : menu.price <= criteria.budget;

    // 2. 식사 시간 조건 (AND: 선택한 시간대에 해당 메뉴가 있어야 함)
    // 만약 시간을 선택하지 않았을 때도 결과가 나오게 하려면 아래처럼 수정 가능합니다.
    const timeOK = 
      !criteria.time || menu.times.includes(criteria.time);

    // 3. 음식 카테고리 조건 (OR: 선택한 카테고리 중 하나라도 포함되면 OK)
    const categoryOK =
      criteria.categories.length === 0 ||
      criteria.categories.some((category) =>
        menu.categories.includes(category)
      );

    // 4. 음식 취향 조건 (OR: 선택한 취향 중 하나라도 포함되면 OK)
    // 이 부분이 질문하신 핵심 수정 사항입니다!
    const tasteOK =
      criteria.tastes.length === 0 ||
      criteria.tastes.some((taste) => menu.tastes.includes(taste));

    // [결과 결정]
    // 예산, 시간, 카테고리, 취향 조건을 모두 통과해야 함.
    // 단, 취향/카테고리는 내부적으로 'OR' 로 작동하므로 매우 유연하게 검색됩니다.
    return budgetOK && timeOK && categoryOK && tasteOK;
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#recommend-form');
  const result = document.querySelector('#recommend-result');
  const custom = document.querySelector('#custom-budget');
  const amount = document.querySelector('#budget-amount');
  const budgetMode = document.querySelector('#budget-mode');
  const categoryBox = document.querySelector('#recommend-categories');
  categoryBox.innerHTML = Object.entries(CATEGORY_NAMES).map(([id, label]) =>
    `<label class="choice"><input type="checkbox" name="category" value="${id}"><span>${label}</span></label>`).join('');
  function updateForm() {
    const isCustom = form.querySelector('[name="budget"]:checked').value === 'custom';
    custom.hidden = amount.disabled = budgetMode.disabled = !isCustom;
    amount.required = isCustom;
    result.hidden = true;
  }
  form.addEventListener('input', updateForm);
  form.addEventListener('change', updateForm);
  window.addEventListener('pageshow', event => { if (event.persisted) updateForm(); });
  updateForm();

  function saveRecommendation(menu) {
    const records = getStore('tmw_recommendations');
    records.push({menuId: menu.id, name: menu.name, price: menu.price, date: localDate()});
    setStore('tmw_recommendations', records.slice(-50));
  }
  function show(menu, pool, criteria, focusResult = true) {
    const budgetLabel = formatPrice(criteria.budget) + (criteria.budgetMode === 'min' ? ' 이상' : ' 이하');
    result.hidden = false;
    result.innerHTML = `<h2 tabindex="-1">오늘의 추천 메뉴를 찾았어요!</h2><article class="result-card">
      ${safeImage(menu.image, menu.name)}<div><span class="eyebrow">추천 메뉴</span><h3>${menu.name}</h3>
      <div class="tags"><span class="tag">${expectedPrice(menu)}</span>${categoryTags(menu)}</div>
      <p>${menu.desc}</p><p class="reason">${TIME_NAMES[criteria.time]} · ${budgetLabel} · 조건에 맞는 메뉴 ${pool.length}개</p>
      <p class="price-note">${menu.portion} · ${PRICE_NOTE}</p>
      <div class="result-actions"><a class="button button-primary" href="./detail.html?id=${encodeURIComponent(menu.id)}">상세 정보</a>
      <button class="button button-ghost" id="save-meal" type="button">먹었다고 기록</button>
      ${favoriteButton(menu, 'button button-ghost')}${baeminLink()}</div>${baeminNote(menu)}</div>
      </article>${pool.length > 1 ? '<button class="button button-ghost" id="reroll" type="button">다른 메뉴 추천받기 ↻</button>' : '<p class="small-note">조건을 만족하는 메뉴가 하나뿐이에요.</p>'}`;
    const reroll = result.querySelector('#reroll');
    if (reroll) reroll.addEventListener('click', () => {
      const others = pool.filter(item => item.id !== menu.id);
      const next = others[Math.floor(Math.random() * others.length)];
      saveRecommendation(next);
      show(next, pool, criteria, false);
      result.querySelector('#reroll').focus({preventScroll: true});
    });
    result.querySelector('#save-meal').addEventListener('click', () => addMealRecord(menu));
    if (focusResult) result.querySelector('h2').focus();
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const budget = data.get('budget');
    const criteria = {
      time: data.get('time'),
      budget: budget === 'over50000' ? 50000 : Number(budget === 'custom' ? amount.value : budget),
      budgetMode: budget === 'over50000' ? 'min' : budget === 'custom' ? budgetMode.value : 'max',
      categories: data.getAll('category'), tastes: data.getAll('taste')
    };
    if (!Number.isSafeInteger(criteria.budget) || criteria.budget < 0) {
      amount.reportValidity();
      return;
    }
    const pool = filterRecommendations(MENUS, criteria);
    if (!pool.length) {
      result.hidden = false;
      result.innerHTML = '<div class="empty-state"><h2 tabindex="-1">조건에 맞는 메뉴가 없어요.</h2><p>예산이나 식사 시간을 바꾸거나, 선택한 종류·취향을 줄여 보세요.</p></div>';
      result.querySelector('h2').focus();
      return;
    }
    const menu = pool[Math.floor(Math.random() * pool.length)];
    saveRecommendation(menu);
    show(menu, pool, criteria);
  });
});
