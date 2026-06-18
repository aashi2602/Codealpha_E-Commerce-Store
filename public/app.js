const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem("cart") || "[]"),
  user: JSON.parse(localStorage.getItem("user") || "null"),
  selectedProduct: null
};

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

const productGrid = document.querySelector("#productGrid");
const searchInput = document.querySelector("#searchInput");
const cartCount = document.querySelector("#cartCount");
const cartItems = document.querySelector("#cartItems");
const cartTotal = document.querySelector("#cartTotal");
const cartDrawer = document.querySelector("#cartDrawer");
const productModal = document.querySelector("#productModal");
const authModal = document.querySelector("#authModal");
const checkoutModal = document.querySelector("#checkoutModal");
const toast = document.querySelector("#toast");

function saveCart() {
  localStorage.setItem("cart", JSON.stringify(state.cart));
  renderCart();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2200);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Something went wrong");
  return data;
}

function renderProducts(products = state.products) {
  productGrid.innerHTML = products
    .map(
      (product) => `
        <article class="product-card">
          <img src="${product.image}" alt="${product.name}">
          <div class="product-card-body">
            <div>
              <p class="eyebrow">${product.category}</p>
              <div class="product-meta">
                <h2>${product.name}</h2>
                <span class="price">${rupees.format(product.price)}</span>
              </div>
              <p class="muted">${product.description}</p>
            </div>
            <div class="product-actions">
              <button class="secondary-button" data-view="${product.id}">Details</button>
              <button class="primary-button" data-add="${product.id}">Add to cart</button>
            </div>
          </div>
        </article>
      `
    )
    .join("");
}

function cartLine(productId) {
  const item = state.cart.find((entry) => entry.productId === productId);
  const product = state.products.find((entry) => entry.id === productId);
  return { item, product };
}

function addToCart(productId) {
  const product = state.products.find((entry) => entry.id === productId);
  if (!product) return;
  const existing = state.cart.find((entry) => entry.productId === productId);
  if (existing) {
    if (existing.quantity >= product.stock) return showToast("Stock limit reached");
    existing.quantity += 1;
  } else {
    state.cart.push({ productId, quantity: 1 });
  }
  saveCart();
  showToast(`${product.name} added to cart`);
}

function changeQty(productId, delta) {
  const { item, product } = cartLine(productId);
  if (!item || !product) return;
  item.quantity += delta;
  if (item.quantity < 1) {
    state.cart = state.cart.filter((entry) => entry.productId !== productId);
  }
  if (item.quantity > product.stock) item.quantity = product.stock;
  saveCart();
}

function removeFromCart(productId) {
  state.cart = state.cart.filter((entry) => entry.productId !== productId);
  saveCart();
}

