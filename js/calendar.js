document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(location.search);
  const requestedMenu = findMenu(params.get('menu'));
  if (!requireLogin('./calendar.html' + (requestedMenu ? '?menu=' + requestedMenu.id : ''))) return;
  const grid = document.querySelector('#calendar-grid');
  const title = document.querySelector('#month-title');
  const recordsBox = document.querySelector('#selected-records');
  const form = document.querySelector('#meal-form');
  const dateInput = document.querySelector('#meal-date');
  const menuSelect = document.querySelector('#meal-menu');
  const status = document.querySelector('#meal-status');
  const submitButton = form.querySelector('button[type="submit"]');
  let selected = localDate();
  let cursor = new Date();
  cursor.setDate(1); // 31일에 이전 달로 가도 달을 건너뛰지 않게 합니다.
  for (const menu of MENUS) menuSelect.add(new Option(`${menu.name} · ${expectedPrice(menu)}`, menu.id));
  if (requestedMenu) menuSelect.value = requestedMenu.id;
  dateInput.value = selected;

  function draw() {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const records = getMeals();
    title.textContent = `${year}년 ${month + 1}월`;
    let days = ['일','월','화','수','목','금','토'].map(day => `<div class="calendar-weekday">${day}</div>`).join('');
    const first = new Date(year, month, 1).getDay();
    const last = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < first; i++) days += '<div class="calendar-day empty"></div>';
    for (let day = 1; day <= last; day++) {
      const date = localDate(new Date(year, month, day));
      const recordsToday = records.filter(record => record.date === date);
      days += `<button type="button" class="calendar-day ${date === selected ? 'selected' : ''}" data-date="${date}" aria-pressed="${date === selected}"><b>${day}</b>
        ${recordsToday.slice(0, 2).map(record => `<span>${escapeHTML(findMenu(record.menuId)?.name || record.name)}</span>`).join('')}${recordsToday.length > 2 ? `<small>+${recordsToday.length - 2}</small>` : ''}</button>`;
    }
    grid.innerHTML = days;
    const selectedMeals = records.filter(record => record.date === selected);
    document.querySelector('#selected-date-title').textContent = selected + ' 식사 기록';
    recordsBox.innerHTML = selectedMeals.length ? selectedMeals.map(record => {
      const menu = findMenu(record.menuId);
      const name = menu?.name || record.name;
      return `<article class="record-row">${safeImage(menu?.image, name)}<div><b>${escapeHTML(name)}</b><p>실제 지출 ${formatPrice(record.price)}</p></div>
        <button class="small-button" type="button" data-delete="${escapeHTML(record.id)}">삭제</button></article>`;
    }).join('') : '<p class="empty-state">이 날짜의 식사 기록이 없어요.</p>';
  }
  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-date]');
    if (!button) return;
    selected = dateInput.value = button.dataset.date;
    draw();
    grid.querySelector(`[data-date="${selected}"]`).focus();
  });
  recordsBox.addEventListener('click', async event => {
    const button = event.target.closest('[data-delete]');
    if (!button || !confirm('이 식사 기록을 삭제할까요?')) return;
    button.disabled = true;
    try { await removeMeal(button.dataset.delete); status.textContent = '식사 기록을 삭제했어요.'; draw(); }
    catch (error) { status.textContent = '식사 기록을 삭제하지 못했어요. 연결 상태를 확인해 주세요.'; button.disabled = false; }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const menu = findMenu(menuSelect.value);
    const priceInput = document.querySelector('#meal-price');
    const date = dateInput.value;
    if (!menu || !date || !priceInput.validity.valid || !priceInput.value) return;
    const record = {id: Date.now() + '-' + Math.random().toString(36).slice(2, 10), menuId: menu.id, name: menu.name, price: Number(priceInput.value), date};
    submitButton.disabled = true;
    try {
      await storeMeal(record);
      selected = date;
      cursor = new Date(selected + 'T12:00:00');
      cursor.setDate(1);
      priceInput.value = '';
      status.textContent = '실제 지출을 식사 기록에 저장했어요.';
      draw();
    } catch (error) { status.textContent = '식사 기록을 저장하지 못했어요. 연결 상태를 확인해 주세요.'; }
    finally { submitButton.disabled = false; }
  });
  document.querySelector('#prev-month').onclick = () => { cursor.setMonth(cursor.getMonth() - 1); draw(); };
  document.querySelector('#next-month').onclick = () => { cursor.setMonth(cursor.getMonth() + 1); draw(); };
  draw();
  submitButton.disabled = true;
  try { await loadCloudRecords(); draw(); }
  catch (error) { status.textContent = '서버에서 식사 기록을 불러오지 못했어요. 이 브라우저에 남은 기록을 표시해요.'; }
  finally { submitButton.disabled = false; }
});
