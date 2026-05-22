'use strict';

if (!localStorage.getItem('embryos')) {
  const defaults = [
    { id: 1, breed: "Nelore", name: "Embrião Nelore PO", genetics: "Touro: Garouro | Doadora: JADE FIV", price: 3800, installment: "12x R$ 350", image: "imagens-boivinos/EmbriaoNelorePOTouro%20Garouro.png", sex: "Fêmea", stock: 8 },
    { id: 2, breed: "Angus", name: "Angus Certificado", genetics: "Touro: Black Thunder", price: 4500, installment: "12x R$ 415", image: "imagens-boivinos/AngusCertificadoTouroBlackThunder.png", sex: "Macho", stock: 5 },
    { id: 3, breed: "Brahman", name: "Brahman Branco", genetics: "Touro: Indian Gold", price: 4200, installment: "12x R$ 387", image: "imagens-boivinos/BrahmanBrancoTouroIndianGold.png", sex: "Fêmea", stock: 12 },
    { id: 4, breed: "Senepol", name: "Senepol Elite", genetics: "Touro: Dakar", price: 5100, installment: "12x R$ 470", image: "imagens-boivinos/SenepolEliteTouroDakar.png", sex: "Macho", stock: 3 },
    { id: 5, breed: "Nelore", name: "Nelore Super", genetics: "Touro: Cabaré", price: 3900, installment: "12x R$ 360", image: "imagens-boivinos/NeloreSuperTouroCabare.png", sex: "Fêmea", stock: 6 },
    { id: 6, breed: "Angus", name: "Angus DNA", genetics: "Touro: Red Angus", price: 4900, installment: "12x R$ 452", image: "imagens-boivinos/AngusDNATouroRedAngus.png", sex: "Macho", stock: 4 },
    { id: 7, breed: "Girolando", name: "Girolando Leiteiro", genetics: "Touro: Sol Nascente | Doadora: Vitória", price: 5200, installment: "12x R$ 480", image: "imagens-boivinos/GirolandoLeiteiroTouroSolNascenteDoadoraVitoria.png", sex: "Fêmea", stock: 10 },
    { id: 8, breed: "Hereford", name: "Hereford Premium", genetics: "Touro: Colorado", price: 4700, installment: "12x R$ 433", image: "imagens-boivinos/HerefordPremiumTouroColorado.png", sex: "Macho", stock: 7 },
    { id: 9, breed: "Nelore", name: "Nelore Campeão", genetics: "Touro: Diamante Negro", price: 6200, installment: "12x R$ 570", image: "imagens-boivinos/NeloreCampe%C3%A3oTouroDiamanteNegro.png", sex: "Macho", stock: 2 }
  ];
  localStorage.setItem('embryos', JSON.stringify(defaults));
  const estoq = {};
  defaults.forEach(p => estoq[p.id] = p.stock);
  localStorage.setItem('estoqueAtual', JSON.stringify(estoq));
}
if (!localStorage.getItem('leads')) localStorage.setItem('leads', JSON.stringify([]));

let embryos = JSON.parse(localStorage.getItem('embryos'));
let estoque = JSON.parse(localStorage.getItem('estoqueAtual'));

window.redirectWhatsApp = function (msg) {
  window.open(`https://wa.me/5565981047790?text=${encodeURIComponent(msg + ' – via Embriões Elite')}`, '_blank');
};

function renderProducts() {
  const term = document.getElementById('searchInput').value.toLowerCase();
  const activeBreed = document.querySelector('.chip.active')?.dataset.breed || 'all';
  const filtered = embryos.filter(p => {
    const inBreed = activeBreed === 'all' || p.breed === activeBreed;
    const inSearch = p.name.toLowerCase().includes(term) || p.breed.toLowerCase().includes(term) || (p.genetics || '').toLowerCase().includes(term);
    return inBreed && inSearch && (estoque[p.id] || 0) > 0;
  });
  const grid = document.getElementById('productsGrid');
  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:4rem;color:var(--text-faint);font-family:var(--font-display);font-size:1.3rem;">Nenhum embrião encontrado 🧬</div>';
    return;
  }
  grid.innerHTML = filtered.map(p => {
    const stk = estoque[p.id] || 0;
    const stockClass = stk <= 2 ? 'critical' : stk <= 5 ? 'low' : '';
    const stockLabel = stk <= 2 ? '⚠ Últimas unidades' : stk <= 5 ? `${stk} disponíveis` : `${stk} em estoque`;
    return `
          <div class="embryo-card" data-id="${p.id}">
            <div class="card-img">
              <img src="${p.image}" alt="${p.name}" loading="lazy" onerror="this.src='https://placehold.co/400x300/e8f0e9/0f6e3f?text=Embrião'">
              <div class="card-sex-badge">${p.sex}</div>
              <div class="card-stock-badge ${stockClass}">${stockLabel}</div>
            </div>
            <div class="card-body">
              <div class="card-breed">${p.breed}</div>
              <div class="card-name">${p.name}</div>
              <div class="card-genetics">${p.genetics || ''}</div>
              <div class="card-price-row">
                <div class="card-price">R$ ${p.price.toLocaleString('pt-BR')}</div>
                <div class="card-installment">${p.installment || '12x sem juros'}</div>
              </div>
              <div class="card-actions">
                <button class="btn-card-detail" onclick="openModal(${p.id})">Ver detalhes</button>
                <button class="btn-card-wpp" onclick="redirectWhatsApp('Tenho interesse no ${p.name} por R$ ${p.price}')"><i class="fab fa-whatsapp"></i></button>
              </div>
            </div>
          </div>`;
  }).join('');
}

