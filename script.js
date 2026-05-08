const STORE_DOMAIN = 'mothers-day-store-yashi.myshopify.com'
const STOREFRONT_TOKEN = '470d8a153a8491e781663d496190f1d6'

async function fetchProducts() {
    const query = `{
        products(first: 10) {
            edges {
                node {
                    id
                    title
                    description
                    variants(first: 10) {
                        edges {
                            node {
                                id
                                title
                                availableForSale
                                price {
                                    amount
                                    currencyCode
                                }
                                compareAtPrice {
                                    amount
                                    currencyCode
                                }
                            }
                        }
                    }
                    images(first: 1) {
                        edges {
                            node {
                                url
                                altText
                            }
                        }
                    }
                }
            }
        }
    }`

    const response = await fetch(`https://${STORE_DOMAIN}/api/2024-01/graphql.json`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Storefront-Access-Token': STOREFRONT_TOKEN
        },
        body: JSON.stringify({ query })
    })

    const data = await response.json()
    return data.data.products.edges
}

function getDiscount(compareAt, price) {
    if (!compareAt) return null
    const original = parseFloat(compareAt)
    const sale = parseFloat(price)
    return Math.round(((original - sale) / original) * 100)
}

function formatPrice(amount) {
    return '₹ ' + parseFloat(amount).toLocaleString('en-IN')
}

let allProducts = []

function renderCards(products) {
    allProducts = products
    const container = document.getElementById('productsContainer')

    products.forEach(({ node }, index) => {
        const image = node.images.edges[0]?.node.url || ''
        const altText = node.images.edges[0]?.node.altText || node.title
        const firstVariant = node.variants.edges[0]?.node
        const price = firstVariant?.price?.amount
        const compareAt = firstVariant?.compareAtPrice?.amount
        const discount = getDiscount(compareAt, price)

        const card = document.createElement('div')
        card.className = 'card'
        card.dataset.productIndex = index

        card.innerHTML = `
            <div class="product-image">
                <img src="${image}" alt="${altText}" width="180px" />
            </div>
            <div class="product-info">
                <div class="product-title">
                    <h2>${node.title}</h2>
                    <p>${node.description}</p>
                </div>
                <div class="product-pricing">
                    ${discount ? `
                    <div class="product-discount">
                        <h4>Price Drop</h4>
                        <p class="discount-percent">${discount}% OFF</p>
                    </div>` : ''}
                    <div class="pricing">
                        <div class="pricing-div">
                            ${compareAt ? `
                            <div class="mrp">
                                <div class="mrp-label">MRP</div>
                                <div class="mrp-val">${formatPrice(compareAt)}</div>
                            </div>` : ''}
                            <div class="sale">
                                <div class="sale-label">Sale Price</div>
                                <div class="sale-val">${formatPrice(price)}</div>
                            </div>
                        </div>
                        <button class="select-size" data-product-index="${index}">
                            SELECT SIZE
                        </button>
                        <button class="add-cart" data-product-index="${index}" style="display:none">
                            ADD TO CART
                        </button>
                    </div>
                </div>
            </div>
        `

        container.appendChild(card)
    })

    document.querySelectorAll('.select-size').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = e.currentTarget.dataset.productIndex
            openModal(allProducts[index].node, index)
        })
    })
}

let currentProduct = null
let currentCardIndex = null

function buildModal() {
    const overlay = document.createElement('div')
    overlay.className = 'modal-overlay'
    overlay.id = 'productModal'

    overlay.innerHTML = `
        <div class="modal">
            <button class="modal-close" id="modalClose">✕</button>
            <div class="modal-top">
                <div class="modal-product-image">
                    <img id="modalImage" src="" />
                </div>
                <div class="modal-product-details">
                    <h2 id="modalTitle"></h2>
                    <div class="modal-price">
                        <span class="modal-sale-price" id="modalSalePrice"></span>
                        <span class="modal-mrp-price" id="modalMrpPrice"></span>
                    </div>
                </div>
            </div>
            <div class="modal-section-label">Choose Size: <span id="sizeLabel"></span></div>
            <div class="size-pills" id="sizePills"></div>
        </div>
    `

    document.body.appendChild(overlay)

    document.getElementById('modalClose').addEventListener('click', closeModal)
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal() })

    document.getElementById('sizePills').addEventListener('click', (e) => {
        const pill = e.target.closest('.size-pill')
        if (!pill || pill.disabled) return

        const selectedIndex = parseInt(pill.dataset.index)
        const variant = currentProduct.variants.edges[selectedIndex].node

        console.log(`Variant ID: ${variant.id}, Price: ${variant.price.amount}, Size: ${variant.title}`)

        closeModal()

        const card = document.querySelector(`.card[data-product-index="${currentCardIndex}"]`)
        const selectBtn = card.querySelector('.select-size')
        const addBtn = card.querySelector('.add-cart')

        selectBtn.style.display = 'none'
        addBtn.style.display = 'block'
        addBtn.textContent = 'Added ✓'
        addBtn.disabled = true

        setTimeout(() => {
            addBtn.textContent = 'ADD TO CART'
            addBtn.disabled = false
        }, 2000)
    })
}

function populateModal(product) {
    currentProduct = product

    const image = product.images.edges[0]?.node.url || ''
    const firstVariant = product.variants.edges[0]?.node

    document.getElementById('modalImage').src = image
    document.getElementById('modalTitle').textContent = product.title
    document.getElementById('modalSalePrice').textContent = formatPrice(firstVariant.price.amount)
    document.getElementById('modalMrpPrice').textContent = firstVariant.compareAtPrice ? formatPrice(firstVariant.compareAtPrice.amount) : ''
    document.getElementById('sizeLabel').textContent = firstVariant.title

    const sizePills = document.getElementById('sizePills')
    sizePills.innerHTML = product.variants.edges.map((v, i) => {
        const variant = v.node
        return `<button class="size-pill ${!variant.availableForSale ? 'unavailable' : ''}" data-index="${i}" ${!variant.availableForSale ? 'disabled' : ''}>${variant.title}</button>`
    }).join('')
}

function openModal(product, cardIndex) {
    currentCardIndex = cardIndex
    populateModal(product)
    document.getElementById('productModal').classList.add('active')
    document.body.style.overflow = 'hidden'
}

function closeModal() {
    document.getElementById('productModal').classList.remove('active')
    document.body.style.overflow = ''
}

buildModal()

fetchProducts().then(products => {
    renderCards(products)
})