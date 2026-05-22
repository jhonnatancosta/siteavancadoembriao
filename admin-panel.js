'use strict';

(function checkAuth() {
  if (localStorage.getItem('adminLogado') !== 'true') {
    window.location.replace('admin-login.html');
    return;
  }
  const lsToken = localStorage.getItem('adminSessaoToken');
  const ssToken = sessionStorage.getItem('_ee_session_token');
  if (lsToken && ssToken && lsToken !== ssToken) {
    logout();
  }
})();

function logout() {
  localStorage.removeItem('adminLogado');
  localStorage.removeItem('adminSessaoToken');
  sessionStorage.clear();
  window.location.replace('admin-login.html');
}

async function hashString(str) {
  const enc = new TextEncoder();
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function sanitize(str, maxLen = 500) {
  return String(str ?? '').trim().substring(0, maxLen);
}

function sanitizeNum(val, min = 0, max = 9_999_999) {
  const n = parseFloat(val);
  if (isNaN(n)) return 0;
  return Math.min(max, Math.max(min, n));
}

let embryos = [];
let estoqueAtual = {};
let iaResponses = [];
let leads = [];
let historicoVendas = {};
let editingIaIdx = null;

function loadState() {
  try { embryos = JSON.parse(localStorage.getItem('embryos') || '[]'); } catch (e) { embryos = []; }
  try { estoqueAtual = JSON.parse(localStorage.getItem('estoqueAtual') || '{}'); } catch (e) { estoqueAtual = {}; }
  try { iaResponses = JSON.parse(localStorage.getItem('ia_responses') || '[]'); } catch (e) { iaResponses = []; }
  try { leads = JSON.parse(localStorage.getItem('leads') || '[]'); } catch (e) { leads = []; }
  try { historicoVendas = JSON.parse(localStorage.getItem('historicoVendas') || '{}'); } catch (e) { historicoVendas = {}; }
}

function persistState() {
  localStorage.setItem('embryos', JSON.stringify(embryos));
  localStorage.setItem('estoqueAtual', JSON.stringify(estoqueAtual));
  localStorage.setItem('ia_responses', JSON.stringify(iaResponses));
  localStorage.setItem('leads', JSON.stringify(leads));
  localStorage.setItem('historicoVendas', JSON.stringify(historicoVendas));
  window.dispatchEvent(new StorageEvent('storage', { key: 'embryos', newValue: JSON.stringify(embryos) }));
  window.dispatchEvent(new StorageEvent('storage', { key: 'estoqueAtual', newValue: JSON.stringify(estoqueAtual) }));
}

const tabLabels = {
  dashboard: 'Dashboard',
  produtos: 'Embriões',
  estoque: 'Estoque',
  ia: 'Respostas IA',
  leads: 'Leads',
  vendas: 'Vendas',
  config: 'Configurações',
};

document.querySelectorAll('.nav-item[data-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.getAttribute('data-tab');
    switchTab(tab);
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');
  });
});

function switchTab(tab) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('[data-tab="' + tab + '"]').forEach(b => b.classList.add('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('tab-' + tab);
  if (panel) panel.classList.add('active');
  document.getElementById('breadcrumbCurrent').textContent = tabLabels[tab] || tab;
  if (tab === 'dashboard') renderDashboard();
  if (tab === 'produtos') renderProductsTable();
  if (tab === 'estoque') renderOutOfStock();
  if (tab === 'ia') renderIaTable();
  if (tab === 'leads') renderLeadsTable();
  if (tab === 'vendas') renderVendas('diario');
}

document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebarOverlay').classList.toggle('open');
});
document.getElementById('sidebarOverlay').addEventListener('click', () => {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
});

[document.getElementById('logoutBtn'), document.getElementById('topbarLogout')].forEach(btn => {
  if (btn) btn.addEventListener('click', () => {
    if (confirm('Deseja sair do painel?')) logout();
  });
});

function updateClock() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const el = document.getElementById('topbarTime');
  if (el) el.textContent = `${h}:${m}:${s}`;
}
setInterval(updateClock, 1000);
updateClock();

function updateUserDisplay() {
  const u = localStorage.getItem('adminUsuario') || 'admin';
  const el = document.getElementById('sidebarUser');
  if (el) el.textContent = esc(u);
}