function loadFilters() {
  const breeds = [...new Set(embryos.map(p => p.breed))];
  const container = document.getElementById('breedFilters');
  container.innerHTML = `<button class="chip active" data-breed="all">Todos</button>` +
    breeds.map(b => `<button class="chip" data-breed="${b}">${b}</button>`).join('');
  container.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      renderProducts();
    });
  });
}

window.openModal = function (id) {
  const p = embryos.find(e => e.id === id);
  if (!p) return;
  const stk = estoque[p.id] || 0;
  document.getElementById('modalImg').src = p.image;
  document.getElementById('modalImg').onerror = function () { this.src = 'https://placehold.co/600x300/e8f0e9/0f6e3f?text=Embrião'; };
  document.getElementById('modalBody').innerHTML = `
        <div class="modal-breed">${p.breed}</div>
        <div class="modal-name">${p.name}</div>
        <div class="modal-genetics"><i class="fas fa-dna" style="color:var(--primary);margin-right:0.4rem;"></i>${p.genetics}</div>
        <div class="modal-details">
          <div class="modal-detail-item">
            <div class="modal-detail-label">Sexo</div>
            <div class="modal-detail-value">${p.sex}</div>
          </div>
          <div class="modal-detail-item">
            <div class="modal-detail-label">Estoque</div>
            <div class="modal-detail-value">${stk} unid.</div>
          </div>
        </div>
        <div class="modal-price">R$ ${p.price.toLocaleString('pt-BR')}</div>
        <div class="modal-installment">${p.installment || '12x sem juros no cartão'} · PIX e boleto aceitos</div>
        <div class="modal-actions">
          <button class="btn-modal-wpp" onclick="redirectWhatsApp('Tenho interesse no ${p.name} por R$ ${p.price}')"><i class="fab fa-whatsapp"></i> Comprar agora</button>
          <button class="btn-modal-close" onclick="closeModal()">Fechar</button>
        </div>`;
  document.getElementById('productModal').style.display = 'flex';
};

window.closeModal = function () {
  document.getElementById('productModal').style.display = 'none';
};

document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('productModal').addEventListener('click', e => {
  if (e.target === document.getElementById('productModal')) closeModal();
});

const nav = document.getElementById('mainNav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', window.scrollY > 60);
}, { passive: true });

const mobileBtn = document.getElementById('mobileMenuBtn');
const mobileNav = document.getElementById('mobileNavOverlay');
const mobileClose = document.getElementById('mobileNavClose');

mobileBtn.addEventListener('click', () => mobileNav.classList.add('open'));
mobileClose.addEventListener('click', () => mobileNav.classList.remove('open'));
mobileNav.querySelectorAll('.mobile-nav-link').forEach(a => {
  a.addEventListener('click', () => mobileNav.classList.remove('open'));
});

const chatWidget = document.getElementById('chatWidget');
const chatContainer = document.getElementById('chatContainer');
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendChat');
const closeChatBtn = document.getElementById('closeChat');
const heroChatBtn = document.getElementById('heroChatBtn');

