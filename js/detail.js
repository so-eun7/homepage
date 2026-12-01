document.addEventListener('DOMContentLoaded', () => {
  const area = document.querySelector('#detail-content');
  const id = new URLSearchParams(location.search).get('id');
  const menu = id ? findMenu(id) : MENUS[0];
  if (!menu) {
    area.innerHTML = '<p class="empty-state">해당 메뉴를 찾을 수 없어요. 음식 목록에서 다시 골라 주세요.</p>';
    return;
  }
  area.innerHTML = `<article class="detail-panel">${safeImage(menu.image, menu.name)}
    <div class="detail-copy"><span class="eyebrow">${menu.categoryName} 메뉴</span><h2>${menu.name}</h2>
      <div class="tags">${categoryTags(menu)}</div><p>${menu.desc}</p>
      <table class="detail-info"><tbody>
        <tr><th scope="row">음식 종류</th><td>${menu.categoryNames.join(' · ')}</td></tr>
        <tr><th scope="row">예상 가격</th><td>${expectedPrice(menu)}<br><small>${menu.portion}</small></td></tr>
        <tr><th scope="row">음식 취향</th><td>${menu.tasteNames.join(' · ')}</td></tr>
        <tr><th scope="row">추천 식사 시간</th><td>${menu.timeNames.join(' · ')}</td></tr>
      </tbody></table>
      <p class="price-note">${PRICE_NOTE}</p>
      <div class="result-actions"><button class="button button-primary" id="record" type="button">먹었다고 기록</button>
        ${favoriteButton(menu, 'button button-ghost')}${baeminLink()}</div>${baeminNote(menu)}
    </div></article>`;
  document.querySelector('#record').addEventListener('click', () => addMealRecord(menu));
});
