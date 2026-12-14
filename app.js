/* Nadila Sweetcake — toko statis.
   Katalog produk ada di products.json (bisa diedit lewat Pages CMS atau editor teks).
   Tidak ada backend, pembayaran, atau pengiriman pesanan sungguhan. */
const CATALOG_URL = 'products.json';
const CART_KEY = 'nadila-sweetcake-demo-cart';
const ORDER_KEY = 'nadila-sweetcake-demo-orders';
const REVIEW_KEY = 'nadila-sweetcake-demo-reviews';
const MAX_QTY = 99;

/* Kunci publik Supabase — aman dipasang di frontend selama RLS aktif. */
const SUPABASE_URL = 'https://qxyxzfhenxjdpqhtmtxx.supabase.co';
const SUPABASE_KEY = 'sb_publishable_3RPFvVMWakhoLdJVTbTtxw_CY1YvghM';
const SUPABASE_READY = Boolean(SUPABASE_URL && SUPABASE_KEY && typeof fetch === 'function');
/* QRIS statis merchant (hasil decode images/qris.png).
   Dipakai untuk membuat contoh QRIS dinamis dengan nominal terkunci. */
const QRIS_STATIC_PAYLOAD = '00020101021126570011ID.DANA.WWW011893600915300511372002090051137200303UMI51440014ID.CO.QRIS.WWW0215ID10264929951820303UMI5204654053033605802ID5910Tulum Cell6014Kab. Indramayu610545217630421FB';

function crc16ccitt(text) {
  let crc = 0xFFFF;
  for (let i = 0; i < text.length; i += 1) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/* Ubah QRIS statis menjadi dinamis: tag 01 = 12, sisipkan tag 54 (nominal), hitung ulang CRC. */
function buildDynamicQris(amount) {
  const amountText = String(Math.round(Number(amount) || 0));
  if (!(Number(amount) > 0)) return '';
  const tags = [];
  let i = 0;
  while (i + 4 <= QRIS_STATIC_PAYLOAD.length) {
    const id = QRIS_STATIC_PAYLOAD.slice(i, i + 2);
    const length = Number(QRIS_STATIC_PAYLOAD.slice(i + 2, i + 4));
    if (!Number.isInteger(length) || length < 0 || i + 4 + length > QRIS_STATIC_PAYLOAD.length) return '';
    if (id === '63') break;
    tags.push([id, QRIS_STATIC_PAYLOAD.slice(i + 4, i + 4 + length)]);
    i += 4 + length;
  }
  const map = new Map(tags);
  map.set('01', '12');
  map.set('54', amountText);
  const body = [...map.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([id, value]) => id + String(value.length).padStart(2, '0') + value)
    .join('') + '6304';
  return body + crc16ccitt(body);
}


const rupiah = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
const $ = selector => document.querySelector(selector);
const grid = $('#product-grid');
const filterRow = $('#filter-row');
const cartDrawer = $('#cart-drawer');
const drawerBackdrop = $('#drawer-backdrop');
const toastEl = $('#toast');
let activeFilter = 'Semua';
let PRODUCTS = [];
let cart = {};
let toastTimer;
let cartReturnFocus = null;
let checkoutReturnFocus = null;

/* ---------- supabase (REST langsung, tanpa SDK) ---------- */
function supaEnabled() {
  return SUPABASE_READY;
}

async function supaRequest(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    let detail = '';
    try { detail = String(await response.text()).slice(0, 160); } catch { detail = ''; }
    throw new Error(`Supabase ${response.status} ${detail}`.trim());
  }
  return response;
}

