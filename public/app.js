const API_URL = '/api';

let products = [];
let cart = [];
let activeCategory = 'All';

const categoryIcons = {
    'Cat Food': '🍖',
    'Cat Treats': '🐟',
    'Cat Toys': '🧶',
    'Cat Care': '🧴',
    'Cat Accessories': '🎀',
    'Cat Litter': '🧺'
};

const productIcons = {
    'Cat Food': '🥣',
    'Cat Treats': '🐟',
    'Cat Toys': '🧶',
    'Cat Care': '🧴',
    'Cat Accessories': '🐱',
    'Cat Litter': '🧺'
};

function formatPrice(price) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    }).format(price);
}

async function loadProducts() {
    const productList = document.getElementById('product-list');

    try {
        const response = await fetch(`${API_URL}/products`);

        if (!response.ok) {
            throw new Error('Gagal mengambil data produk.');
        }

        const result = await response.json();
        products = result.data || [];

        if (products.length === 0) {
            productList.innerHTML = '<p class="loading">Belum ada produk tersedia.</p>';
            return;
        }

        renderCategories();
        renderFilters();
        renderProducts();
    } catch (error) {
        console.error(error);
        productList.innerHTML = `
            <p class="loading">
                Produk belum dapat dimuat. Pastikan backend Cattitude berjalan.
            </p>
        `;
    }
}

function renderCategories() {
    const container = document.getElementById('category-list');

    if (!container) return;

    const categories = [...new Set(
        products.map(product => product.category_name)
    )];

    container.innerHTML = categories.map(category => `
        <div class="category-card ${activeCategory === category ? 'active' : ''}"
             onclick="filterCategory('${category}')">
            <div class="category-icon">${categoryIcons[category] || '🐾'}</div>
            <h3>${category}</h3>
        </div>
    `).join('');
}

function renderFilters() {
    const container = document.getElementById('product-filters');

    const categories = [...new Set(
        products.map(product => product.category_name)
    )];

    const filters = ['All', ...categories];

    container.innerHTML = filters.map(category => `
        <button
            class="filter-button ${activeCategory === category ? 'active' : ''}"
            onclick="filterCategory('${category}')">
            ${category === 'All' ? 'All Products' : category}
        </button>
    `).join('');
}

const productImageMap = {
    'prd-0001-0000-0000-000000000001': 'prd-0001.jpg',
    'prd-0002-0000-0000-000000000002': 'prd-0002.jpg',
    'prd-0003-0000-0000-000000000003': 'prd-0003.jpg',
    'prd-0004-0000-0000-000000000004': 'wet-food.jpg',
    'prd-0005-0000-0000-000000000005': 'prd-0005.jpg',
    'prd-0006-0000-0000-000000000006': 'prd-0006.jpg',
    'prd-0007-0000-0000-000000000007': 'prd-0007.jpg',
    'prd-0008-0000-0000-000000000008': 'cat-tree.jpg',
    'prd-0009-0000-0000-000000000009': 'prd-0009.jpg',
    'prd-0010-0000-0000-000000000010': 'water-fountain.jpg',
    'prd-0011-0000-0000-000000000011': 'prd-0011.jpg',
    'prd-0012-0000-0000-000000000012': 'cat-bed.jpg'
};

function renderProducts() {
    const container = document.getElementById('product-list');

    const filteredProducts = activeCategory === 'All'
        ? products
        : products.filter(product => product.category_name === activeCategory);

    if (filteredProducts.length === 0) {
        container.innerHTML = '<p class="loading">Produk tidak ditemukan.</p>';
        return;
    }

    container.innerHTML = filteredProducts.map(product => `
        <article class="product-card">
            <div class="product-image">
                <img
                    src="/images/${productImageMap[product.product_id] || 'cat-bed.jpg'}"
                    alt="${product.product_name}"
                    loading="lazy"
                >
            </div>

            <div class="product-info">
                <span class="product-category">
                    ${product.category_name}
                </span>

                <h3>${product.product_name}</h3>

                <p class="product-description">
                    ${product.description || 'Produk pilihan untuk kucing kesayangan.'}
                </p>

                <div class="product-bottom">
                    <span class="product-price">
                        ${formatPrice(product.price)}
                    </span>

                    <button class="add-button"
                        onclick="addToCart('${product.product_id}')"
                        aria-label="Tambah ke keranjang">
                        +
                    </button>
                </div>
            </div>
        </article>
    `).join('');
}

function filterCategory(category) {
    activeCategory = category;
    renderCategories();
    renderFilters();
    renderProducts();

    if (category !== 'All') {
        document.getElementById('products').scrollIntoView({
            behavior: 'smooth'
        });
    }
}

function addToCart(productId) {
    const product = products.find(item => item.product_id === productId);

    if (!product) return;

    const existingItem = cart.find(item => item.product_id === productId);

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({
            product_id: product.product_id,
            product_name: product.product_name,
            price: Number(product.price),
            quantity: 1
        });
    }

    renderCart();
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.product_id !== productId);
    renderCart();
}

function renderCart() {
    const container = document.getElementById('cart-items');
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    document.getElementById('cart-count').textContent = count;
    document.getElementById('cart-total').textContent = formatPrice(total);

    if (cart.length === 0) {
        container.innerHTML = `
            <p class="empty-cart">
                Your cart is waiting for some love 💕
            </p>
        `;
        return;
    }

    container.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div>
                <h4>${item.product_name}</h4>
                <p>${item.quantity} × ${formatPrice(item.price)}</p>
            </div>

            <button class="remove-button"
                onclick="removeFromCart('${item.product_id}')">
                Remove
            </button>
        </div>
    `).join('');
}

function toggleCart() {
    document.getElementById('cart-panel').classList.toggle('show');
    document.getElementById('cart-overlay').classList.toggle('show');
}

async function checkout() {
    if (cart.length === 0) {
        alert('Keranjang belanja masih kosong!');
        return;
    }

    const checkoutButton = document.querySelector('.checkout-button');
    checkoutButton.disabled = true;
    checkoutButton.textContent = 'Processing...';

    try {
        const response = await fetch(`${API_URL}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                customer_id: '7',
                items: cart.map(item => ({
                    product_id: item.product_id,
                    quantity: item.quantity
                }))
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || result.message || 'Checkout gagal.');
        }

        alert(
            'Pesanan berhasil dibuat! 🐱\n' +
            'Order ID: ' + result.order_id
        );

        cart = [];
        renderCart();
        toggleCart();
    } catch (error) {
        alert('Checkout gagal: ' + error.message);
    } finally {
        checkoutButton.disabled = false;
        checkoutButton.textContent = 'Checkout →';
    }
}

loadProducts();