function renderCart() {
  const totalQuantity = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  cartCount.textContent = totalQuantity;

  const lines = state.cart
    .map((item) => {
      const product = state.products.find((entry) => entry.id === item.productId);
      if (!product) return "";
      return `
        <div class="cart-item">
          <img src="${product.image}" alt="${product.name}">
          <div>
            <strong>${product.name}</strong>
            <p class="muted">${rupees.format(product.price)} x ${item.quantity}</p>
            <div class="cart-row-actions">
              <button class="qty-button" data-dec="${product.id}">-</button>
              <button class="qty-button" data-inc="${product.id}">+</button>
              <button class="remove-button" data-remove="${product.id}">Remove</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  cartItems.innerHTML = lines || `<p class="muted">Your cart is empty.</p>`;

  const total = state.cart.reduce((sum, item) => {
    const product = state.products.find((entry) => entry.id === item.productId);
    return product ? sum + product.price * item.quantity : sum;
  }, 0);
  cartTotal.textContent = rupees.format(total);
}

function openProduct(productId) {
  const product = state.products.find((entry) => entry.id === productId);
  if (!product) return;
  state.selectedProduct = product;
  document.querySelector("#detailImage").src = product.image;
  document.querySelector("#detailImage").alt = product.name;
  document.querySelector("#detailCategory").textContent = product.category;
  document.querySelector("#detailName").textContent = product.name;
  document.querySelector("#detailDescription").textContent = product.description;
  document.querySelector("#detailStock").textContent = `${product.stock} items in stock`;
  document.querySelector("#detailPrice").textContent = rupees.format(product.price);
  productModal.classList.add("open");
  productModal.setAttribute("aria-hidden", "false");
}

function closeModal(modal) {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function updateAuthButton() {
  const authButton = document.querySelector("[data-open-auth]");
  authButton.textContent = state.user ? state.user.name.split(" ")[0] : "Login";
}

function switchAuthTab(tabName) {
  document.querySelectorAll("[data-auth-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.authTab === tabName);
  });
  document.querySelector("#loginForm").classList.toggle("hidden", tabName !== "login");
  document.querySelector("#registerForm").classList.toggle("hidden", tabName !== "register");
  document.querySelector("#authMessage").textContent = "";
}

function openCheckout() {
  if (state.cart.length === 0) return showToast("Cart is empty");
  if (!state.user) {
    authModal.classList.add("open");
    authModal.setAttribute("aria-hidden", "false");
    return showToast("Please login before checkout");
  }
  document.querySelector("#checkoutUser").textContent = `Ordering as ${state.user.name} (${state.user.email})`;
  checkoutModal.classList.add("open");
  checkoutModal.setAttribute("aria-hidden", "false");
}

async function loadProducts() {
  state.products = await api("/api/products");
  renderProducts();
  renderCart();
}

document.addEventListener("click", (event) => {
  const target = event.target;
  const scrollTarget = target.closest("[data-scroll]");
  if (scrollTarget) document.querySelector(`#${scrollTarget.dataset.scroll}`).scrollIntoView({ behavior: "smooth" });

  const addButton = target.closest("[data-add]");
  if (addButton) addToCart(addButton.dataset.add);

  const viewButton = target.closest("[data-view]");
  if (viewButton) openProduct(viewButton.dataset.view);

  const incButton = target.closest("[data-inc]");
  if (incButton) changeQty(incButton.dataset.inc, 1);

  const decButton = target.closest("[data-dec]");
  if (decButton) changeQty(decButton.dataset.dec, -1);

  const removeButton = target.closest("[data-remove]");
  if (removeButton) removeFromCart(removeButton.dataset.remove);

  if (target.closest("[data-open-cart]")) {
    cartDrawer.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
  }
  if (target.closest("[data-close-cart]")) closeModal(cartDrawer);
  if (target.closest("[data-close-product]")) closeModal(productModal);
  if (target.closest("[data-close-auth]")) closeModal(authModal);
  if (target.closest("[data-close-checkout]")) closeModal(checkoutModal);
  if (target.closest("[data-open-auth]")) {
    authModal.classList.add("open");
    authModal.setAttribute("aria-hidden", "false");
  }

  const authTab = target.closest("[data-auth-tab]");
  if (authTab) switchAuthTab(authTab.dataset.authTab);
});

searchInput.addEventListener("input", () => {
  const term = searchInput.value.toLowerCase().trim();
  const filtered = state.products.filter((product) =>
    `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(term)
  );
  renderProducts(filtered);
});

document.querySelector("#detailAddButton").addEventListener("click", () => {
  if (state.selectedProduct) addToCart(state.selectedProduct.id);
});

document.querySelector("#checkoutButton").addEventListener("click", openCheckout);

document.querySelector("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const message = document.querySelector("#authMessage");
  try {
    const data = await api("/api/login", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(form))
    });
    state.user = data.user;
    localStorage.setItem("user", JSON.stringify(state.user));
    updateAuthButton();
    message.textContent = "Login successful.";
    showToast("Welcome back");
    window.setTimeout(() => closeModal(authModal), 700);
  } catch (error) {
    message.textContent = error.message;
  }
});

document.querySelector("#registerForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const message = document.querySelector("#authMessage");
  try {
    const data = await api("/api/register", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(form))
    });
    state.user = data.user;
    localStorage.setItem("user", JSON.stringify(state.user));
    updateAuthButton();
    message.textContent = "Account created.";
    showToast("Registration successful");
    window.setTimeout(() => closeModal(authModal), 700);
  } catch (error) {
    message.textContent = error.message;
  }
});

document.querySelector("#checkoutForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const orderResult = document.querySelector("#orderResult");
  try {
    const order = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        user: state.user,
        items: state.cart,
        address: form.get("address"),
        paymentMethod: form.get("paymentMethod")
      })
    });
    state.cart = [];
    saveCart();
    await loadProducts();
    orderResult.textContent = `Order ${order.id} placed successfully. Total: ${rupees.format(order.total)}. Status: ${order.status}.`;
    event.target.reset();
  } catch (error) {
    orderResult.textContent = error.message;
  }
});

updateAuthButton();
loadProducts().catch((error) => showToast(error.message));
