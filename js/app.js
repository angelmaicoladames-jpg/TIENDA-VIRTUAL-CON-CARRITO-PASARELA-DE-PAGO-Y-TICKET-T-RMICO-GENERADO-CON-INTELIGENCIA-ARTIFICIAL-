// ShopMaster - app.js
// Dependencias: fetch (browser), Bootstrap 5, jsPDF (global)

const API = 'https://fakestoreapi.com/products';
let products = [];
let cart = JSON.parse(localStorage.getItem('shopmaster_cart')||'[]');

// Utils
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function saveCart(){
  localStorage.setItem('shopmaster_cart', JSON.stringify(cart));
  updateCartUI();
}

function formatCurrency(v){
  return v.toFixed(2);
}

// Cargar productos
async function loadProducts(){
  try{
    const res = await fetch(API);
    products = await res.json();
    renderProducts();
  }catch(e){
    console.error('Error fetching products', e);
    document.getElementById('products-row').innerHTML = '<p class="text-danger">No se pudieron cargar productos.</p>';
  }
}

function renderProducts(){
  const row = document.getElementById('products-row');
  row.innerHTML = '';
  products.forEach(p => {
    const col = document.createElement('div');
    col.className = 'col-sm-6 col-md-4 col-lg-3 mb-4';
    col.innerHTML = `
      <div class="card h-100 shadow-sm">
        <img src="${p.image}" class="card-img-top p-3" style="height:180px;object-fit:contain;">
        <div class="card-body d-flex flex-column">
          <h6 class="card-title">${p.title}</h6>
          <p class="card-text text-muted small">${p.category}</p>
          <div class="mt-auto d-flex justify-content-between align-items-center">
            <strong>$${formatCurrency(p.price)}</strong>
            <div>
              <button class="btn btn-sm btn-primary btn-view" data-id="${p.id}"><i class="fa-solid fa-eye"></i> Ver más</button>
            </div>
          </div>
        </div>
      </div>
    `;
    row.appendChild(col);
  });
  attachViewButtons();
}

// Modal actions
let currentProduct = null;
function attachViewButtons(){
  document.querySelectorAll('.btn-view').forEach(btn=>{
    btn.addEventListener('click', (e)=>{
      const id = Number(btn.dataset.id);
      openProductModal(id);
    });
  });
}

function openProductModal(id){
  currentProduct = products.find(x=>x.id===id);
  if(!currentProduct) return;
  $('#modal-title').textContent = currentProduct.title;
  $('#modal-image').src = currentProduct.image;
  $('#modal-category').textContent = currentProduct.category;
  $('#modal-price').textContent = formatCurrency(currentProduct.price);
  $('#modal-description').textContent = currentProduct.description;
  $('#modal-qty').value = 1;
  const modal = new bootstrap.Modal(document.getElementById('productModal'));
  modal.show();
}

// Agregar al carrito
$('#add-to-cart-btn').addEventListener('click', ()=>{
  const qty = Math.max(1, Number($('#modal-qty').value)||1);
  addToCart(currentProduct, qty);
  bootstrap.Modal.getInstance(document.getElementById('productModal')).hide();
});

function addToCart(product, qty=1){
  const existing = cart.find(i=>i.id===product.id);
  if(existing) existing.qty += qty;
  else cart.push({id: product.id, title: product.title, price: product.price, qty, image: product.image});
  saveCart();
  showToast('Producto agregado al carrito 🛒');
}

// UI: carrito
function updateCartUI(){
  const count = cart.reduce((s,i)=>s+i.qty,0);
  $('#cart-count').textContent = count;
  const itemsContainer = $('#cart-items');
  itemsContainer.innerHTML = '';
  cart.forEach(item => {
    const div = document.createElement('div');
    div.className = 'd-flex align-items-center mb-3 border-bottom pb-2';
    div.innerHTML = `
      <img src="${item.image}" style="width:64px;height:64px;object-fit:contain" class="me-2">
      <div class="flex-grow-1">
        <div class="d-flex justify-content-between">
          <strong style="font-size:0.95rem">${item.title}</strong>
          <button class="btn btn-sm btn-link text-danger btn-remove" data-id="${item.id}"><i class="fa-solid fa-trash"></i></button>
        </div>
        <div class="d-flex justify-content-between align-items-center">
          <small>$${formatCurrency(item.price)}</small>
          <div>
            <button class="btn btn-sm btn-outline-secondary btn-dec" data-id="${item.id}">-</button>
            <span class="mx-2">${item.qty}</span>
            <button class="btn btn-sm btn-outline-secondary btn-inc" data-id="${item.id}">+</button>
          </div>
        </div>
      </div>
    `;
    itemsContainer.appendChild(div);
  });
  // total
  const total = cart.reduce((s,i)=>s + i.price * i.qty, 0);
  $('#cart-total').textContent = `$${formatCurrency(total)}`;
  // attach buttons
  document.querySelectorAll('.btn-remove').forEach(b=>b.addEventListener('click', ()=>{ removeFromCart(Number(b.dataset.id)); }));
  document.querySelectorAll('.btn-inc').forEach(b=>{ b.addEventListener('click', ()=>{ changeQty(Number(b.dataset.id), 1); }); });
  document.querySelectorAll('.btn-dec').forEach(b=>{ b.addEventListener('click', ()=>{ changeQty(Number(b.dataset.id), -1); }); });
}