async function sendOrder(order) {
  if (!supaEnabled()) return false;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
  try {
    await supaRequest('orders', {
      method: 'POST',
      signal: controller ? controller.signal : undefined,
      body: JSON.stringify({
        order_code: order.id,
        customer_name: order.name,
        phone: String(order.phone).replace(/\D/g, ''),
        delivery_date: order.date || null,
        address: order.address,
        note: order.note || null,
        payment: order.payment === 'COD' ? 'COD' : 'QRIS',
        total: order.total,
        items: order.items
      })
    });
    return true;
  } catch (error) {
    if (typeof console !== 'undefined') console.warn('Pesanan belum masuk ke server:', error && error.message);
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function sendReview(review) {
  if (!supaEnabled()) return false;
  try {
    await supaRequest('reviews', {
      method: 'POST',
      body: JSON.stringify({
        reviewer: review.name || null,
        rating: review.rating,
        comment: review.comment
      })
    });
    return true;
  } catch (error) {
    if (typeof console !== 'undefined') console.warn('Ulasan belum masuk ke server:', error && error.message);
    return false;
  }
}

async function fetchRemoteReviews() {
  if (!supaEnabled()) return [];
  const response = await supaRequest('reviews?select=reviewer,rating,comment,created_at&order=created_at.desc&limit=50');
  const rows = await response.json();
  if (!Array.isArray(rows)) return [];
  return rows
    .filter(row => row && Number.isInteger(row.rating) && typeof row.comment === 'string')
    .map(row => ({ name: String(row.reviewer || '').trim(), rating: row.rating, comment: row.comment, createdAt: row.created_at }));
}

/* ---------- utilitas ---------- */
function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function slug(text) {
  return String(text || '').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'produk';
}

/* Menerima angka (285000) maupun teks ("Rp 285.000") supaya aman saat diedit manual. */
function toPrice(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.round(value));
  const digits = String(value == null ? '' : value).replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

/* ---------- keranjang ---------- */
function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch { return {}; }
}

function saveCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
  catch { showToast('Penyimpanan lokal tidak tersedia di browser ini.'); }
}

/* Buang id yang sudah tidak ada di katalog dan batasi jumlah 1..99. */
function sanitizeCart() {
  const clean = {};
  const ids = new Set(PRODUCTS.map(p => p.id));
  Object.keys(cart).forEach(id => {
    const qty = Number(cart[id]);
    if (ids.has(id) && Number.isInteger(qty) && qty > 0) clean[id] = Math.min(qty, MAX_QTY);
  });
  cart = clean;
  saveCart();
}

function safeCount() {
  return Object.values(cart).reduce((sum, n) => sum + (Number.isInteger(n) && n > 0 ? n : 0), 0);
}

function total() {
  return PRODUCTS.reduce((sum, p) => sum + p.price * (cart[p.id] || 0), 0);
}

function addToCart(id) {
  const product = PRODUCTS.find(p => p.id === id);
  if (!product) return;
  cart[id] = Math.min((cart[id] || 0) + 1, MAX_QTY);
  saveCart(); renderCart();
  showToast(`${product.name} ditambahkan ke keranjang ♡`);
}

function updateQuantity(id, delta) {
  cart[id] = Math.min((cart[id] || 0) + delta, MAX_QTY);
  if (cart[id] <= 0) delete cart[id];
  saveCart(); renderCart();
}

/* ---------- katalog ---------- */
function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || '').trim();
  if (!name) return null;
  const category = String(raw.category || '').trim() || 'Lainnya';
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map(t => String(t).trim()).filter(Boolean)
    : String(raw.tags || '').split(',').map(t => t.trim()).filter(Boolean);
  return {
    id: slug(raw.id || name),
    name,
    category,
    tags,
    price: toPrice(raw.price),
    label: String(raw.label || '').trim(),
    description: String(raw.description || '').trim(),
    image: String(raw.image || '').trim(),
    alt: String(raw.alt || '').trim() || `Kue ${name}`
  };
}

/* Mendukung format {"products":[...]} maupun array langsung. */
function readCatalog(data) {
  const list = Array.isArray(data) ? data : (data && Array.isArray(data.products) ? data.products : null);
  if (!list) throw new Error('format products.json tidak dikenali');
  const used = new Set();
  return list.map(normalizeProduct).filter(Boolean).map(product => {
    let id = product.id;
    let n = 2;
    while (used.has(id)) id = `${product.id}-${n++}`;
    used.add(id);
    return { ...product, id };
  });
}

const CATALOG_COLUMNS = 'id,name,price,category,tags,label,description,image,alt,sort_order';

