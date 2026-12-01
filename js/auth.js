// Supabase 설정이 없으면 이 브라우저에서만 쓰는 체험 계정을 이용해요.
async function passwordHash(value) {
  if (!window.crypto?.subtle) throw new Error('체험 로그인은 localhost 또는 HTTPS 주소에서 이용해 주세요.');
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes)).map(number => number.toString(16).padStart(2, '0')).join('');
}
async function supabaseAuth(signup, email, password, nickname) {
  const config = window.APP_CONFIG;
  if (!config?.url || !config.key) return null;
  const endpoint = signup ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
  const response = await fetch(config.url.replace(/\/$/, '') + endpoint, {
    method: 'POST', headers: {'Content-Type': 'application/json', apikey: config.key},
    body: JSON.stringify(signup ? {email, password, data: {nickname}} : {email, password})
  });
  const data = await response.json();
  if (!response.ok) throw new Error(signup ? '가입하지 못했어요. 이메일과 비밀번호를 확인해 주세요.' : '로그인하지 못했어요. 이메일과 비밀번호를 확인해 주세요.');
  return data;
}

document.addEventListener('DOMContentLoaded', () => {
  const signup = Boolean(document.querySelector('#signup-form'));
  const form = document.querySelector(signup ? '#signup-form' : '#login-form');
  const message = document.querySelector('#auth-message');
  const requestedNext = new URLSearchParams(location.search).get('next') || '';
  const next = /^\.\/calendar\.html(?:\?menu=[a-z0-9-]+)?$/.test(requestedNext) ? requestedNext : homeLink();
  if (next !== homeLink()) {
    document.querySelector('#other-auth').href += '?next=' + encodeURIComponent(next);
    if (!signup) message.textContent = '식사 기록을 남기려면 로그인해 주세요.';
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    message.textContent = '';
    try {
      const email = document.querySelector('#email').value.trim().toLowerCase();
      const password = document.querySelector('#password').value;
      let nickname = document.querySelector('#nickname')?.value.trim() || email.split('@')[0];
      const data = await supabaseAuth(signup, email, password, nickname);
      let id = email;
      if (data) {
        if (signup && !data.access_token) {
          message.textContent = '가입 확인 메일을 확인한 뒤 로그인해 주세요.';
          return;
        }
        id = data.user.id;
        nickname = data.user.user_metadata?.nickname || nickname;
        localStorage.setItem('tmw_access_token', data.access_token);
        if (data.refresh_token) localStorage.setItem('tmw_refresh_token', data.refresh_token);
      } else {
        const users = getStore('tmw_demo_users');
        const hashed = await passwordHash(password);
        const found = users.find(user => user.email.toLowerCase() === email);
        if (signup) {
          if (found) throw new Error('이미 가입한 이메일이에요.');
          users.push({email, passwordHash: hashed, nickname});
          if (!setStore('tmw_demo_users', users)) throw new Error('브라우저에 체험 계정을 저장할 수 없어요.');
        } else {
          if (found?.passwordHash !== hashed) throw new Error('이메일 또는 비밀번호를 확인해 주세요.');
          nickname = found.nickname;
        }
        localStorage.removeItem('tmw_access_token');
        localStorage.removeItem('tmw_refresh_token');
      }
      if (!setStore('tmw_user', {id, email, nickname})) throw new Error('브라우저에 로그인 상태를 저장할 수 없어요.');
      if (data && signup) await syncProfile().catch(() => {});
      location.href = next;
    } catch (error) {
      message.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
});
