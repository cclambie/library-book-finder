const $ = (id) => document.getElementById(id);
const STORE = 'bookfinder.libraries';
let libraries = JSON.parse(localStorage.getItem(STORE)) || Object.keys(CONFIG.libraries);
let books = [];
let request = 0;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function link(text, href, rel = 'noopener') {
  return el('a', { className: 'button', textContent: text, href, target: '_blank', rel });
}

const cache = new Map();
const queue = [];
let running = 0;

// At most four lookups at a time, so a search doesn't flood the service.
function lookUp(url) {
  if (!cache.has(url)) {
    cache.set(url, new Promise((resolve, reject) => {
      queue.push(() => fetch(url)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then(resolve, (error) => { cache.delete(url); reject(error); }));
      next();
    }));
  }
  return cache.get(url);
}

function next() {
  while (running < 4 && queue.length) {
    running++;
    queue.shift()().finally(() => { running--; next(); });
  }
}

async function showAvailability(button, book, key, name) {
  const show = (state, text) => {
    button.className = 'button ' + state;
    button.textContent = `${name}: ${text}`;
  };
  try {
    const data = await lookUp(Links.availabilityUrl(book, key));
    const state = Links.availability(data.items, book);
    if (state === 'available') show('yes', 'available now');
    else if (state === 'waitlist') show('yes', 'there, waitlist');
    else if (CONFIG.requests[key]) {
      show('ask', 'not found, request it');
      button.href = CONFIG.requests[key];
    } else show('no', 'not found');
  } catch {
    show('unknown', 'couldn’t check, tap to search');
  }
}

// Only check books once they scroll into view.
const pending = new WeakMap();
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    observer.unobserve(entry.target);
    for (const args of pending.get(entry.target)) showAvailability(...args);
  }
});

function renderLibraries() {
  $('libraries').replaceChildren(...libraries.map((key) =>
    el('li', {}, el('span', { textContent: Links.libraryName(key, CONFIG.libraries) }),
      el('button', {
        type: 'button', textContent: 'Remove',
        onclick: () => saveLibraries(libraries.filter((k) => k !== key)),
      }))));
}

function saveLibraries(next) {
  libraries = next;
  localStorage.setItem(STORE, JSON.stringify(libraries));
  $('library-error').textContent = '';
  renderLibraries();
  renderBooks();
}

function renderBooks() {
  $('results').replaceChildren(...books.map((book) => {
    const cover = book.cover_i
      ? el('img', { src: `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`, alt: '', loading: 'lazy' })
      : el('div', { className: 'nocover' });
    const meta = [(book.author_name || []).slice(0, 3).join(', '), book.first_publish_year].filter(Boolean).join(' · ');
    const actions = el('div', { className: 'actions' });
    const amazon = link('Amazon: search', Links.amazonUrl(book, CONFIG), 'noopener sponsored');
    amazon.className = 'button unknown';
    actions.append(amazon);
    const checks = [];
    if (libraries.length) {
      for (const key of libraries) {
        const { label, href } = Links.libraryLink(book, key, CONFIG.libraries);
        const button = link(label, href);
        button.className = 'button unknown';
        if (!key.includes(':')) {
          button.textContent = `${label}: checking…`;
          checks.push([button, book, key, label]);
        }
        actions.append(button);
      }
    } else {
      actions.append(el('span', { className: 'hint', textContent: 'Add a library above for library links.' }));
    }
    const item = el('li', {}, cover,
      el('div', {}, el('h2', { textContent: book.title }), el('p', { textContent: meta }), actions));
    pending.set(item, checks);
    observer.observe(item);
    return item;
  }));
}

$('search').addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = $('query').value.trim();
  if (!query) return;
  const mine = ++request;
  $('status').textContent = 'Searching…';
  books = [];
  renderBooks();
  try {
    const response = await fetch(Links.searchUrl(query));
    if (!response.ok) throw new Error(response.status);
    const data = await response.json();
    if (mine !== request) return; // a newer search has started
    books = data.docs;
    $('status').textContent = books.length ? '' : 'No books found.';
    renderBooks();
  } catch {
    if (mine === request) $('status').textContent = 'Search failed. Check your connection and try again.';
  }
});

$('add-library').addEventListener('submit', (event) => {
  event.preventDefault();
  const key = Links.libraryKey($('library').value);
  $('library-error').textContent = key ? '' : 'Paste a libbyapp.com/library/… or library catalogue address.';
  if (!key) return;
  $('library').value = '';
  if (!libraries.includes(key)) saveLibraries([...libraries, key]);
});

$('export').addEventListener('click', () => {
  const file = new Blob([JSON.stringify(libraries, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  el('a', { href: url, download: 'book-finder-libraries.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('import').addEventListener('click', () => $('import-file').click());

// Importing replaces the current list.
$('import-file').addEventListener('change', async () => {
  const file = $('import-file').files[0];
  if (!file) return;
  const list = Links.parseLibraries(await file.text());
  $('import-file').value = '';
  if (list) saveLibraries(list);
  else $('library-error').textContent = 'That isn’t a Book Finder library file.';
});

renderLibraries();