/* Sumber utama: tabel products di Supabase. Gagal/kosong -> products.json. */
async function loadCatalogFromSupabase() {
  if (!supaEnabled()) return [];
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
  try {
    const response = await supaRequest(`products?select=${CATALOG_COLUMNS}&active=eq.true&order=sort_order.asc`);
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length) return [];
    return readCatalog(rows);
  } catch (error) {
    if (typeof console !== 'undefined') console.warn('Katalog Supabase gagal, memakai products.json:', error && error.message);
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function loadCatalog() {
  const remote = await loadCatalogFromSupabase();
  if (remote.length) {
    PRODUCTS = remote;
    return remote;
  }
  const response = await fetch(`${CATALOG_URL}?v=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const products = readCatalog(await response.json());
  if (!products.length) throw new Error('katalog kosong');
  PRODUCTS = products;
  return products;
}

function catalogErrorMessage(error) {
  if (location.protocol === 'file:') {
    return 'Katalog tidak bisa dimuat karena file dibuka langsung. Jalankan server lokal dulu (lihat README).';
  }
  return `Katalog gagal dimuat (${error.message}). Periksa tabel products di Supabase atau produk cadangan products.json.`;
}

function setCatalogStatus(message, withRetry) {
  grid.replaceChildren();
  const note = document.createElement('p');
  note.className = 'catalog-status';
  note.textContent = message;
  grid.append(note);
  if (withRetry) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'button button-outline catalog-retry';
    retry.textContent = 'Coba lagi';
    retry.addEventListener('click', () => startCatalog());
    grid.append(retry);
  }
}

/* ---------- tampilan ---------- */
function renderFilters() {
  const categories = [];
  PRODUCTS.forEach(p => { if (!categories.includes(p.category)) categories.push(p.category); });
  const hasFavorite = PRODUCTS.some(p => p.tags.includes('Favorit'));
  const filters = ['Semua', ...(hasFavorite ? ['Favorit'] : []), ...categories];
  if (!filters.includes(activeFilter)) activeFilter = 'Semua';
  filterRow.replaceChildren();
  filters.forEach(name => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `filter-chip${name === activeFilter ? ' active' : ''}`;
    button.dataset.filter = name;
    button.setAttribute('aria-pressed', String(name === activeFilter));
    button.append(document.createTextNode(name === 'Semua' ? 'Semua kue' : name));
    if (name === 'Semua') {
      const count = document.createElement('span');
      count.textContent = String(PRODUCTS.length).padStart(2, '0');
      button.append(count);
    }
    button.addEventListener('click', () => { activeFilter = name; renderFilters(); renderProducts(); });
    filterRow.append(button);
  });
}

function markImageFallback(wrap, alt) {
  wrap.classList.add('image-fallback');
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', `${alt} — foto belum tersedia`);
}

function renderProducts() {
  if (!PRODUCTS.length) {
    setCatalogStatus('Memuat katalog…', false);
    return;
  }
  const visible = PRODUCTS.filter(p => activeFilter === 'Semua' || p.category === activeFilter || p.tags.includes(activeFilter));
  grid.replaceChildren();
  if (!visible.length) {
    setCatalogStatus(`Belum ada produk untuk kategori “${activeFilter}”.`, false);
    return;
  }
  visible.forEach(product => {
    const article = document.createElement('article');
    article.className = 'product-card';
    const imageWrap = document.createElement('div');
    imageWrap.className = 'product-image';
    if (product.image) {
      const image = document.createElement('img');
      image.src = product.image;
      image.alt = product.alt;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        image.remove();
        markImageFallback(imageWrap, product.alt);
      }, { once: true });
      imageWrap.append(image);
    } else {
      markImageFallback(imageWrap, product.alt);
    }
    if (product.label) {
      const label = document.createElement('span');
      label.className = 'product-label';
      label.textContent = product.label;
      imageWrap.append(label);
    }
    const info = document.createElement('div');
    info.className = 'product-info';
    const name = document.createElement('h3');
    name.className = 'product-name';
    name.textContent = product.name;
    const price = document.createElement('span');
    price.className = 'product-price';
    price.textContent = rupiah(product.price);
    const description = document.createElement('p');
    description.className = 'product-description';
    description.textContent = product.description;
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'product-add';
    add.textContent = '+';
    add.setAttribute('aria-label', `Tambah ${product.name} ke keranjang`);
    add.addEventListener('click', () => addToCart(product.id));
    info.append(name, price, description, add);
    article.tabIndex = 0;
    article.setAttribute('role', 'button');
    article.setAttribute('aria-label', `Lihat detail ${product.name}`);
    article.addEventListener('click', event => {
      if (event.target && event.target.closest && event.target.closest('.product-add')) return;
      openProduct(product.id);
    });
    article.addEventListener('keydown', event => {
      if (event.target !== article) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      openProduct(product.id);
    });
    article.append(imageWrap, info);
    grid.append(article);
  });
}

function renderCart() {
  const count = safeCount();
  $('#cart-count').textContent = count;
  const badge = $('#cart-count');
  badge.classList.remove('bump');
  void badge.offsetWidth;
  badge.classList.add('bump');
  $('#drawer-count').textContent = `(${count})`;
  $('#cart-subtotal').textContent = rupiah(total());
  $('#checkout-total').textContent = rupiah(total());
  const items = $('#cart-items');
  items.replaceChildren();
  PRODUCTS.filter(p => cart[p.id]).forEach(p => {
    const row = document.createElement('div');
    row.className = 'cart-line';
    if (p.image) {
      const img = document.createElement('img');
      img.src = p.image;
      img.alt = '';
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        const thumb = document.createElement('div');
        thumb.className = 'cart-line-thumb image-fallback';
        img.replaceWith(thumb);
      }, { once: true });
      row.append(img);
    } else {
      const thumb = document.createElement('div');
      thumb.className = 'cart-line-thumb image-fallback';
      row.append(thumb);
    }
    const details = document.createElement('div');
    const name = document.createElement('h3');
    name.textContent = p.name;
    const price = document.createElement('small');
    price.textContent = rupiah(p.price);
    const quantity = document.createElement('div');
    quantity.className = 'quantity';
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.textContent = '−';
    minus.setAttribute('aria-label', `Kurangi ${p.name}`);
    minus.addEventListener('click', () => updateQuantity(p.id, -1));
    const amount = document.createElement('span');
    amount.textContent = cart[p.id];
    const plus = document.createElement('button');
    plus.type = 'button';
    plus.textContent = '+';
    plus.setAttribute('aria-label', `Tambah ${p.name}`);
    plus.addEventListener('click', () => updateQuantity(p.id, 1));
    quantity.append(minus, amount, plus);
    details.append(name, price, quantity);
    const linePrice = document.createElement('span');
    linePrice.className = 'cart-line-price';
    linePrice.textContent = rupiah(p.price * cart[p.id]);
    row.append(details, linePrice);
    items.append(row);
  });
  $('#cart-empty').classList.toggle('visible', count === 0);
  $('#cart-summary').style.display = count ? 'block' : 'none';
}

/* ---------- detail produk ---------- */
let detailProduct = null;
let detailQty = 1;
let detailReturnFocus = null;

function productIdFromHash() {
  try {
    if (typeof location === 'undefined' || typeof location.hash !== 'string') return '';
    if (!location.hash.startsWith('#produk-')) return '';
    return decodeURIComponent(location.hash.slice('#produk-'.length));
  } catch { return ''; }
}

function setDetailQty(next) {
  detailQty = Math.max(1, Math.min(Number(next) || 1, MAX_QTY));
  const el = $('#product-qty');
  if (el) el.textContent = String(detailQty);
}

function openProduct(id, fromHash = false) {
  const product = PRODUCTS.find(p => p.id === id);
  if (!product) return;
  detailProduct = product;
  setDetailQty(1);
  const media = $('#product-modal-media');
  media.replaceChildren();
  if (product.image) {
    const image = document.createElement('img');
    image.src = product.image;
    image.alt = product.alt;
    image.decoding = 'async';
    image.addEventListener('error', () => {
      image.remove();
      markImageFallback(media, product.alt);
    }, { once: true });
    media.append(image);
  } else {
    markImageFallback(media, product.alt);
  }
  $('#product-modal-eyebrow').textContent = product.label ? `${product.category} · ${product.label}` : product.category;
  $('#product-modal-title').textContent = product.name;
  $('#product-modal-price').textContent = rupiah(product.price);
  $('#product-modal-desc').textContent = product.description || 'Deskripsi produk belum ditambahkan.';
  const backdrop = $('#product-backdrop');
  const wasOpen = backdrop.classList.contains('open');
  if (!wasOpen) detailReturnFocus = document.activeElement;
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');
  if (!fromHash && typeof history !== 'undefined' && history.pushState) {
    const target = `#produk-${product.id}`;
    try { if (location.hash !== target) history.pushState({ produk: product.id }, '', target); } catch { /* file:// */ }
  }
  const close = $('#close-product');
  if (close && !wasOpen) close.focus();
}

function closeProduct(restore = true) {
  const backdrop = $('#product-backdrop');
  if (!backdrop || !backdrop.classList.contains('open')) return;
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  if (restore && detailReturnFocus && document.contains(detailReturnFocus)) {
    try { detailReturnFocus.focus(); } catch { /* elemen sudah hilang */ }
  }
  if (productIdFromHash() && typeof history !== 'undefined' && history.replaceState) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* file:// */ }
  }
  if (!cartDrawer.classList.contains('open') && !$('#checkout-backdrop').classList.contains('open')) {
    document.body.classList.remove('locked');
  }
  detailProduct = null;
}

