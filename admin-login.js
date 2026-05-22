'use strict';
(function initCanvas() {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let animId;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function createParticle() {
    return {
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.3,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      alpha: Math.random() * 0.5 + 0.1,
    };
  }

  function initParticles(count = 80) {
    particles = Array.from({ length: count }, createParticle);
  }

  function drawLine(p1, p2, dist) {
    const alpha = (1 - dist / 120) * 0.12;
    ctx.strokeStyle = `rgba(90, 240, 120, ${alpha})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(90, 240, 120, ${p.alpha})`;
      ctx.fill();
    });

    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) drawLine(particles[i], particles[j], dist);
      }
    }

    animId = requestAnimationFrame(animate);
  }

  window.addEventListener('resize', () => { resize(); initParticles(); });
  resize();
  initParticles();
  animate();
})();


async function hashString(str) {
  const enc = new TextEncoder();
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(str));
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizeInput(str) {
  return String(str)
    .trim()
    .replace(/[<>&"'`]/g, '')
    .substring(0, 128);
}

function generateSessionToken() {
  const arr = new Uint8Array(32);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
}

const SECURITY = {
  MAX_ATTEMPTS: 5,
  LOCKOUT_MS: 15 * 60 * 1000,
  ATTEMPT_KEY: '_ee_login_attempts',
  LOCKOUT_KEY: '_ee_login_lockout',
  TOKEN_KEY: '_ee_session_token',

  getAttempts() {
    return parseInt(sessionStorage.getItem(this.ATTEMPT_KEY) || '0', 10);
  },

  incrementAttempts() {
    const n = this.getAttempts() + 1;
    sessionStorage.setItem(this.ATTEMPT_KEY, String(n));
    if (n >= this.MAX_ATTEMPTS) {
      sessionStorage.setItem(this.LOCKOUT_KEY, String(Date.now() + this.LOCKOUT_MS));
    }
    return n;
  },

  resetAttempts() {
    sessionStorage.removeItem(this.ATTEMPT_KEY);
    sessionStorage.removeItem(this.LOCKOUT_KEY);
  },

  isLockedOut() {
    const until = parseInt(sessionStorage.getItem(this.LOCKOUT_KEY) || '0', 10);
    if (!until) return false;
    if (Date.now() > until) {
      this.resetAttempts();
      return false;
    }
    return true;
  },

  getLockoutRemaining() {
    const until = parseInt(sessionStorage.getItem(this.LOCKOUT_KEY) || '0', 10);
    return Math.max(0, until - Date.now());
  },
};

(async function initCredentials() {
  if (!localStorage.getItem('adminUsuario')) {
    localStorage.setItem('adminUsuario', 'admin');
  }
  if (!localStorage.getItem('adminSenhaHash')) {
    const hash = await hashString('admin123');
    localStorage.setItem('adminSenhaHash', hash);
  }
  if (!localStorage.getItem('adminEmail')) {
    localStorage.setItem('adminEmail', 'admin@embrioeselite.com');
  }
})();

if (localStorage.getItem('adminLogado') === 'true') {
  window.location.replace('admin-panel.html');
}

const loginForm = document.getElementById('loginForm');
const userInput = document.getElementById('username');
const passInput = document.getElementById('password');
const btnLogin = document.getElementById('btnLogin');
const btnText = btnLogin.querySelector('.btn-text');
const btnIcon = btnLogin.querySelector('.btn-icon');
const btnLoader = btnLogin.querySelector('.btn-loader');
const errorBlock = document.getElementById('errorBlock');
const errorMsg = document.getElementById('errorMsg');
const lockBlock = document.getElementById('lockBlock');
const lockMsg = document.getElementById('lockMsg');
const attemptsDisp = document.getElementById('attemptsDisplay');
const attemptsFill = document.getElementById('attemptsFill');
const attemptsText = document.getElementById('attemptsText');
const togglePass = document.getElementById('togglePass');
const eyeIcon = document.getElementById('eyeIcon');
const lockIcon = document.getElementById('lockIcon');
const recoveryLink = document.getElementById('recoveryLink');
const honeypot = document.getElementById('honeypot');

togglePass.addEventListener('click', () => {
  const isPass = passInput.type === 'password';
  passInput.type = isPass ? 'text' : 'password';
  eyeIcon.className = isPass ? 'fas fa-eye-slash' : 'fas fa-eye';
});

[userInput, passInput].forEach(input => {
  input.addEventListener('input', () => {
    hideError();
  });
});

function showError(msg) {
  errorMsg.textContent = msg;
  errorBlock.style.display = 'flex';
  lockBlock.style.display = 'none';
  errorBlock.style.animation = 'none';
  void errorBlock.offsetWidth;
  errorBlock.style.animation = '';
}

function showLocked(remainingMs) {
  const mins = Math.ceil(remainingMs / 60000);
  lockMsg.textContent = `Muitas tentativas. Aguarde ${mins} minuto${mins > 1 ? 's' : ''}.`;
  lockBlock.style.display = 'flex';
  errorBlock.style.display = 'none';
}

function hideError() {
  errorBlock.style.display = 'none';
  lockBlock.style.display = 'none';
}

function updateAttemptsBar(n) {
  const pct = (n / SECURITY.MAX_ATTEMPTS) * 100;
  attemptsDisp.style.display = 'block';
  attemptsFill.style.width = `${pct}%`;
  const remaining = SECURITY.MAX_ATTEMPTS - n;
  attemptsText.textContent = remaining > 0
    ? `${remaining} tentativa${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}`
    : 'Conta bloqueada';
}

function setLoading(on) {
  btnLogin.disabled = on;
  btnText.style.display = on ? 'none' : '';
  btnIcon.style.display = on ? 'none' : '';
  btnLoader.style.display = on ? 'inline-flex' : 'none';
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (honeypot.value !== '') {
    return;
  }

  if (SECURITY.isLockedOut()) {
    showLocked(SECURITY.getLockoutRemaining());
    return;
  }

  const username = sanitizeInput(userInput.value);
  const password = sanitizeInput(passInput.value);

  if (!username || !password) {
    showError('Preencha todos os campos.');
    return;
  }

  setLoading(true);
  await new Promise(r => setTimeout(r, 600 + Math.random() * 400));

  const storedUser = localStorage.getItem('adminUsuario') || '';
  const storedHash = localStorage.getItem('adminSenhaHash') || '';
  const inputHash = await hashString(password);
  const userMatch = username === storedUser;
  const passMatch = inputHash === storedHash;

  setLoading(false);

  if (userMatch && passMatch) {
    SECURITY.resetAttempts();
    lockIcon.parentElement.classList.add('unlocked');
    lockIcon.className = 'fas fa-lock-open';
    const token = generateSessionToken();
    sessionStorage.setItem(SECURITY.TOKEN_KEY, token);
    localStorage.setItem('adminLogado', 'true');
    localStorage.setItem('adminSessaoToken', token);

    await new Promise(r => setTimeout(r, 800));
    window.location.replace('admin-panel.html');

  } else {
    const n = SECURITY.incrementAttempts();

    if (SECURITY.isLockedOut()) {
      showLocked(SECURITY.getLockoutRemaining());
      updateAttemptsBar(n);
    } else {
      showError('Usuário ou senha incorretos.');
      updateAttemptsBar(n);
    }

    passInput.value = '';
    passInput.focus();
  }
});

recoveryLink.addEventListener('click', () => {
  const email = localStorage.getItem('adminEmail') || '';
  if (!email) {
    showError('Nenhum e-mail de recuperação configurado.');
    return;
  }

  const token = generateSessionToken();
  let tokens = {};
  try {
    tokens = JSON.parse(localStorage.getItem('adminResetTokens') || '{}');
  } catch (ex) { /* ignore */ }

  const now = Date.now();
  Object.keys(tokens).forEach(k => {
    if (tokens[k].expires < now) delete tokens[k];
  });

  tokens[token] = { email, expires: now + 3_600_000 };
  localStorage.setItem('adminResetTokens', JSON.stringify(tokens));

  const resetLink = `${window.location.origin}/admin-panel.html?reset_token=${encodeURIComponent(token)}`;
  const mailto = `mailto:${email}?subject=${encodeURIComponent('Redefinição de senha · Embriões Elite')}&body=${encodeURIComponent(`Clique no link para redefinir sua senha:\n\n${resetLink}\n\nEste link expira em 1 hora.`)}`;

  window.location.href = mailto;
  alert(`Um link de recuperação foi gerado para: ${email}`);
});

if (SECURITY.isLockedOut()) {
  showLocked(SECURITY.getLockoutRemaining());
  const n = SECURITY.getAttempts();
  updateAttemptsBar(n);
}
