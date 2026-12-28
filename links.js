// Pure functions that build URLs, shared by the app and its tests.
(function (root) {
  function isbnOf(text) {
    const s = text.replace(/[\s-]/g, '').toUpperCase();
    return /^(\d{9}[\dX]|97[89]\d{10})$/.test(s) ? s : null;
  }

  function searchUrl(query) {
    const isbn = isbnOf(query);
    const params = new URLSearchParams({
      q: isbn ? 'isbn:' + isbn : query.trim(),
      fields: 'key,title,author_name,first_publish_year,cover_i',
      limit: '20',
    });
    return 'https://openlibrary.org/search.json?' + params;
  }

  function terms(book) {
    return [book.title, book.author_name && book.author_name[0]].filter(Boolean).join(' ');
  }

  function amazonUrl(book, config) {
    const params = new URLSearchParams({ k: terms(book), i: 'stripbooks' });
    if (config.amazonTag) params.set('tag', config.amazonTag);
    return `https://${config.amazonDomain}/s?${params}`;
  }

  // Accepts a Libby link, a BiblioCommons catalogue link, or a bare Libby short name.
  // Libby entries are stored as the key; catalogues as "catalog:<code>".
  function libraryKey(input) {
    const s = input.trim().toLowerCase();
    const link = s.match(/libbyapp\.com\/(?:library|search)\/([a-z0-9-]+)/);
    if (link) return link[1];
    const catalog = s.match(/^(?:https?:\/\/)?([a-z0-9-]+)\.bibliocommons\.com(?:[/?#]|$)/);
    if (catalog) return 'catalog:' + catalog[1];
    const spydus = s.match(/^(?:https?:\/\/)?([a-z0-9.-]+)\/cgi-bin\/spydus\.exe(?:[/?#]|$)/);
    if (spydus) return 'spydus:' + spydus[1];
    return /^[a-z0-9-]+$/.test(s) ? s : null;
  }

  // A saved or imported list of library keys, or null if the text isn't one.
  function parseLibraries(text) {
    let list;
    try { list = JSON.parse(text); } catch { return null; }
    const key = /^(spydus:[a-z0-9.-]+|(catalog:)?[a-z0-9-]+)$/;
    if (!Array.isArray(list) || !list.every((k) => typeof k === 'string' && key.test(k))) return null;
    return [...new Set(list)];
  }

  function libraryName(key, names = {}) {
    const [kind, code] = key.includes(':') ? key.split(':') : ['libby', key];
    return `${names[key] || code} ${kind === 'libby' ? 'Libby' : 'catalogue'}`;
  }

  function libraryLink(book, key, names) {
    const label = libraryName(key, names);
    const [kind, code] = key.includes(':') ? key.split(':') : ['libby', key];
    if (kind === 'libby') return { label, href: libbyUrl(book, code) };
    if (kind === 'spydus') {
      const search = new URLSearchParams({ ENTRY: terms(book), ENTRY_NAME: 'BS', ENTRY_TYPE: 'K' });
      return { label, href: `https://${code}/cgi-bin/spydus.exe/ENQ/WPAC/BIBENQ?${search}` };
    }
    const params = new URLSearchParams({ query: terms(book), searchType: 'keyword' });
    return { label, href: `https://${code}.bibliocommons.com/v2/search?${params}` };
  }

  function libbyUrl(book, key) {
    return `https://libbyapp.com/search/${key}/search/query-${encodeURIComponent(terms(book))}/page-1`;
  }

  // Libby's own public search. It is not a documented API and could change.
  function availabilityUrl(book, key) {
    const params = new URLSearchParams({ query: terms(book), perPage: '24', page: '1' });
    return `https://thunder.api.overdrive.com/v2/libraries/${key}/media?${params}`;
  }

  // Compare titles without subtitles, brackets, accents, punctuation or a leading article.
  function plain(text) {
    return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/\(.*?\)|[:;].*$/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
      .replace(/^(the|a|an) /, '');
  }

  // 'available' (borrow now), 'waitlist' (owned, all copies out) or 'missing'.
  function availability(items, book) {
    const title = plain(book.title);
    const surname = plain(book.author_name && book.author_name[0]).split(' ').pop();
    const owned = items.filter((item) => item.isOwned && plain(item.title) === title &&
      plain(item.firstCreatorName).split(' ').includes(surname || plain(item.firstCreatorName).split(' ')[0]));
    if (!owned.length) return 'missing';
    return owned.some((item) => item.isAvailable) ? 'available' : 'waitlist';
  }

  const api = { availabilityUrl, availability, isbnOf, searchUrl, amazonUrl, libraryKey, libbyUrl, libraryName, libraryLink, parseLibraries };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Links = api;
})(this);