function addDetailToCart() {
  if (!detailProduct) return;
  const product = detailProduct;
  const qty = detailQty;
  cart[product.id] = Math.min((cart[product.id] || 0) + qty, MAX_QTY);
  saveCart();
  renderCart();
  closeProduct();
  showToast(`${qty} × ${product.name} masuk keranjang ♡`);
}

/* ---------- ulasan ---------- */
let REMOTE_REVIEWS = [];

function loadReviews() {
  try {
    const saved = JSON.parse(localStorage.getItem(REVIEW_KEY) || '[]');
    return Array.isArray(saved)
      ? saved.filter(r => r && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5 && typeof r.comment === 'string')
      : [];
  } catch { return []; }
}

function combinedReviews() {
  const key = review => `${review.rating}|${String(review.comment).trim()}`;
  const seen = new Set(REMOTE_REVIEWS.map(key));
  return [...REMOTE_REVIEWS, ...loadReviews().filter(r => !seen.has(key(r)))]
    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
}

async function syncReviews() {
  try {
    REMOTE_REVIEWS = await fetchRemoteReviews();
    renderReviews();
  } catch (error) {
    if (typeof console !== 'undefined') console.warn('Ulasan server belum dimuat:', error && error.message);
  }
}

function renderReviews() {
  const reviews = combinedReviews();
  const list = $('#review-list');
  list.replaceChildren();
  if (!reviews.length) {
    $('#review-average').textContent = '—';
    $('#review-stars').textContent = '☆☆☆☆☆';
    $('#review-stars').setAttribute('aria-label', 'Belum ada rating');
    $('#review-count').textContent = 'Belum ada ulasan';
    const empty = document.createElement('p');
    empty.className = 'review-empty';
    empty.textContent = 'Belum ada ulasan. Jadilah yang pertama berbagi cerita.';
    list.append(empty);
    return;
  }
  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  $('#review-average').textContent = average.toFixed(1);
  $('#review-stars').textContent = '★'.repeat(Math.round(average)) + '☆'.repeat(5 - Math.round(average));
  $('#review-stars').setAttribute('aria-label', `Rata-rata ${average.toFixed(1)} dari 5 bintang`);
  $('#review-count').textContent = `${reviews.length} ulasan`;
  reviews.slice().reverse().forEach(review => {
    const card = document.createElement('article');
    card.className = 'review-card';
    const head = document.createElement('div');
    head.className = 'review-card-head';
    const identity = document.createElement('div');
    const author = document.createElement('strong');
    author.textContent = review.name || 'Pelanggan';
    const date = document.createElement('small');
    const parsed = new Date(review.createdAt);
    date.textContent = Number.isNaN(parsed.getTime()) ? 'Demo' : new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed);
    identity.append(author, date);
    const score = document.createElement('span');
    score.className = 'review-card-stars';
    score.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
    score.setAttribute('aria-label', `${review.rating} dari 5 bintang`);
    head.append(identity, score);
    const comment = document.createElement('p');
    comment.textContent = review.comment;
    card.append(head, comment);
    list.append(card);
  });
}

