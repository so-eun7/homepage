// 인트로를 거쳤는지 브라우저에 기억합니다. 안쪽 페이지 주소로 바로 접속하는 것도 허용합니다.
(function () {
  const key = 'tmw_welcome_seen';
  const params = new URLSearchParams(location.search);
  const continueToHome = params.get('enter') === '1';
  let seen = false;
  try { seen = localStorage.getItem(key) === '1'; } catch (error) { /* 저장이 막혀도 이동할 수 있어요. */ }
  const page = document.currentScript.dataset.page;

  if (page === 'intro' && seen) {
    document.documentElement.classList.add('route-pending');
    location.replace('./index.html');
  } else if (page === 'home' && !seen && !continueToHome) {
    // 뒤로 가기를 눌러도 자동 이동한 진입 주소가 반복되지 않도록 replace를 사용해요.
    document.documentElement.classList.add('route-pending');
    location.replace('./intro.html');
  } else if (page === 'home' && continueToHome) {
    try {
      localStorage.setItem(key, '1');
      params.delete('enter');
      const query = params.toString();
      history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
    } catch (error) { /* 저장을 차단한 설정에서는 enter=1 주소를 그대로 사용합니다. */ }
  }
}());