function renderDashboard() {
  const totalProd = embryos.length;
  const esgotados = embryos.filter(p => (estoqueAtual[p.id] || 0) === 0).length;
  const totalLeads = leads.length;
  const totalVendas = parseInt(localStorage.getItem('total_vendas') || '0', 10);
  const kpis = [
    { icon: 'fas fa-syringe', label: 'Total de embriões', value: totalProd, color: '#5af078', rgb: '90,240,120' },
    { icon: 'fas fa-triangle-exclamation', label: 'Esgotados', value: esgotados, color: '#ff5a5a', rgb: '255,90,90' },
    { icon: 'fas fa-users', label: 'Leads capturados', value: totalLeads, color: '#4af0f0', rgb: '74,240,240' },
    { icon: 'fas fa-bag-shopping', label: 'Vendas hoje', value: totalVendas, color: '#f0c84a', rgb: '240,200,74' },
  ];

  document.getElementById('kpiGrid').innerHTML = kpis.map(k => `
    <div class="kpi-card" style="--kpi-color:${esc(k.color)};--kpi-rgb:${esc(k.rgb)}">
      <div class="kpi-icon"><i class="${esc(k.icon)}"></i></div>
      <div class="kpi-info">
        <div class="kpi-label">${esc(k.label)}</div>
        <div class="kpi-value">${esc(String(k.value))}</div>
      </div>
    </div>
  `).join('');

  const sorted = [...embryos].sort((a, b) => b.price - a.price).slice(0, 5);
  document.getElementById('topProducts').innerHTML = sorted.length
    ? sorted.map(p => `
        <div class="dash-row">
          <span class="dash-row-name">${esc(p.name)}</span>
          <span class="dash-row-val">R$ ${Number(p.price).toLocaleString('pt-BR')}</span>
        </div>`).join('')
    : '<p style="color:var(--text-faint);padding:0.5rem;font-size:0.82rem;">Sem produtos</p>';

  const low = embryos.filter(p => {
    const s = estoqueAtual[p.id] ?? 0;
    return s >= 0 && s < 3;
  }).slice(0, 5);

  document.getElementById('lowStockList').innerHTML = low.length
    ? low.map(p => {
      const s = estoqueAtual[p.id] ?? 0;
      return `<div class="dash-row">
          <span class="dash-row-name">${esc(p.name)}</span>
          <span class="${s === 0 ? 'dash-row-warn' : 'stock-low'}">${s === 0 ? 'Esgotado' : s + ' un.'}</span>
        </div>`;
    }).join('')
    : '<p style="color:var(--green-vivid);padding:0.5rem;font-size:0.82rem;">Tudo em estoque ✓</p>';

  const recentL = [...leads].reverse().slice(0, 5);
  document.getElementById('recentLeads').innerHTML = recentL.length
    ? recentL.map(l => `
        <div class="dash-row">
          <span class="dash-row-name">${esc(l.mensagem)}</span>
          <span style="color:var(--text-faint);font-size:0.75rem;">${new Date(l.data).toLocaleString('pt-BR')}</span>
        </div>`).join('')
    : '<p style="color:var(--text-faint);padding:0.5rem;font-size:0.82rem;">Nenhum lead ainda</p>';
  const badge = document.getElementById('stockBadge');
  if (badge) badge.style.display = esgotados > 0 ? 'flex' : 'none';
  const lCount = document.getElementById('leadsCount');
  if (lCount) lCount.textContent = String(totalLeads);
}