async function submitReview(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.busy === '1') return;
  const data = new FormData(form);
  const rating = Number(data.get('rating'));
  const comment = String(data.get('comment') || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 5) {
    showToast('Pilih rating dan tulis komentar minimal 5 karakter.');
    return;
  }
  form.dataset.busy = '1';
  const review = { name: String(data.get('reviewer') || '').trim().slice(0, 50), rating, comment: comment.slice(0, 600), createdAt: new Date().toISOString() };
  const sent = await sendReview(review);
  delete form.dataset.busy;
  if (sent) {
    form.reset();
    ['rating-1', 'rating-2', 'rating-3', 'rating-4', 'rating-5'].forEach(id => { const input = document.getElementById(id); if (input) input.checked = false; });
    showToast('Ulasan terkirim. Akan tampil setelah disetujui toko.');
    return;
  }
  try {
    const reviews = loadReviews();
    reviews.push(review);
    localStorage.setItem(REVIEW_KEY, JSON.stringify(reviews));
  } catch {
    showToast('Ulasan tidak dapat disimpan di browser ini.');
    return;
  }
  form.reset();
  ['rating-1', 'rating-2', 'rating-3', 'rating-4', 'rating-5'].forEach(id => { const input = document.getElementById(id); if (input) input.checked = false; });
  renderReviews();
  showToast('Server belum tersambung. Ulasan hanya tersimpan di perangkat ini.');
}

