// Frontend logic
const main = document.getElementById('main');
const safe = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const val = id => document.getElementById(id).value;
let me = null;

async function api(url, data) {
  const res = await fetch(url, data && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error);
  return out;
}

// POST karun page refresh karne
async function send(url, data) {
  try { await api(url, data); await show(); } catch (e) { alert(e.message); }
}

const postHtml = p => `
  <div class="card">
    <a href="#user-${p.user_id}"><b>@${safe(p.username)}</b></a>
    <p>${safe(p.text)}</p>
    <button onclick="send('/api/posts/${p.id}/like', {})">❤ Like (${p.likes})</button>
    ${p.comments.map(c => `<p><b>${safe(c.username)}:</b> ${safe(c.text)}</p>`).join('')}
    <input id="c${p.id}" placeholder="Comment liha">
    <button onclick="send('/api/posts/${p.id}/comments', { text: val('c${p.id}') })">Comment</button>
  </div>`;

async function show() {
  me = await api('/api/me');
  const links = document.getElementById('links');

  if (!me) {
    links.innerHTML = '';
    main.innerHTML = `<div class="card"><h2>Login / Register</h2>
      <input id="username" placeholder="Username">
      <input id="password" type="password" placeholder="Password (min 6)">
      <button onclick="auth('login')">Login</button>
      <button onclick="auth('register')">Register</button></div>`;
    return;
  }

  links.innerHTML = `<a href="#">Feed</a><a href="#user-${me.id}">My Profile</a>
    <a href="#" onclick="logout()">Logout</a>`;

  // URL madhe #user-2 asel tar profile page, nahi tar feed
  const userId = location.hash.startsWith('#user-') ? Number(location.hash.slice(6)) : null;
  let top;
  if (userId) {
    const u = await api('/api/users/' + userId);
    top = `<div class="card"><h2>@${safe(u.username)}</h2>
      <p>${safe(u.bio || 'No bio yet')}</p>
      <p><b>${u.followers}</b> followers · <b>${u.following}</b> following</p>
      ${u.id === me.id
        ? `<input id="bio" placeholder="Tumcha bio" value="${safe(u.bio)}">
           <button onclick="send('/api/bio', { bio: val('bio') })">Save bio</button>`
        : `<button onclick="send('/api/users/${u.id}/follow', {})">
           ${u.isFollowing ? 'Unfollow' : 'Follow'}</button>`}
    </div>`;
  } else {
    top = `<div class="card"><textarea id="text" placeholder="Kay chalu aahe?"></textarea>
      <button onclick="send('/api/posts', { text: val('text') })">Post</button></div>`;
  }

  const posts = await api('/api/posts' + (userId ? '?user=' + userId : ''));
  main.innerHTML = top + posts.map(postHtml).join('');
}

async function auth(type) {
  await send('/api/' + type, { username: val('username'), password: val('password') });
}

async function logout() {
  await api('/api/logout', {});
  location.hash = '';
  show();
}

window.onhashchange = show;
show();