function renderProductsTable(filter = '') {
  const q = filter.toLowerCase();
  const filtered = embryos.filter(p =>
    !q || p.name.toLowerCase().includes(q) || p.breed.toLowerCase().includes(q)
  );

  document.getElementById('productsTableBody').innerHTML = filtered.length
    ? filtered.map(p => {
      const s = estoqueAtual[p.id] ?? 0;
      const sClass = s === 0 ? 'stock-zero' : s < 3 ? 'stock-low' : 'stock-ok';
      return `
          <tr>
            <td>${esc(String(p.id))}</td>
            <td class="td-name">${esc(p.name)}</td>
            <td>${esc(p.breed)}</td>
            <td class="td-price">R$ ${Number(p.price).toLocaleString('pt-BR')}</td>
            <td class="${sClass}">${esc(String(s))}</td>
            <td><span class="badge-sex ${p.sex === 'Fêmea' ? 'femea' : 'macho'}">${esc(p.sex)}</span></td>
            <td>
              <div class="tbl-actions">
                <button class="btn-tbl" onclick="adminEditProduct(${p.id})"><i class="fas fa-pen"></i></button>
                <button class="btn-tbl del" onclick="adminDeleteProduct(${p.id})"><i class="fas fa-trash"></i></button>
              </div>
            </td>
          </tr>`;
    }).join('')
    : '<tr><td colspan="7" style="text-align:center;color:var(--text-faint);padding:2rem;">Nenhum embrião encontrado</td></tr>';
}

document.getElementById('productSearch').addEventListener('input', (e) => {
  renderProductsTable(sanitize(e.target.value, 100));
});