/* ---------- menu, fokus, panel ---------- */
const menuToggle = $('#menu-toggle');
const mobileNav = $('#mobile-nav');

function closeMenu() {
  if (!mobileNav || mobileNav.hidden) return;
  mobileNav.hidden = true;
  if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
}

function trapFocus(container, event) {
  const nodes = [...container.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
    .filter(el => el.getClientRects().length > 0);
  if (!nodes.length) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
}

function openCart() {
  cartReturnFocus = document.activeElement;
  closeMenu();
  cartDrawer.classList.add('open');
  drawerBackdrop.classList.add('open');
  cartDrawer.setAttribute('aria-hidden', 'false');
  $('#open-cart').setAttribute('aria-expanded', 'true');
  document.body.classList.add('locked');
  $('#close-cart').focus();
}

function closeCart(restore = true) {
  cartDrawer.classList.remove('open');
  drawerBackdrop.classList.remove('open');
  cartDrawer.setAttribute('aria-hidden', 'true');
  $('#open-cart').setAttribute('aria-expanded', 'false');
  if (!$('#checkout-backdrop').classList.contains('open')) document.body.classList.remove('locked');
  if (restore && cartReturnFocus && document.contains(cartReturnFocus)) cartReturnFocus.focus();
}

function localDateInput(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function openCheckout() {
  if (!safeCount()) { showToast('Pilih kue dulu, ya ♡'); return; }
  checkoutReturnFocus = $('#open-cart');
  closeMenu();
  closeCart(false);
  const backdrop = $('#checkout-backdrop');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');
  $('#checkout-form').reset();
  $('#checkout-content').hidden = false;
  $('#order-success').hidden = true;
  syncPaymentHint();
  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 1);
  $('#checkout-form [name="date"]').min = localDateInput(minDate);
  $('#checkout-total').textContent = rupiah(total());
  setTimeout(() => $('#checkout-form [name="name"]').focus(), 100);
}

function closeCheckout(restore = true) {
  const backdrop = $('#checkout-backdrop');
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  $('#order-success').hidden = true;
  $('#checkout-content').hidden = false;
  if (!cartDrawer.classList.contains('open')) document.body.classList.remove('locked');
  if (restore && checkoutReturnFocus && document.contains(checkoutReturnFocus)) checkoutReturnFocus.focus();
}

function syncPaymentHint() {
  const payment = $('#checkout-form [name="payment"]').value;
  const isQris = payment === 'QRIS';
  $('#payment-hint').textContent = isQris
    ? 'QRIS: nominal sudah terkunci di kode. Pembayaran belum diverifikasi otomatis, jadi tunjukkan bukti bayar ke toko.'
    : 'COD dipilih. Toko akan menghubungi pembeli untuk mengonfirmasi ketersediaan dan biaya antar.';
  const box = $('#qris-box');
  if (box) box.hidden = !isQris;
  if (isQris) renderQris();
}

/* QRIS dinamis: nominal ikut total keranjang, tertanam di kode (eksperimen). */
function renderQris() {
  const amount = total();
  const totalEl = $('#qris-total');
  if (totalEl) totalEl.textContent = rupiah(amount);
  const mount = $('#qris-sim');
  if (!mount) return;
  const payload = buildDynamicQris(amount);
  if (!payload) {
    mount.textContent = 'Nominal belum tersedia';
    return;
  }
  if (mount.dataset.payload === payload) return;
  mount.dataset.payload = payload;
  if (typeof qrcode !== 'function') {
    mount.textContent = 'QR tidak dapat dimuat';
    return;
  }
  try {
    const qr = qrcode(0, 'M');
    qr.addData(payload);
    qr.make();
    mount.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  } catch {
    mount.textContent = 'QR gagal dibuat';
  }
}

function makeOrderSummary(order) {
  const lines = order.items.map(item => `• ${item.name} × ${item.qty} — ${rupiah(item.price * item.qty)}`);
  return [
    'PESANAN NADILA SWEETCAKE',
    ...lines,
    `Total sementara: ${rupiah(order.total)}`,
    `Nama: ${order.name}`,
    `WhatsApp: ${order.phone}`,
    `Tanggal: ${order.date}`,
    `Alamat: ${order.address}`,
    `Pembayaran: ${order.payment}`,
    `Catatan: ${order.note || '—'}`
  ].join('\n');
}

function showSuccess(order) {
  const content = $('#order-success');
  content.replaceChildren();
  content.hidden = false;
  $('#checkout-content').hidden = true;
  const icon = document.createElement('div');
  icon.className = 'success-icon';
  icon.textContent = '✓';
  const title = document.createElement('h2');
  title.textContent = order.synced ? 'Pesanan terkirim!' : 'Pesanan tersimpan di perangkat';
  const text = document.createElement('p');
  if (order.synced) {
    text.textContent = order.payment === 'QRIS'
      ? 'Pesanan sudah masuk ke daftar toko. Pembayaran QRIS belum terverifikasi otomatis, jadi tunjukkan bukti bayar ke toko lewat WhatsApp.'
      : 'Pesanan sudah masuk ke daftar toko. Toko akan menghubungi lewat WhatsApp untuk konfirmasi alamat dan biaya antar.';
  } else {
    text.textContent = 'Server toko sedang tidak bisa dihubungi, jadi pesanan hanya tersimpan di browser ini. Simpan ringkasan di bawah dan kirim ke toko lewat WhatsApp.';
  }
  const number = document.createElement('div');
  number.className = 'order-number';
  number.textContent = `Nomor pesanan: ${order.id} · ${order.payment}`;
  const summary = document.createElement('pre');
  summary.className = 'order-summary-text';
  summary.textContent = makeOrderSummary(order);
  const actions = document.createElement('div');
  actions.className = 'success-actions';
  const copy = document.createElement('button');
  copy.className = 'button button-outline';
  copy.type = 'button';
  copy.textContent = 'Salin ringkasan';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(makeOrderSummary(order));
      showToast('Ringkasan pesanan disalin');
    } catch {
      showToast('Clipboard tidak tersedia; ringkasan tetap terlihat di atas');
    }
  });
  const close = document.createElement('button');
  close.className = 'button button-dark';
  close.type = 'button';
  close.textContent = 'Selesai';
  close.addEventListener('click', () => closeCheckout());
  actions.append(copy, close);
  content.append(icon, title, text, number, summary, actions);
}

