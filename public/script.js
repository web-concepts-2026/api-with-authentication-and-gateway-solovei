const API_PRODUCTS = '/api/products';
const TOKEN_KEY = 'token';

const total_pages = 7;
let current_page = 1;

const login_section = document.getElementById('login-section');
const login_form = document.getElementById('login-form');
const login_input = document.getElementById('login-input');
const password_input = document.getElementById('password-input');
const login_error = document.getElementById('login-error');

const shop_section = document.getElementById('shop-section');
const user_controls = document.getElementById('user-controls');
const user_display = document.getElementById('user-display');
const logout_btn = document.getElementById('logout-btn');

const btn_prev = document.getElementById('btn_prev');
const btn_next = document.getElementById('btn_next');
const page_info = document.getElementById('page-info');
const products_place = document.getElementById('products');


function decodeJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded));
  }
  catch {
    return null;
  }
}

function showLogin(message='') {
  localStorage.removeItem(TOKEN_KEY);
  shop_section.hidden = true;
  user_controls.hidden = true;
  login_section.hidden = false;

  login_error.textContent = message;
  products_place.replaceChildren();
}

function showShop(token) {
  const payload = decodeJwtPayload(token);
  if (!payload || !payload.login) {
    showLogin();
    return;
  }

  shop_section.hidden = false;
  user_controls.hidden = false;
  login_section.hidden = true;
  login_error.textContent = '';
  user_display.textContent = payload.login;
  
  current_page = 1;
  loadProducts();
}

function createProduct(product) {
  const add_article = document.createElement('article');
  add_article.classList.add('product');
  if (product.stock_quantity == 0) {
    add_article.classList.add('out-of-stock');
  }
  if (product.is_featured) {
    add_article.classList.add('featured');
  }

  // img
  const img_div = document.createElement('div');
  img_div.classList.add('product-image');

  if (product.is_featured) {
    const feat_span = document.createElement('span');
    feat_span.classList.add('tag');
    feat_span.textContent = 'Featured';
    img_div.appendChild(feat_span);
  }

  if (product.sale_price) {
    const discount_perc = Math.round(((product.price - product.sale_price) / product.price) * 100);
    const sale_span = document.createElement('span');
    sale_span.classList.add('tag');
    sale_span.classList.add('tag-sale');
    sale_span.textContent = `-${discount_perc}%`;
    img_div.appendChild(sale_span);
  }

  if (product.stock_quantity == 0) {
    const sold_out_span = document.createElement('span');
    sold_out_span.classList.add('tag');
    sold_out_span.classList.add('tag-muted');
    sold_out_span.textContent = 'Sold out';
    img_div.appendChild(sold_out_span);
  }

  add_article.appendChild(img_div);

  // body
  const prod_body = document.createElement('div');
  prod_body.classList.add('product-body');

  const prod_title = document.createElement('h2');
  prod_title.classList.add('product-title');
  prod_title.textContent = product.name;
  prod_body.appendChild(prod_title);

  const prod_desc = document.createElement('p');
  prod_desc.classList.add('product-desc');
  prod_desc.textContent = product.description;
  prod_body.appendChild(prod_desc);

  const prod_meta = document.createElement('p');
  prod_meta.classList.add('product-meta');
  if (product.stock_quantity > 0) {
    prod_meta.textContent = `★ ${product.rating_average} ${product.rating_count} · In stock: ${product.stock_quantity}`;
  }
  else {
    prod_meta.textContent = `★ ${product.rating_average} ${product.rating_count} · Out of stock`;
  }
  prod_body.appendChild(prod_meta);

  // footer
  const foot = document.createElement('div');
  foot.classList.add('product-footer');

  const price = document.createElement('p');
  price.classList.add('price');
  if (product.sale_price) {
    const old_price = document.createElement('span');
    const new_price = document.createElement('span');

    old_price.classList.add('old-price');
    new_price.classList.add('sale');

    old_price.textContent = product.price;
    new_price.textContent = product.sale_price;

    price.appendChild(old_price);
    price.appendChild(new_price);
  }
  else {
    price.textContent = product.price;
  }
  foot.appendChild(price);

  const add_to_cart = document.createElement('button');
  add_to_cart.type = 'button';
  add_to_cart.classList.add('btn');
  add_to_cart.classList.add('btn-primary');
  add_to_cart.classList.add('btn-sm');
  add_to_cart.textContent = 'Add to Cart';
  if (product.stock_quantity == 0 ) {
    add_to_cart.disabled = true;
  }
  foot.appendChild(add_to_cart);

  prod_body.appendChild(foot);

  add_article.appendChild(prod_body);

  return add_article;
}

async function loadProducts() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    showLogin();
    return;
  }

  try {
    const response = await fetch(`${API_PRODUCTS}?page=${current_page}&limit=10`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.status === 401) {
      showLogin('Please log in again');
      return;
    }

    if (!response.ok) {
      throw new Error(`Error with fetching: ${response.status}`);
    }

    const data = await response.json();
    const products = data.data;

    // clear and add new
    products_place.replaceChildren();
    products.forEach(product => {
      const product_section = createProduct(product);
      products_place.appendChild(product_section);
    });

    // update pagination
    page_info.textContent = `Page ${current_page} of ${total_pages}`;
    btn_prev.disabled = current_page <= 1;
    btn_next.disabled = current_page >= total_pages;
  }
  catch (e) {
    products_place.replaceChildren();

    const error_p = document.createElement('p');
    error_p.textContent = e.message || 'error';
    products_place.appendChild(error_p);

    btn_prev.disabled = true;
    btn_next.disabled = true;
  }
}

login_form.addEventListener('submit', async (event) => {
  event.preventDefault();
  login_error.textContent = '';

  try {
    const response = await fetch('/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        login: login_input.value,
        password: password_input.value
      })
    });

    if (!response.ok) {
      login_error.textContent = 'Invalid login or password';
      return;
    }

    const data = await response.json();
    localStorage.setItem(TOKEN_KEY, data.token);
    password_input.value = '';
    showShop(data.token);
  }
  catch {
    login_error.textContent = 'Unable to connect to the server';
  }
});

logout_btn.addEventListener('click', () => {
  showLogin();
});

btn_prev.addEventListener('click', () => {
  if (current_page > 1) {
    current_page--;
    loadProducts();
  }
});

btn_next.addEventListener('click', () => {
  if (current_page < total_pages) {
    current_page++;
    loadProducts();
  }
});


const saved_token = localStorage.getItem(TOKEN_KEY);
if (saved_token) showShop(saved_token);
else showLogin();