document.getElementById('btnNewProduct').addEventListener('click', () => {
  document.getElementById('formTitle').textContent = 'Novo Embrião';
  document.getElementById('productId').value = '';
  ['prodBreed', 'prodName', 'prodGenetics', 'prodPrice', 'prodStock', 'prodImage', 'prodInstallment'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('prodSex').value = 'Fêmea';
  document.getElementById('productForm').style.display = 'block';
  document.getElementById('productFeedback').style.display = 'none';
});

document.getElementById('closeProductForm').addEventListener('click', () => {
  document.getElementById('productForm').style.display = 'none';
});
document.getElementById('cancelProductBtn').addEventListener('click', () => {
  document.getElementById('productForm').style.display = 'none';
});

document.getElementById('saveProductBtn').addEventListener('click', () => {
  const id = sanitize(document.getElementById('productId').value, 20);
  const breed = sanitize(document.getElementById('prodBreed').value, 60);
  const name = sanitize(document.getElementById('prodName').value, 80);
  const gen = sanitize(document.getElementById('prodGenetics').value, 200);
  const price = sanitizeNum(document.getElementById('prodPrice').value, 1, 9_999_999);
  const stock = sanitizeNum(document.getElementById('prodStock').value, 0, 99_999);
  const image = sanitize(document.getElementById('prodImage').value, 500);
  const sex = document.getElementById('prodSex').value === 'Macho' ? 'Macho' : 'Fêmea';
  const inst = sanitize(document.getElementById('prodInstallment').value, 60);

  if (!breed || !name || !price) {
    showFeedback('productFeedback', 'error', 'Preencha os campos obrigatórios: Raça, Nome e Preço.');
    return;
  }

  if (id) {
    const idx = embryos.findIndex(p => String(p.id) === id);
    if (idx !== -1) {
      embryos[idx] = { ...embryos[idx], breed, name, genetics: gen, price, image, sex, installment: inst };
      estoqueAtual[embryos[idx].id] = stock;
    }
  } else {
    const newId = Date.now();
    embryos.push({ id: newId, breed, name, genetics: gen, price, stock, image, sex, installment: inst });
    estoqueAtual[newId] = stock;
  }

  persistState();
  renderProductsTable();
  renderOutOfStock();
  renderDashboard();
  document.getElementById('productForm').style.display = 'none';
  showFeedback('productFeedback', 'success', 'Embrião salvo com sucesso!');
});

window.adminEditProduct = function (id) {
  const p = embryos.find(p => p.id === id);
  if (!p) return;
  document.getElementById('formTitle').textContent = 'Editar Embrião';
  document.getElementById('productId').value = String(p.id);
  document.getElementById('prodBreed').value = p.breed || '';
  document.getElementById('prodName').value = p.name || '';
  document.getElementById('prodGenetics').value = p.genetics || '';
  document.getElementById('prodPrice').value = p.price || '';
  document.getElementById('prodStock').value = estoqueAtual[p.id] ?? p.stock ?? 0;
  document.getElementById('prodImage').value = p.image || '';
  document.getElementById('prodSex').value = p.sex === 'Macho' ? 'Macho' : 'Fêmea';
  document.getElementById('prodInstallment').value = p.installment || '';
  document.getElementById('productForm').style.display = 'block';
  document.getElementById('productForm').scrollIntoView({ behavior: 'smooth' });
};

window.adminDeleteProduct = function (id) {
  const p = embryos.find(p => p.id === id);
  if (!p) return;
  if (!confirm(`Remover "${p.name}"? Esta ação é irreversível.`)) return;
  embryos = embryos.filter(p => p.id !== id);
  delete estoqueAtual[id];
  persistState();
  renderProductsTable();
  renderOutOfStock();
  renderDashboard();
};

function renderOutOfStock() {
  const container = document.getElementById('outOfStockContent');
  const allProducts = embryos;

  if (allProducts.length === 0) {
    container.innerHTML = '<p>Nenhum produto cadastrado.</p>';
    return;
  }

  container.innerHTML = allProducts.map(p => {
    const s = estoqueAtual[p.id] ?? 0;
    return `
      <div class="stock-alert-item">
        <div>
          <div class="stock-alert-name">${esc(p.name)}</div>
          <div style="font-size:0.75rem;color:var(--text-faint);">${esc(p.breed)}</div>
        </div>
        <div style="font-size:0.82rem;font-weight:600;color:${s === 0 ? 'var(--alert)' : 'var(--text-primary)'}">
          ${s} unidade${s !== 1 ? 's' : ''}
        </div>
        <div class="stock-restock">
          <input type="number" id="qty_${p.id}" value="5" min="1" max="9999">
          <button class="btn-ghost" style="padding:0.4rem 0.9rem;font-size:0.8rem;" onclick="reabastecer(${p.id})">
            <i class="fas fa-plus"></i> Reabastecer
          </button>
        </div>
      </div>`;
  }).join('');
}

window.reabastecer = function (id) {
  const inp = document.getElementById(`qty_${id}`);
  const qty = sanitizeNum(inp?.value, 1, 9999);
  if (!qty) return;
  estoqueAtual[id] = (estoqueAtual[id] ?? 0) + qty;
  persistState();
  renderOutOfStock();
  renderDashboard();
};

function renderIaTable() {
  document.getElementById('iaTableBody').innerHTML = iaResponses.length
    ? iaResponses.map((r, idx) => `
        <tr>
          <td style="max-width:200px;">${esc(r.keywords.join(', '))}</td>
          <td style="max-width:350px;">${esc(r.answer.substring(0, 80))}${r.answer.length > 80 ? '…' : ''}</td>
          <td>
            <div class="tbl-actions">
              <button class="btn-tbl" onclick="editIaResponse(${idx})"><i class="fas fa-pen"></i></button>
              <button class="btn-tbl del" onclick="deleteIaResponse(${idx})"><i class="fas fa-trash"></i></button>
            </div>
          </td>
        </tr>`)
      .join('')
    : '<tr><td colspan="3" style="text-align:center;color:var(--text-faint);padding:2rem;">Nenhuma regra cadastrada</td></tr>';
}

document.getElementById('btnNewIa').addEventListener('click', () => {
  editingIaIdx = null;
  document.getElementById('iaKeywords').value = '';
  document.getElementById('iaAnswer').value = '';
  document.getElementById('iaForm').style.display = 'block';
});

document.getElementById('closeIaForm').addEventListener('click', () => {
  document.getElementById('iaForm').style.display = 'none';
});
document.getElementById('cancelIaBtn').addEventListener('click', () => {
  document.getElementById('iaForm').style.display = 'none';
});

document.getElementById('saveIaBtn').addEventListener('click', () => {
  const rawKeys = sanitize(document.getElementById('iaKeywords').value, 300);
  const answer = sanitize(document.getElementById('iaAnswer').value, 1000);
  if (!rawKeys || !answer) return;

  const keywords = rawKeys.split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
  const entry = { keywords, answer };

  if (editingIaIdx !== null) {
    iaResponses[editingIaIdx] = entry;
  } else {
    iaResponses.push(entry);
  }

  persistState();
  renderIaTable();
  document.getElementById('iaForm').style.display = 'none';
});

window.editIaResponse = function (idx) {
  if (idx < 0 || idx >= iaResponses.length) return;
  editingIaIdx = idx;
  document.getElementById('iaKeywords').value = iaResponses[idx].keywords.join(', ');
  document.getElementById('iaAnswer').value = iaResponses[idx].answer;
  document.getElementById('iaForm').style.display = 'block';
};

window.deleteIaResponse = function (idx) {
  if (!confirm('Remover esta regra de resposta?')) return;
  iaResponses.splice(idx, 1);
  persistState();
  renderIaTable();
};

function renderLeadsTable() {
  const lCount = document.getElementById('leadsCount');
  if (lCount) lCount.textContent = String(leads.length);

  document.getElementById('leadsTableBody').innerHTML = leads.length
    ? [...leads].reverse().map((l, i) => `
        <tr>
          <td>${esc(String(leads.length - i))}</td>
          <td style="white-space:nowrap;">${new Date(l.data).toLocaleString('pt-BR')}</td>
          <td>${esc(l.mensagem)}</td>
          <td>${esc(l.origem || 'chat')}</td>
        </tr>`)
      .join('')
    : '<tr><td colspan="4" style="text-align:center;color:var(--text-faint);padding:2rem;">Nenhum lead capturado ainda</td></tr>';
}

document.getElementById('clearLeadsBtn').addEventListener('click', () => {
  if (!confirm('Limpar todos os leads? Esta ação é permanente.')) return;
  leads = [];
  persistState();
  renderLeadsTable();
  renderDashboard();
});

function renderVendas(periodo) {
  const hoje = new Date();
  const entries = Object.entries(historicoVendas);

  const filtradas = entries.filter(([data]) => {
    try {
      const parts = data.split('/');
      const d = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
      if (periodo === 'diario') return data === hoje.toLocaleDateString('pt-BR');
      if (periodo === 'semanal') return (hoje - d) <= 7 * 86_400_000;
      if (periodo === 'mensal') return d.getMonth() === hoje.getMonth() && d.getFullYear() === hoje.getFullYear();
    } catch (e) { return false; }
    return false;
  });

  let totalV = 0, totalR = 0;
  filtradas.forEach(([, info]) => {
    totalV += info.vendas || 0;
    totalR += info.valor || 0;
  });

  document.getElementById('vendasKpis').innerHTML = `
    <div class="kpi-card" style="--kpi-color:#5af078;--kpi-rgb:90,240,120;min-width:160px;">
      <div class="kpi-icon"><i class="fas fa-bag-shopping"></i></div>
      <div class="kpi-info">
        <div class="kpi-label">Vendas no período</div>
        <div class="kpi-value">${esc(String(totalV))}</div>
      </div>
    </div>
    <div class="kpi-card" style="--kpi-color:#f0c84a;--kpi-rgb:240,200,74;min-width:160px;">
      <div class="kpi-icon"><i class="fas fa-dollar-sign"></i></div>
      <div class="kpi-info">
        <div class="kpi-label">Receita no período</div>
        <div class="kpi-value">R$ ${totalR.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
      </div>
    </div>`;

  document.getElementById('vendasTableBody').innerHTML = filtradas.length
    ? filtradas.map(([data, info]) => `
        <tr>
          <td>${esc(data)}</td>
          <td>${esc(String(info.vendas || 0))}</td>
          <td class="td-price">R$ ${(info.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        </tr>`).join('')
    : '<tr><td colspan="3" style="text-align:center;color:var(--text-faint);padding:2rem;">Sem dados para este período</td></tr>';

  const totalGeral = Object.values(historicoVendas).reduce((a, v) => a + (v.valor || 0), 0);
  document.getElementById('totalGeralVendas').textContent =
    'R$ ' + totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
}

document.querySelectorAll('.period-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.period-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderVendas(tab.getAttribute('data-period'));
  });
});