async function submitOrder(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.busy === '1') return;
  if (!safeCount()) { closeCheckout(); showToast('Keranjang kosong'); return; }
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim();
  const phone = String(data.get('phone') || '').trim();
  const digits = phone.replace(/\D/g, '');
  const address = String(data.get('address') || '').trim();
  if (name.length < 2) { showToast('Isi nama penerima minimal 2 karakter'); form.querySelector('[name="name"]').focus(); return; }
  if (digits.length < 8 || digits.length > 15) { showToast('Nomor WhatsApp belum valid (8–15 angka)'); form.querySelector('[name="phone"]').focus(); return; }
  if (address.length < 5) { showToast('Alamat atau catatan “Ambil sendiri” wajib diisi'); form.querySelector('[name="address"]').focus(); return; }
  form.dataset.busy = '1';
  const order = {
    id: `NS-${Date.now().toString().slice(-7)}`,
    name,
    phone: digits,
    date: String(data.get('date') || ''),
    payment: String(data.get('payment') || 'QRIS'),
    address,
    note: String(data.get('note') || '').trim(),
    items: PRODUCTS.filter(p => cart[p.id]).map(p => ({ id: p.id, name: p.name, qty: cart[p.id], price: p.price })),
    total: total(),
    createdAt: new Date().toISOString(),
    synced: false
  };
  order.synced = await sendOrder(order);
  order.status = order.synced ? 'baru' : 'belum terkirim';
  let saved = false;
  try {
    const orders = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]');
    orders.push(order);
    localStorage.setItem(ORDER_KEY, JSON.stringify(orders));
    saved = true;
  } catch {
    saved = false;
  }
  delete form.dataset.busy;
  if (!order.synced && !saved) {
    showToast('Pesanan tidak bisa disimpan di browser ini.');
    return;
  }
  showSuccess(order);
  cart = {};
  saveCart();
  renderCart();
}