function removeFromCart(id){
  cart = cart.filter(i=>i.id!==id);
  saveCart();
}

function changeQty(id, delta){
  const it = cart.find(i=>i.id===id);
  if(!it) return;
  it.qty += delta;
  if(it.qty <= 0) removeFromCart(id);
  saveCart();
}

// Evento abrir carrito
$('#btn-open-cart').addEventListener('click', ()=>{
  const off = new bootstrap.Offcanvas(document.getElementById('cartOffcanvas'));
  off.show();
  updateCartUI();
});

// Vaciar carrito
$('#btn-clear-cart').addEventListener('click', ()=>{
  if(confirm('¿Vaciar el carrito?')){
    cart = []; saveCart();
    showToast('Carrito vaciado');
  }
});

// Checkout
$('#btn-checkout').addEventListener('click', ()=>{
  if(cart.length===0){ alert('El carrito está vacío'); return; }
  const off = bootstrap.Offcanvas.getInstance(document.getElementById('cartOffcanvas'));
  off.hide();
  const modal = new bootstrap.Modal(document.getElementById('checkoutModal'));
  modal.show();
});

// Validaciones básicas de tarjeta
function simpleCardValidate(){
  const name = $('#customer-name').value.trim();
  const card = $('#card-number').value.replace(/\s/g,'');
  const exp = $('#card-exp').value.trim();
  const cvv = $('#card-cvv').value.trim();
  if(!name || card.length<12 || exp.length<4 || cvv.length<3) return false;
  return true;
}

// Formato automático tarjeta (espacios)
$('#card-number').addEventListener('input', (e)=>{
  let v = e.target.value.replace(/\D/g,'').substring(0,16);
  v = v.match(/.{1,4}/g)?.join(' ') || v;
  e.target.value = v;
});
$('#card-exp').addEventListener('input', (e)=>{
  let v = e.target.value.replace(/\D/g,'').substring(0,4);
  if(v.length>=3) v = v.substring(0,2)+'/'+v.substring(2);
  e.target.value = v;
});

// Envío del formulario de pago
$('#checkout-form').addEventListener('submit', (e)=>{
  e.preventDefault();
  if(!simpleCardValidate()){ alert('Por favor complete correctamente los datos de pago'); return; }
  // Simulación de pago exitoso
  const modal = bootstrap.Modal.getInstance(document.getElementById('checkoutModal'));
  modal.hide();
  // Generar ticket
  const customer = $('#customer-name').value.trim();
  generateReceiptPDF(customer, cart);
  cart = [];
  saveCart();
  showToast('Pago simulado con éxito ✅');
});

// jsPDF - recibo térmico
function generateReceiptPDF(customer, items){
  const { jsPDF } = window.jspdf;
  // Tamaño aproximado: ancho 58mm => en pts (1pt = 1/72in). 58mm = 2.283in => ~164pt. jsPDF uses mm unit is easier.
  const doc = new jsPDF({unit:'mm',format:[80,200]}); // ancho 80mm x alto variable
  doc.setFont('Courier','normal');
  doc.setFontSize(10);
  let y = 6;
  doc.text('ShopMaster', 10, y);
  y += 5;
  doc.setFontSize(8);
  doc.text(`Cliente: ${customer}`, 10, y); y+=4;
  const now = new Date();
  doc.text(`Fecha: ${now.toLocaleString()}`,10,y); y+=6;
  doc.text('------------------------------',10,y); y+=4;
  // Items
  let total = 0;
  items.forEach(it=>{
    const line = `${it.qty}x ${truncate(it.title,20)}`;
    doc.text(line,10,y); y+=4;
    const priceLine = `$${(it.price*it.qty).toFixed(2)}`;
    doc.text(priceLine, 60, y-4, {align:'right'});
    total += it.price*it.qty;
  });
  y+=2;
  doc.text('------------------------------',10,y); y+=4;
  doc.setFontSize(10);
  doc.text(`TOTAL: $${total.toFixed(2)}`,10,y); y+=6;
  doc.setFontSize(8);
  doc.text('Gracias por su compra ✅',10,y);
  // Descargar
  doc.save(`ticket-${Date.now()}.pdf`);
}

function truncate(str,n){ return str.length>n?str.slice(0,n-1)+'…':str; }

// Toast simple
function showToast(msg){
  // Usar alert simple por compatibilidad educativa
  // Para mejor UX, reemplace con Toast de Bootstrap
  console.log(msg);
}

// Inicialización
loadProducts();
updateCartUI();