document.getElementById('zerarVendasBtn').addEventListener('click', () => {
  if (!confirm('Zerar vendas do dia? Elas serão salvas no histórico.')) return;
  const hoje = new Date().toLocaleDateString('pt-BR');
  const tv = parseInt(localStorage.getItem('total_vendas') || '0', 10);
  const rv = parseFloat(localStorage.getItem('valor_total_vendas') || '0');
  if (tv > 0) historicoVendas[hoje] = { vendas: tv, valor: rv };
  localStorage.setItem('total_vendas', '0');
  localStorage.setItem('valor_total_vendas', '0');
  persistState();
  renderVendas('diario');
});

document.getElementById('exportVendasBtn').addEventListener('click', () => {
  downloadJSON(historicoVendas, `historico_vendas_${Date.now()}.json`);
});

document.getElementById('recoveryEmail').value = localStorage.getItem('adminEmail') || '';

document.getElementById('configForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const newUser = sanitize(document.getElementById('newUser').value, 50);
  const newPass = sanitize(document.getElementById('newPass').value, 128);
  const confirmP = sanitize(document.getElementById('confirmPass').value, 128);
  const email = sanitize(document.getElementById('recoveryEmail').value, 200);

  if (newPass && newPass !== confirmP) {
    showFeedback('configFeedback', 'error', 'As senhas não coincidem.');
    return;
  }

  if (newUser) localStorage.setItem('adminUsuario', newUser);
  if (newPass) {
    const h = await hashString(newPass);
    localStorage.setItem('adminSenhaHash', h);
  }
  if (email) localStorage.setItem('adminEmail', email);

  updateUserDisplay();
  showFeedback('configFeedback', 'success', 'Configurações salvas com sucesso!');

  document.getElementById('newPass').value = '';
  document.getElementById('confirmPass').value = '';
});