function openChat() {
  chatContainer.style.display = 'flex';
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function closeChat() {
  chatContainer.style.display = 'none';
}

chatWidget.addEventListener('click', openChat);
if (heroChatBtn) heroChatBtn.addEventListener('click', openChat);
if (closeChatBtn) closeChatBtn.addEventListener('click', closeChat);

document.addEventListener('click', (event) => {
  const isClickInsideChat = chatContainer.contains(event.target);
  const isClickOnOpenButton = chatWidget.contains(event.target) || (heroChatBtn && heroChatBtn.contains(event.target));
  if (!isClickInsideChat && !isClickOnOpenButton && chatContainer.style.display === 'flex') {
    closeChat();
  }
});

chatContainer.addEventListener('click', (e) => e.stopPropagation());

function addMessage(text, from) {
  const d = document.createElement('div');
  d.className = `message ${from}`;
  d.textContent = text;
  chatMessages.appendChild(d);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function botReply(userMsg) {
  addMessage('...', 'bot');
  setTimeout(() => {
    if (chatMessages.lastChild && chatMessages.lastChild.textContent === '...') {
      chatMessages.removeChild(chatMessages.lastChild);
    }
    const lower = userMsg.toLowerCase();
    let reply = '';
    if (lower.includes('preço') || lower.includes('quanto') || lower.includes('valor')) {
      reply = 'Nossos embriões variam de R$ 3.800 a R$ 6.200, dependendo da genética. Posso te enviar a tabela completa via WhatsApp! 😊';
    } else if (lower.includes('comprar') || lower.includes('como comprar') || lower.includes('processo')) {
      reply = 'A compra é simples: escolha o embrião no catálogo, fale conosco pelo WhatsApp e cuidamos de tudo. Entregamos em tanques criogênicos em todo o Brasil.';
    } else if (lower.includes('entrega') || lower.includes('frete') || lower.includes('prazo')) {
      reply = 'Entregamos para todo o Brasil com transporte especializado em tanques criogênicos. O prazo médio é de 5 dias úteis após confirmação.';
    } else if (lower.includes('parcel') || lower.includes('pagamento') || lower.includes('pix') || lower.includes('boleto')) {
      reply = 'Aceitamos PIX, boleto e cartão de crédito em até 12x sem juros! Facilitamos para você investir em genética de qualidade.';
    } else if (lower.includes('vendedor') || lower.includes('humano') || lower.includes('especialista') || lower.includes('atendente')) {
      reply = 'Claro! Clique abaixo para falar com um especialista no WhatsApp. Resposta em minutos! 🟢';
      addMessage(reply, 'bot');
      const wBtn = document.createElement('div');
      wBtn.innerHTML = `<button class="quick-btn" style="background:#25d366;color:white;border-color:#25d366;" onclick="redirectWhatsApp('Quero falar com um especialista sobre embriões')"><i class="fab fa-whatsapp"></i> Falar com especialista</button>`;
      wBtn.style.padding = '0.5rem 0.8rem';
      chatMessages.appendChild(wBtn);
      chatMessages.scrollTop = chatMessages.scrollHeight;
      return;
    } else {
      reply = 'Ótima pergunta! Para informações detalhadas, nosso time de especialistas pode te ajudar melhor via WhatsApp. Quer que eu abra o chat agora?';
    }
    addMessage(reply, 'bot');
  }, 800);
}

function processMessage(msg) {
  if (!msg.trim()) return;
  addMessage(msg, 'user');
  const leads = JSON.parse(localStorage.getItem('leads') || '[]');
  leads.push({ mensagem: msg, data: new Date().toISOString(), origem: 'chat' });
  localStorage.setItem('leads', JSON.stringify(leads));
  botReply(msg);
}

sendBtn.addEventListener('click', () => {
  processMessage(chatInput.value);
  chatInput.value = '';
});
chatInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    processMessage(chatInput.value);
    chatInput.value = '';
  }
});

const quickBtns = [
  { label: '💰 Preços', msg: 'Qual o preço dos embriões?' },
  { label: '📦 Como comprar', msg: 'Como funciona o processo de compra?' },
  { label: '🚚 Entrega', msg: 'Como é feita a entrega?' },
  { label: '💳 Pagamento', msg: 'Quais as formas de pagamento?' },
  { label: '👤 Especialista', msg: 'Quero falar com um vendedor' },
];
const qb = document.getElementById('quickButtons');
qb.innerHTML = quickBtns.map(b => `<button class="quick-btn" data-msg="${b.msg}">${b.label}</button>`).join('');
qb.querySelectorAll('.quick-btn').forEach(btn => {
  btn.addEventListener('click', () => processMessage(btn.dataset.msg));
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('revealed');
      observer.unobserve(e.target);
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('[data-reveal]').forEach(el => observer.observe(el));

document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

window.addEventListener('storage', e => {
  if (e.key === 'embryos') { embryos = JSON.parse(e.newValue); loadFilters(); renderProducts(); }
  if (e.key === 'estoqueAtual') { estoque = JSON.parse(e.newValue); renderProducts(); }
});

document.getElementById('searchInput').addEventListener('input', renderProducts);
loadFilters();
renderProducts();