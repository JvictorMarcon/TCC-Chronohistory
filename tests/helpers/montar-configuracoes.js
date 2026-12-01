'use strict';
/* Monta uma "página" falsa (jsdom) com js/prefs.js + js/configuracoes.js carregados,
   como o navegador faria, mas com o servidor, o toast e o relógio substituídos por
   versões que os testes controlam. Cada chamada cria um navegador novo e isolado. */
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const RAIZ = path.join(__dirname, '..', '..');
const SRC_PREFS = fs.readFileSync(path.join(RAIZ, 'js', 'prefs.js'), 'utf8');
const SRC_CONFIG = fs.readFileSync(path.join(RAIZ, 'js', 'configuracoes.js'), 'utf8');
const BASE = 'https://backend-tcc-cronohistory.onrender.com';

const HTML = '<!doctype html><html><body>' +
    '<header><button id="themeToggle" type="button"></button></header>' +
    '<nav id="mobileMenu" class="open"><a id="mobileLoginBtn" href="#">Sair</a></nav>' +
    '</body></html>';

// respostas do servidor usadas quando o teste não define a sua
const PERFIL_PADRAO = { user: 'ana', nome: 'Ana Souza', email: 'ana@email.com', fase_jogo: 3, criado_em: '2025-03-15T12:00:00Z' };
const ROTAS_PADRAO = {
    'GET /perfil': { corpo: PERFIL_PADRAO },
    'GET /favoritos': { corpo: { favoritos: [1, 2] } },
    // já tem preferências na conta: evita que o painel "suba" as do aparelho sem o teste pedir
    'GET /preferencias': { corpo: { preferencias: { fonte: 100, tema: 'escuro', espacamento: 'normal', reduzirMovimento: false, particulas: true } } },
    'PUT /preferencias': { corpo: {} }
};

const esperar = () => new Promise((resolve) => setImmediate(resolve));

async function montar(opcoes) {
    const o = opcoes || {};
    const usuario = o.usuario === undefined ? { user: 'ana', nome: 'Ana Souza' } : o.usuario;
    const sessao = o.sessao === undefined ? { role: 'aluno' } : o.sessao;
    const rotas = Object.assign({}, ROTAS_PADRAO, o.rotas || {});

    const dom = new JSDOM(HTML, { url: 'https://tcc-chronohistory.vercel.app/', runScripts: 'outside-only', pretendToBeVisual: true });
    const w = dom.window;
    const d = w.document;
    // o jsdom dispara o DOMContentLoaded dele sozinho; espera passar para o dos testes ser o único
    while (d.readyState !== 'complete') await esperar();

    if (usuario) w.localStorage.setItem('chronohistory_user', JSON.stringify(usuario));
    if (o.antes) o.antes(w);

    // ── o que o resto do site (auth.js, toast.js) entrega à página ──
    w.lerUsuarioLocal = function () {
        try {
            const raw = w.localStorage.getItem('chronohistory_user');
            if (!raw) return null;
            const u = JSON.parse(raw);
            const nome = u && (u.user || u.nome);
            return nome ? Object.assign({}, u, { user: nome, autenticado: true }) : null;
        } catch (_) { return null; }
    };
    const logouts = [];
    w.fazerLogout = function (e) { logouts.push(e); };
    const toasts = [];
    w.toast = {};
    ['info', 'sucesso', 'erro'].forEach((tipo) => { w.toast[tipo] = (msg) => toasts.push([tipo, msg]); });
    w.chronohistorySessaoPromise = Promise.resolve(sessao);

    // ── servidor falso ──
    const chamadas = [];
    w.fetch = function (url, init) {
        init = init || {};
        const caminho = String(url).replace(BASE, '');
        const metodo = init.method || 'GET';
        const corpo = init.body ? JSON.parse(init.body) : undefined;
        chamadas.push({ metodo, caminho, corpo, credentials: init.credentials });
        let rota = rotas[metodo + ' ' + caminho];
        if (typeof rota === 'function') rota = rota(corpo);
        if (rota instanceof Error) return Promise.reject(rota);
        rota = rota || { status: 404, corpo: {} };
        const status = rota.status || 200;
        return Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(rota.corpo || {}) });
    };

    // ── relógio e animações sob controle ──
    let seq = 0;
    const timers = new Map();
    w.setTimeout = (fn, ms) => { const id = ++seq; timers.set(id, { fn, ms }); return id; };
    w.clearTimeout = (id) => { timers.delete(id); };
    w.requestAnimationFrame = (fn) => { fn(); return 0; };
    function avancar() { const lote = Array.from(timers.values()); timers.clear(); lote.forEach((t) => t.fn()); }

    // ── download (jsdom não implementa Blob/URL.createObjectURL/clique em link) ──
    const blobs = [], downloads = [];
    w.Blob = class { constructor(partes, op) { this.partes = partes; this.tipo = op && op.type; blobs.push(this); } };
    w.URL.createObjectURL = () => 'blob:falso';
    w.URL.revokeObjectURL = () => { };
    const cliqueOriginal = w.HTMLAnchorElement.prototype.click;
    w.HTMLAnchorElement.prototype.click = function () {
        if (this.hasAttribute('download')) downloads.push({ href: this.href, download: this.download }); // só registra downloads
        else cliqueOriginal.call(this);
    };

    // ── carrega os scripts como o navegador ──
    w.eval(SRC_PREFS);
    w.module = { exports: {} };
    w.eval(SRC_CONFIG);
    const exportados = w.module.exports;

    function iniciar() { d.dispatchEvent(new w.Event('DOMContentLoaded')); return esperar(); }
    if (!o.semInicio) await iniciar();

    const $ = (s) => d.querySelector(s);
    const $$ = (s) => Array.from(d.querySelectorAll(s));
    const api = {
        dom, w, d, $, $$, exportados, chamadas, toasts, logouts, blobs, downloads, avancar, iniciar, esperar,
        painel: () => $('.cfg-painel'),
        fundo: () => $('.cfg-fundo'),
        async abrir() { const b = $('#configBtn'); b.focus(); b.click(); await esperar(); return $('.cfg-painel'); },
        aba(nome) { $('[data-aba="' + nome + '"]').click(); },
        digitar(seletor, valor) {
            const el = $(seletor);
            el.value = valor;
            el.dispatchEvent(new w.Event('input', { bubbles: true }));
        },
        tecla(seletor, key) {
            const ev = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            ($(seletor) || d).dispatchEvent(ev);
            return ev;
        },
        chamadasDe(metodo, caminho) { return chamadas.filter((c) => c.metodo === metodo && c.caminho === caminho); }
    };
    return api;
}

module.exports = { montar, esperar, BASE, PERFIL_PADRAO };