document.getElementById('exportDataBtn').addEventListener('click', () => {
  const backup = { embryos, estoqueAtual, iaResponses, leads, historicoVendas };
  downloadJSON(backup, `backup_embrioes_${Date.now()}.json`);
});

document.getElementById('restaurarPadraoBtn').addEventListener('click', () => {
  if (!confirm('ATENÇÃO: Isso apagará TODOS os produtos, leads e histórico de vendas. Continuar?')) return;
  if (!confirm('Tem ABSOLUTA certeza? Esta ação não pode ser desfeita.')) return;

  const defaults = [
    { id: 1, breed: 'Nelore', name: 'Embrião Nelore PO', genetics: 'Touro: Garouro | Doadora: JADE FIV', price: 3800, stock: 8, image: '', sex: 'Fêmea', installment: '12x R$ 350' },
    { id: 2, breed: 'Angus', name: 'Angus Certificado', genetics: 'Touro: Black Thunder', price: 4500, stock: 5, image: '', sex: 'Macho', installment: '12x R$ 415' },
    { id: 3, breed: 'Brahman', name: 'Brahman Branco', genetics: 'Touro: Indian Gold', price: 4200, stock: 12, image: '', sex: 'Fêmea', installment: '12x R$ 387' },
    { id: 4, breed: 'Senepol', name: 'Senepol Elite', genetics: 'Touro: Dakar', price: 5100, stock: 3, image: '', sex: 'Macho', installment: '12x R$ 470' },
  ];

  embryos = defaults;
  estoqueAtual = {};
  defaults.forEach(p => { estoqueAtual[p.id] = p.stock; });
  iaResponses = [
    { keywords: ['preço', 'quanto custa', 'preços'], answer: 'Nossos embriões variam de R$ 3.800 a R$ 5.100, dependendo da genética.' },
    { keywords: ['como comprar', 'compra'], answer: 'Entre em contato pelo WhatsApp.' },
    { keywords: ['vendedor', 'humano'], answer: 'Vou te conectar com um vendedor agora.' },
    { keywords: ['entrega', 'frete'], answer: 'Entregamos em tanques criogênicos para todo o Brasil.' },
  ];
  leads = [];
  historicoVendas = {};

  persistState();
  renderDashboard();
  renderProductsTable();
  renderOutOfStock();
  renderIaTable();
  renderLeadsTable();
  renderVendas('diario');

  showFeedback('configFeedback', 'success', 'Dados restaurados para o padrão.');
});

function showFeedback(elementId, type, message) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.className = `form-feedback ${type}`;
  el.textContent = message;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 4000);
}

function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

window.addEventListener('storage', (e) => {
  if (['embryos', 'estoqueAtual', 'ia_responses', 'leads', 'historicoVendas'].includes(e.key)) {
    loadState();
    renderDashboard();
  }
});

loadState();
updateUserDisplay();
renderDashboard();