/* ---------- mulai ---------- */
async function startCatalog() {
  setCatalogStatus('Memuat katalog…', false);
  try {
    await loadCatalog();
    cart = loadCart();
    sanitizeCart();
    renderFilters();
    renderProducts();
    renderCart();
    const linked = productIdFromHash();
    if (linked && PRODUCTS.some(p => p.id === linked)) openProduct(linked, true);
  } catch (error) {
    setCatalogStatus(catalogErrorMessage(error), true);
    renderCart();
  }
}

$('#year').textContent = new Date().getFullYear();

if (menuToggle && mobileNav) {
  menuToggle.addEventListener('click', () => {
    const willOpen = mobileNav.hidden;
    mobileNav.hidden = !willOpen;
    menuToggle.setAttribute('aria-expanded', String(willOpen));
  });
  mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('click', event => {
    if (mobileNav.hidden) return;
    if (!mobileNav.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
  });
}

$('#open-cart').addEventListener('click', openCart);
$('#close-cart').addEventListener('click', () => closeCart());
drawerBackdrop.addEventListener('click', () => closeCart());
$('#checkout-start').addEventListener('click', openCheckout);
$('#close-checkout').addEventListener('click', () => closeCheckout());
$('#checkout-backdrop').addEventListener('click', event => { if (event.target.id === 'checkout-backdrop') closeCheckout(); });
$('#checkout-form').addEventListener('submit', submitOrder);
$('#checkout-form [name="payment"]').addEventListener('change', syncPaymentHint);
$('#review-form').addEventListener('submit', submitReview);
$('#close-product').addEventListener('click', () => closeProduct());
$('#product-backdrop').addEventListener('click', event => { if (event.target.id === 'product-backdrop') closeProduct(); });
$('#product-qty-minus').addEventListener('click', () => setDetailQty(detailQty - 1));
$('#product-qty-plus').addEventListener('click', () => setDetailQty(detailQty + 1));
$('#product-modal-add').addEventListener('click', addDetailToCart);

$('#browse-cakes').addEventListener('click', () => { closeCart(); $('#koleksi').scrollIntoView({ behavior: 'smooth' }); });
$('#clear-cart').addEventListener('click', () => {
  if (!safeCount()) return;
  if (confirm('Kosongkan keranjang? Semua pilihan akan dihapus.')) {
    cart = {}; saveCart(); renderCart(); showToast('Keranjang dikosongkan');
  }
});
$('#custom-order-link').addEventListener('click', event => {
  event.preventDefault();
  showToast('Untuk desain khusus, silakan hubungi toko — kontak resmi belum diatur.');
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeMenu();
    if ($('#product-backdrop').classList.contains('open')) closeProduct();
    else if ($('#checkout-backdrop').classList.contains('open')) closeCheckout();
    else if (cartDrawer.classList.contains('open')) closeCart();
    return;
  }
  if (event.key === 'Tab') {
    if ($('#product-backdrop').classList.contains('open')) trapFocus($('#product-backdrop'), event);
    else if ($('#checkout-backdrop').classList.contains('open')) trapFocus($('#checkout-backdrop'), event);
    else if (cartDrawer.classList.contains('open')) trapFocus(cartDrawer, event);
  }
});

/* ---------- sentuhan dinamis ---------- */
function initMotion() {
  const win = typeof window !== 'undefined' ? window : null;
  if (!win) return;

  const header = document.querySelector('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-stuck', win.scrollY > 8);
    win.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  if (win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof win.IntersectionObserver !== 'function') return;

  const targets = document.querySelectorAll('.hero-copy, .hero-art, .section-heading, .filter-row, .story-photo, .story-copy, .review-heading, .review-panel, .review-form, .cta-band');
  if (!targets.length) return;
  const io = new win.IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  targets.forEach((el, index) => {
    el.classList.add('reveal');
    el.style.transitionDelay = `${Math.min(index % 3, 2) * 60}ms`;
    io.observe(el);
  });
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('popstate', () => {
    const id = productIdFromHash();
    if (id && PRODUCTS.some(p => p.id === id)) openProduct(id, true);
    else closeProduct(false);
  });
}

initMotion();
renderReviews();
syncReviews();
startCatalog();
