document.addEventListener('DOMContentLoaded', () => {
  const area = document.querySelector('#today-pick');
  const nextButton = document.querySelector('#next-today');
  if (!MENUS.length) {
    area.textContent = '표시할 메뉴가 없어요.';
    return;
  }
  // 같은 날 첫 추천은 같고, 다시 뽑으면 지금 보고 있는 음식은 제외합니다.
  const today = Date.parse(localDate()) / 86400000;
  let menu = MENUS[today % MENUS.length];
  function draw() {
    area.innerHTML = `${safeImage(menu.image, menu.name)}<div class="featured-copy">
      <span class="eyebrow">오늘의 한 접시</span><h3>${menu.name}</h3>
      <div class="tags"><span class="tag">${expectedPrice(menu)}</span>${categoryTags(menu)}</div>
      <p>${menu.desc}</p><p class="price-note">${menu.portion} · ${PRICE_NOTE}</p>
      <a class="button button-primary" href="./detail.html?id=${encodeURIComponent(menu.id)}">상세 정보 보기</a>
    </div>`;
  }
  draw();
  nextButton.hidden = MENUS.length < 2;
  nextButton.addEventListener('click', () => {
    const others = MENUS.filter(item => item.id !== menu.id);
    menu = others[Math.floor(Math.random() * others.length)];
    draw();
  });
  document.querySelector('#random-home').addEventListener('click', () => {
    const randomMenu = MENUS[Math.floor(Math.random() * MENUS.length)];
    location.href = './detail.html?id=' + encodeURIComponent(randomMenu.id);
  });
});
