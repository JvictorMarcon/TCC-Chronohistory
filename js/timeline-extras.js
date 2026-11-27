/* ============================================================
   CHRONOHISTORY — LINHA DO TEMPO: recursos extras
   Carregado depois de js/script.js (usa as variáveis e funções dele:
   todosEventos, eventosFiltrados, renderTimeline, aplicarFiltros, ...).

   • Busca livre + chips de período + resumo dos filtros (salvos no navegador)
   • Favoritos — guardados neste navegador
   • Compartilhar link de um evento (?evento=Nome) e abrir direto nele
   • Régua de épocas (arrastar para navegar) com o evento atual
   • Mapa acoplado que acompanha a rolagem (Leaflet carregado sob demanda)
   • Prévia da imagem ao passar o mouse (quando existe na galeria)
   • "Explicar de forma simples" no Saber Mais (texto pré-gerado, sem chamar a IA)
   ============================================================ */
(function () {
    'use strict';

    // ── utilidades ──────────────────────────────────────────
    var CH_PREFS = 'chronohistory_tl_prefs_v1';
    var CH_PROG = 'chronohistory_tl_prog_v1';
    var CH_GEO = 'chronohistory_geo_v1';

    function $(s, r) { return (r || document).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
    function lerLS(k, padrao) {
        try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? padrao : v; } catch (_) { return padrao; }
    }
    function gravarLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sem espaço: segue sem salvar */ } }
    function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
    function esc(t) { return typeof escapeHtml === 'function' ? escapeHtml(t) : String(t == null ? '' : t); }
    function avisar(msg, tipo) {
        if (window.toast && window.toast[tipo || 'info']) window.toast[tipo || 'info'](msg);
    }
    // vale o pedido do sistema OU a opção "Reduzir animações" do painel de configurações
    function queroMenosMovimento() {
        return (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
            document.documentElement.hasAttribute('data-reduzir-movimento');
    }
    var reduzMovimento = queroMenosMovimento();
    document.addEventListener('chronohistory:prefs', function () { reduzMovimento = queroMenosMovimento(); });
    function logado() { try { return !!localStorage.getItem('chronohistory_user'); } catch (_) { return false; } }

    var ICONES = {
        estrela: '<svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        link: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
        mapa: '<svg viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        comparar: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M8 21H3v-5M21 3l-7 7M3 21l7-7"/></svg>',
        topo: '<svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
        galeria: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>'
    };

    // ── estado ──────────────────────────────────────────────
    var estado = { busca: '', soFav: false, iniciado: false };
    var indiceGaleria = {};           // nome normalizado -> imagem local da galeria
    var arrayVisto = null;            // eventosFiltrados da última construção da régua
    var mapaIdx = new Map();          // globalId -> posição em eventosFiltrados
    var eventoAtualId = null;
    var arrastando = false;
    var timelineVisivel = false;
    var alvoLink = null;              // termo vindo de ?evento=
    var textoBusca = new WeakMap();

    // ── favoritos / explorados (por usuário, neste navegador) ──
    function chaveUsuario() {
        try {
            var u = JSON.parse(localStorage.getItem('chronohistory_user'));
            return (u && (u.user || u.email || u.nome)) ? String(u.user || u.email || u.nome) : 'visitante';
        } catch (_) { return 'visitante'; }
    }
    // Cada favorito é guardado pelo NOME do evento (sem acento, minúsculo): o mesmo
    // texto vale na linha do tempo, na galeria e no banco. Guardamos três listas:
    // fav (o que está favoritado), add e del (mudanças que ainda não chegaram ao
    // servidor — por exemplo, se você estava sem internet).
    function lerProg() {
        var tudo = lerLS(CH_PROG, {});
        var meu = tudo[chaveUsuario()] || {};
        return { fav: meu.fav || [], add: meu.add || [], del: meu.del || [] };
    }
    function gravarProg(p) {
        var tudo = lerLS(CH_PROG, {});
        tudo[chaveUsuario()] = p;
        gravarLS(CH_PROG, tudo);
    }
    function chaveFav(ev) { return norm(ev.nome); }
    function ehFav(ev) { return lerProg().fav.indexOf(chaveFav(ev)) !== -1; }
    function sem(lista, k) { return lista.filter(function (x) { return x !== k; }); }
    function alternarFav(ev) {
        var k = chaveFav(ev), p = lerProg();
        var estava = p.fav.indexOf(k) !== -1;
        if (estava) { p.fav = sem(p.fav, k); p.add = sem(p.add, k); if (p.del.indexOf(k) === -1) p.del.push(k); }
        else { p.fav.push(k); p.del = sem(p.del, k); if (p.add.indexOf(k) === -1) p.add.push(k); }
        gravarProg(p);
        agendarSincronia();
        return !estava;
    }

    // ── sincronia dos favoritos com o banco (só logado) ─────
    // Se o servidor/tabela/cookie não estiver disponível, tudo segue funcionando
    // só no navegador, e a próxima visita tenta de novo.
    var sincronizando = false, timerSync = null;
    function apiFav(metodo, corpo) {
        return fetch(API_BASE + '/favoritos', {
            method: metodo, credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: corpo ? JSON.stringify(corpo) : undefined
        });
    }
    function agendarSincronia() {
        if (!logado()) return;
        clearTimeout(timerSync);
        timerSync = setTimeout(sincronizarFavoritos, 500);
    }
    function sincronizarFavoritos() {
        if (!logado() || sincronizando) return;
        sincronizando = true;
        apiFav('GET').then(function (r) {
            if (!r.ok) throw new Error('indisponivel');
            return r.json();
        }).then(function (d) {
            var servidor = d.favoritos || [], p = lerProg();
            var uniao = servidor.concat(p.fav.filter(function (k) { return servidor.indexOf(k) === -1; }))
                .filter(function (k) { return p.del.indexOf(k) === -1; });
            var enviar = uniao.filter(function (k) { return servidor.indexOf(k) === -1; });
            var remover = p.del.filter(function (k) { return servidor.indexOf(k) !== -1; });
            p.fav = uniao; gravarProg(p);
            var pedidos = [];
            if (enviar.length) pedidos.push(apiFav('POST', { chaves: enviar }));
            if (remover.length) pedidos.push(apiFav('DELETE', { chaves: remover }));
            return Promise.all(pedidos).then(function (rs) {
                if (rs.every(function (r) { return r.ok; })) { var q = lerProg(); q.add = []; q.del = []; gravarProg(q); }
            });
        }).catch(function () { /* sem servidor: fica local */ }).then(function () {
            sincronizando = false;
            atualizarEstrelas();
            sincronizarChips();
            if (estado.soFav) aplicarFiltros();
        });
    }
    function atualizarEstrelas() {
        $$('.tl-acoes-extra [data-x="fav"]').forEach(function (b) {
            var gid = b.closest('.tl-acoes-extra').getAttribute('data-extras');
            var ev = todosEventos.find(function (e) { return e.globalId === gid; });
            if (ev) b.setAttribute('aria-pressed', ehFav(ev) ? 'true' : 'false');
        });
    }

    // ── busca livre (aplicada por aplicarFiltros via filtroExtraTimeline) ──
    function textoDoEvento(ev) {
        var t = textoBusca.get(ev);
        if (t == null) {
            t = norm([ev.nome, ev.oque_aconteceu, ev.lugar, ev.periodoNome, ev.ano,
                (ev.figuras_principais || []).map(function (f) { return f.nome || f; }).join(' ')].join(' '));
            textoBusca.set(ev, t);
        }
        return t;
    }
    window.filtroExtraTimeline = function (ev) {
        if (estado.busca) {
            var alvo = textoDoEvento(ev);
            var termos = norm(estado.busca).split(/\s+/).filter(Boolean);
            for (var i = 0; i < termos.length; i++) if (alvo.indexOf(termos[i]) === -1) return false;
        }
        if (estado.soFav && !ehFav(ev)) return false;
        return true;
    };

    // ── preferências salvas ─────────────────────────────────
    function salvarPrefs() {
        gravarLS(CH_PREFS, {
            lugar: $('#lugarFilter').value, ano: $('#anoFilter').value, periodo: $('#periodoFilter').value,
            busca: estado.busca, soFav: estado.soFav
        });
    }
    function restaurarPrefs() {
        var p = lerLS(CH_PREFS, null);
        if (!p) return;
        $('#lugarFilter').value = p.lugar || '';
        $('#anoFilter').value = p.ano || '';
        var sel = $('#periodoFilter');
        sel.value = p.periodo || '';
        if (sel.value !== (p.periodo || '')) sel.value = '';
        estado.busca = p.busca || '';
        estado.soFav = !!p.soFav;
        $('#tlBusca').value = estado.busca;
    }
    function filtrosAtivos() {
        return !!($('#lugarFilter').value || $('#anoFilter').value || $('#periodoFilter').value || estado.busca || estado.soFav);
    }

    // ── chips + resumo ──────────────────────────────────────
    function construirChips() {
        var box = $('#tlChips');
        if (!box) return;
        var periodos = [];
        todosEventos.forEach(function (e) { if (e.periodoNome && periodos.indexOf(e.periodoNome) === -1) periodos.push(e.periodoNome); });
        box.innerHTML = '';
        function chip(rotulo, extra, cls) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'tl-chip' + (cls ? ' ' + cls : '');
            b.textContent = rotulo;
            b.setAttribute('aria-pressed', 'false');
            if (extra) b.dataset.periodo = extra;
            return b;
        }
        var todos = chip('Todos', '', ''); todos.dataset.todos = '1'; box.appendChild(todos);
        periodos.forEach(function (p) { box.appendChild(chip(p, p, '')); });
        var fav = chip('★ Favoritos', '', 'tl-chip-fav'); fav.dataset.fav = '1'; box.appendChild(fav);
        sincronizarChips();
    }
    function sincronizarChips() {
        var box = $('#tlChips');
        if (!box) return;
        var periodo = $('#periodoFilter').value;
        $$('.tl-chip', box).forEach(function (b) {
            var ativo;
            if (b.dataset.fav) {
                ativo = estado.soFav;
                var n = lerProg().fav.length;
                b.textContent = '★ Favoritos' + (n ? ' (' + n + ')' : '');
            } else if (b.dataset.todos) ativo = !periodo && !estado.soFav;
            else ativo = !estado.soFav && b.dataset.periodo === periodo;
            b.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        });
    }
    function atualizarResumo() {
        var el = $('#tlResumo');
        if (!el) return;
        // só aparece quando há filtro ativo (sem filtro seria "100 de 100", sem utilidade)
        if (!filtrosAtivos()) { el.innerHTML = ''; el.hidden = true; return; }
        var n = eventosFiltrados.length;
        el.hidden = false;
        el.innerHTML = '<span><b>' + n + '</b> evento' + (n === 1 ? ' encontrado' : 's encontrados') + '</span>';
    }

    // ── navegação até um evento ─────────────────────────────
    function garantirRenderizado(idx) {
        var guarda = 0;
        while (totalEventosCarregados <= idx && !todosEventosCarregados && guarda++ < 80) {
            currentPage++;
            renderTimeline();
        }
    }
    function itemDoEvento(globalId) {
        return document.querySelector('.timeline-item[data-global-id="' + String(globalId).replace(/"/g, '\\"') + '"]');
    }
    function irParaEvento(globalId, opcoes) {
        opcoes = opcoes || {};
        var idx = eventosFiltrados.findIndex(function (e) { return e.globalId === globalId; });
        if (idx === -1) {
            // o evento está escondido pelos filtros atuais: limpa e tenta de novo
            estado.busca = ''; estado.soFav = false; $('#tlBusca').value = '';
            $('#lugarFilter').value = ''; $('#anoFilter').value = ''; $('#periodoFilter').value = '';
            aplicarFiltros();
            idx = eventosFiltrados.findIndex(function (e) { return e.globalId === globalId; });
            if (idx === -1) return;
        }
        garantirRenderizado(idx);
        var el = itemDoEvento(globalId);
        if (!el) return;
        el.classList.add('visible');
        var comportamento = (opcoes.instante || reduzMovimento) ? 'auto' : 'smooth';
        el.scrollIntoView({ behavior: comportamento, block: 'center' });
        if (!opcoes.semDestaque) {
            el.classList.add('tl-alvo');
            setTimeout(function () { el.classList.remove('tl-alvo'); }, 2600);
        }
    }
    function irParaIndice(idx) {
        var ev = eventosFiltrados[idx];
        if (!ev) return;
        garantirRenderizado(idx);
        var el = itemDoEvento(ev.globalId);
        if (!el) return;
        el.classList.add('visible');
        var r = el.getBoundingClientRect();
        window.scrollTo(0, window.scrollY + r.top + r.height / 2 - window.innerHeight * 0.45);
    }

    // ── compartilhar ────────────────────────────────────────
    function linkDoEvento(ev) {
        var u = new URL(window.location.href);
        u.search = '?evento=' + encodeURIComponent(ev.nome);
        u.hash = '';
        return u.toString();
    }
    function compartilhar(ev) {
        var url = linkDoEvento(ev);
        var toqueEmCelular = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        if (navigator.share && toqueEmCelular) {
            navigator.share({ title: ev.nome + ' — Chronohistory', text: ev.nome + ' (' + ev.ano + ')', url: url }).catch(function () { });
            return;
        }
        function copiado() { avisar('Link do evento copiado!', 'sucesso'); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(copiado, function () { copiarAntigo(url, copiado); });
        } else copiarAntigo(url, copiado);
    }
    function copiarAntigo(texto, ok) {
        var t = document.createElement('textarea');
        t.value = texto; t.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); ok(); } catch (_) { avisar('Não foi possível copiar. Link: ' + texto, 'aviso'); }
        document.body.removeChild(t);
    }
    function eventoPorTermo(termo) {
        var n = norm(termo);
        if (!n) return null;
        return todosEventos.find(function (e) { return e.globalId === termo || norm(e.nome) === n; }) ||
            todosEventos.find(function (e) { return norm(e.nome).indexOf(n) !== -1; }) || null;
    }

    // ── botões extras nos cards ─────────────────────────────
    function preencherAcoesDosCards() {
        $$('.tl-acoes-extra:empty').forEach(function (slot) {
            var gid = slot.getAttribute('data-extras');
            var ev = todosEventos.find(function (e) { return e.globalId === gid; });
            if (!ev) return;
            var fav = '<button type="button" class="tl-icone-btn" data-x="fav" aria-pressed="' + ehFav(ev) + '" aria-label="Favoritar" title="Favoritar">' + ICONES.estrela + '</button>';
            var link = '<button type="button" class="tl-icone-btn" data-x="link" aria-label="Copiar link do evento" title="Copiar link do evento">' + ICONES.link + '</button>';
            var gal = (logado() && indiceGaleria[norm(ev.nome)])
                ? '<button type="button" class="tl-icone-btn" data-x="galeria" aria-label="Ver na galeria" title="Ver na galeria">' + ICONES.galeria + '</button>' : '';
            slot.innerHTML = fav + link + gal;
        });
    }
    function aoClicarNoTimeline(e) {
        var b = e.target.closest('[data-x]');
        if (!b) return;
        var gid = b.closest('.tl-acoes-extra').getAttribute('data-extras');
        var ev = todosEventos.find(function (x) { return x.globalId === gid; });
        if (!ev) return;
        var acao = b.getAttribute('data-x');
        if (acao === 'fav') {
            var agora = alternarFav(ev);
            b.setAttribute('aria-pressed', agora ? 'true' : 'false');
            avisar(agora ? 'Evento salvo nos favoritos.' : 'Removido dos favoritos.', agora ? 'sucesso' : 'info');
            sincronizarChips();
            if (estado.soFav) aplicarFiltros();
        } else if (acao === 'link') compartilhar(ev);
        else if (acao === 'galeria') window.location.href = 'galeria.html?evento=' + encodeURIComponent(ev.nome);
    }

    // ── prévia ao passar o mouse ────────────────────────────
    function ligarPrevia() {
        if (!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
        var peek = document.createElement('div');
        peek.className = 'tl-peek';
        peek.innerHTML = '<img alt="" /><span></span>';
        document.body.appendChild(peek);
        var img = $('img', peek), leg = $('span', peek), atual = null;
        var cont = $('#timelineItems');
        function mover(e) {
            var x = e.clientX + 18, y = e.clientY + 14;
            if (x + 230 > window.innerWidth) x = e.clientX - 238;
            if (y + 190 > window.innerHeight) y = e.clientY - 196;
            peek.style.left = x + 'px'; peek.style.top = y + 'px';
        }
        cont.addEventListener('mouseover', function (e) {
            var card = e.target.closest('.timeline-card');
            if (!card || card === atual) return;
            var item = card.closest('.timeline-item');
            var ev = item && todosEventos.find(function (x) { return x.globalId === item.getAttribute('data-global-id'); });
            var src = ev && indiceGaleria[norm(ev.nome)];
            if (!src) { atual = null; peek.classList.remove('tl-peek-on'); return; }
            atual = card;
            if (img.getAttribute('src') !== src) img.src = src;
            leg.textContent = ev.nome;
            mover(e);
            peek.classList.add('tl-peek-on');
        });
        cont.addEventListener('mousemove', function (e) { if (atual) mover(e); });
        cont.addEventListener('mouseout', function (e) {
            if (atual && !(e.relatedTarget && atual.contains(e.relatedTarget))) { atual = null; peek.classList.remove('tl-peek-on'); }
        });
        window.addEventListener('scroll', function () { atual = null; peek.classList.remove('tl-peek-on'); }, { passive: true });
    }

    // ── barra de épocas (régua) ─────────────────────────────
    var barra, regua, segs, polegar, dica;
    function montarBarra() {
        barra = document.createElement('div');
        barra.className = 'tl-barra';
        barra.id = 'tlBarra';
        barra.setAttribute('role', 'region');
        barra.setAttribute('aria-label', 'Navegação pela linha do tempo');
        barra.innerHTML =
            '<div class="tl-barra-topo">' +
            '<div class="tl-barra-atual"><span class="tl-barra-era" id="tlEra">Linha do tempo</span><span class="tl-barra-ano" id="tlAno">—</span></div>' +
            '<div class="tl-barra-btns">' +
            '<button type="button" class="tl-barra-btn" id="tlBtnMapa" aria-pressed="false" title="Mapa que acompanha a rolagem">' + ICONES.mapa + '<span>Mapa</span></button>' +
            '<button type="button" class="tl-barra-btn" id="tlBtnTopo" aria-label="Voltar ao topo" title="Voltar ao topo">' + ICONES.topo + '</button>' +
            '</div></div>' +
            '<div class="tl-regua" id="tlRegua" role="slider" tabindex="0" aria-label="Posição na linha do tempo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
            '<div class="tl-regua-segs" id="tlSegs"></div><div class="tl-regua-polegar" id="tlPolegar"></div><div class="tl-regua-dica" id="tlDica"></div></div>';
        document.body.appendChild(barra);
        regua = $('#tlRegua'); segs = $('#tlSegs'); polegar = $('#tlPolegar'); dica = $('#tlDica');

        $('#tlBtnTopo').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduzMovimento ? 'auto' : 'smooth' }); });
        $('#tlBtnMapa').addEventListener('click', alternarDock);

        function posicaoParaIndice(clientX) {
            var r = regua.getBoundingClientRect();
            var f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
            return { f: f, idx: Math.round(f * Math.max(0, eventosFiltrados.length - 1)) };
        }
        function mostrarDica(clientX) {
            var p = posicaoParaIndice(clientX), ev = eventosFiltrados[p.idx];
            if (!ev) return;
            dica.textContent = ev.ano + ' · ' + ev.nome;
            var r = regua.getBoundingClientRect();
            var x = Math.min(r.width - 90, Math.max(90, p.f * r.width));
            dica.style.left = x + 'px';
        }
        var pendente = null;
        function aplicarArrasto() { if (pendente != null) { irParaIndice(pendente); pendente = null; } }
        regua.addEventListener('pointerdown', function (e) {
            if (!eventosFiltrados.length) return;
            arrastando = true;
            regua.classList.add('tl-arrastando');
            regua.setPointerCapture(e.pointerId);
            pendente = posicaoParaIndice(e.clientX).idx; mostrarDica(e.clientX);
            requestAnimationFrame(aplicarArrasto);
        });
        regua.addEventListener('pointermove', function (e) {
            if (arrastando) {
                pendente = posicaoParaIndice(e.clientX).idx;
                requestAnimationFrame(aplicarArrasto);
            }
            mostrarDica(e.clientX);
        });
        function soltar() { arrastando = false; regua.classList.remove('tl-arrastando'); atualizarPosicao(); }
        regua.addEventListener('pointerup', soltar);
        regua.addEventListener('pointercancel', soltar);
        regua.addEventListener('keydown', function (e) {
            var i = mapaIdx.has(eventoAtualId) ? mapaIdx.get(eventoAtualId) : 0, n = eventosFiltrados.length;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') i = Math.min(n - 1, i + 1);
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') i = Math.max(0, i - 1);
            else if (e.key === 'Home') i = 0;
            else if (e.key === 'End') i = n - 1;
            else return;
            e.preventDefault();
            irParaIndice(i);
        });

        // mostra a barra só enquanto a linha do tempo está na tela
        var cont = $('#timelineContainer');
        if ('IntersectionObserver' in window && cont) {
            new IntersectionObserver(function (es) {
                timelineVisivel = es[0].isIntersecting;
                atualizarVisibilidadeBarra();
                if (!timelineVisivel) fecharDock();
            }, { threshold: 0 }).observe(cont);
        }
    }
    function atualizarVisibilidadeBarra() {
        if (barra) barra.classList.toggle('tl-barra-on', timelineVisivel && eventosFiltrados.length > 0);
    }
    function reconstruirSegmentos() {
        mapaIdx = new Map();
        eventosFiltrados.forEach(function (e, i) { mapaIdx.set(e.globalId, i); });
        segs.innerHTML = '';
        var n = eventosFiltrados.length;
        if (!n) return;
        var grupos = [];
        eventosFiltrados.forEach(function (e) {
            var g = grupos[grupos.length - 1];
            if (g && g.nome === e.periodoNome) g.n++; else grupos.push({ nome: e.periodoNome, n: 1 });
        });
        grupos.forEach(function (g) {
            var s = document.createElement('div');
            s.className = 'tl-seg';
            s.style.width = (g.n / n * 100) + '%';
            s.dataset.periodo = g.nome;
            s.title = g.nome + ' · ' + g.n + ' evento' + (g.n > 1 ? 's' : '');
            segs.appendChild(s);
        });
    }
    function atualizarPosicao() {
        var n = eventosFiltrados.length;
        if (!n || !barra) return;
        var ev = eventosFiltrados.find(function (e) { return e.globalId === eventoAtualId; }) || eventosFiltrados[0];
        var i = mapaIdx.has(ev.globalId) ? mapaIdx.get(ev.globalId) : 0;
        var f = n > 1 ? i / (n - 1) : 0;
        polegar.style.left = (f * 100) + '%';
        regua.setAttribute('aria-valuenow', Math.round(f * 100));
        regua.setAttribute('aria-valuetext', ev.nome + ', ' + ev.ano);
        $('#tlEra').textContent = ev.periodoNome || 'Linha do tempo';
        $('#tlAno').textContent = ev.ano;
        $$('.tl-seg', segs).forEach(function (s) { s.classList.toggle('tl-seg-ativo', s.dataset.periodo === ev.periodoNome); });
    }
    function detectarEventoAtual() {
        var itens = $$('#timelineItems .timeline-item[data-global-id]');
        if (!itens.length) return;
        var meio = window.innerHeight * 0.45, melhor = null, dist = Infinity;
        for (var k = 0; k < itens.length; k++) {
            var r = itens[k].getBoundingClientRect();
            var d = Math.abs(r.top + r.height / 2 - meio);
            if (d < dist) { dist = d; melhor = itens[k]; }
        }
        if (!melhor) return;
        var gid = melhor.getAttribute('data-global-id');
        if (gid !== eventoAtualId) {
            var ant = itemDoEvento(eventoAtualId);
            if (ant) ant.classList.remove('tl-ativo');
            eventoAtualId = gid;
            melhor.classList.add('tl-ativo');
            atualizarPosicao();
            agendarMapa();
        }
    }
    var rafScroll = false;
    function aoRolar() {
        if (rafScroll) return;
        rafScroll = true;
        requestAnimationFrame(function () { rafScroll = false; detectarEventoAtual(); });
    }

    // ── mapa acoplado ───────────────────────────────────────
    var dock = { el: null, mapa: null, camada: null, pinos: new Map(), aberto: false, carregando: false, timer: null, fila: 0, geo: lerLS(CH_GEO, {}) };
    function montarDock() {
        var d = document.createElement('aside');
        d.className = 'tl-dock';
        d.id = 'tlDock';
        d.setAttribute('aria-label', 'Mapa do evento atual');
        d.innerHTML =
            '<div class="tl-dock-cab"><strong id="tlDockTitulo">Mapa</strong><span id="tlDockLugar"></span>' +
            '<button type="button" class="tl-dock-fechar" id="tlDockFechar" aria-label="Fechar mapa">×</button></div>' +
            '<div style="position:relative"><div id="tlDockMapa"></div><div class="tl-dock-aviso" id="tlDockAviso" hidden></div></div>';
        document.body.appendChild(d);
        dock.el = d;
        $('#tlDockFechar').addEventListener('click', fecharDock);
    }
    function coordenadaDoEvento(ev) {
        var chave = norm(ev.lugar);
        if (dock.geo[chave] !== undefined) return dock.geo[chave];          // vem do geocodificador (cache) ou null
        var c = typeof coordenadasLocais === 'function' ? coordenadasLocais(ev.lugar) : null;
        return c || undefined;                                                // undefined = ainda desconhecido
    }
    function alternarDock() { dock.aberto ? fecharDock() : abrirDock(); }
    function fecharDock() {
        dock.aberto = false;
        if (dock.el) dock.el.classList.remove('tl-dock-on');
        var b = $('#tlBtnMapa'); if (b) b.setAttribute('aria-pressed', 'false');
    }
    function abrirDock() {
        if (dock.carregando) return;
        dock.aberto = true;
        dock.el.classList.add('tl-dock-on');
        $('#tlBtnMapa').setAttribute('aria-pressed', 'true');
        dock.carregando = true;
        carregarLeaflet().then(function () {
            dock.carregando = false;
            if (!dock.aberto) return;
            iniciarMapa();
            marcarPinos();
            sincronizarMapa(true);
        }).catch(function () {
            dock.carregando = false;
            fecharDock();
            avisar('Não foi possível carregar o mapa agora. Verifique sua conexão.', 'erro');
        });
    }
    function iniciarMapa() {
        if (dock.mapa) { setTimeout(function () { dock.mapa.invalidateSize(); }, 250); return; }
        dock.mapa = L.map('tlDockMapa', { zoomControl: true, worldCopyJump: true, attributionControl: false }).setView([25, 10], 2);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }).addTo(dock.mapa);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }).addTo(dock.mapa);
        dock.camada = L.layerGroup().addTo(dock.mapa);
        setTimeout(function () { dock.mapa.invalidateSize(); }, 300);
    }
    function marcarPinos() {
        if (!dock.mapa) return;
        dock.camada.clearLayers();
        dock.pinos.clear();
        eventosFiltrados.forEach(function (ev) {
            var c = coordenadaDoEvento(ev);
            if (!c) return;
            adicionarPino(ev, c);
        });
    }
    function adicionarPino(ev, c) {
        if (dock.pinos.has(ev.globalId)) return;
        var icone = L.divIcon({ className: 'tl-pin', html: '<span class="tl-pin-ponto"></span>', iconSize: [12, 12], iconAnchor: [6, 6] });
        var m = L.marker([c.lat, c.lng], { icon: icone, keyboard: false, riseOnHover: true });
        m.bindTooltip(esc(ev.nome) + ' · ' + esc(ev.ano), { direction: 'top', offset: [0, -6] });
        m.on('click', function () { irParaEvento(ev.globalId); });
        dock.camada.addLayer(m);
        dock.pinos.set(ev.globalId, m);
    }
    function agendarMapa() {
        if (!dock.aberto || !dock.mapa) return;
        clearTimeout(dock.timer);
        dock.timer = setTimeout(function () { sincronizarMapa(false); }, 380);
    }
    function aviso(texto) {
        var a = $('#tlDockAviso');
        if (!a) return;
        if (texto) { a.textContent = texto; a.hidden = false; } else a.hidden = true;
    }
    function sincronizarMapa(primeira) {
        if (!dock.mapa) return;
        var ev = eventosFiltrados.find(function (e) { return e.globalId === eventoAtualId; }) || eventosFiltrados[0];
        if (!ev) return;
        $('#tlDockTitulo').textContent = ev.nome;
        $('#tlDockLugar').textContent = ev.ano;
        var c = coordenadaDoEvento(ev);
        if (c) {
            aviso('');
            destacarPino(ev, c);
        } else if (c === null) {
            aviso('Sem ponto único no mapa: ' + ev.lugar);
        } else {
            aviso('Procurando "' + ev.lugar + '"…');
            geocodificar(ev);
        }
    }
    function destacarPino(ev, c) {
        dock.pinos.forEach(function (m) { var el = m.getElement(); if (el) el.classList.remove('tl-pin-ativo'); });
        adicionarPino(ev, c);
        var m = dock.pinos.get(ev.globalId);
        if (m) { var el = m.getElement(); if (el) el.classList.add('tl-pin-ativo'); m.setZIndexOffset(1000); }
        var zoom = Math.max(4, Math.min(5, dock.mapa.getZoom() || 4));
        if (reduzMovimento) dock.mapa.setView([c.lat, c.lng], zoom);
        else dock.mapa.flyTo([c.lat, c.lng], zoom, { duration: 1.1 });
    }
    // Nominatim pede no máximo 1 consulta por segundo: uma fila simples, e o
    // resultado (inclusive "não achei") fica guardado no navegador.
    function geocodificar(ev) {
        var chave = norm(ev.lugar);
        var termos = typeof obterTermosBusca === 'function' ? obterTermosBusca(ev.lugar) : [];
        if (!termos.length) { dock.geo[chave] = null; gravarLS(CH_GEO, dock.geo); sincronizarMapa(false); return; }
        var espera = Math.max(0, dock.fila - Date.now());
        dock.fila = Date.now() + espera + 1100;
        setTimeout(function () {
            if (!dock.aberto) return;
            tentarTermo(termos, 0, chave, ev);
        }, espera);
    }
    function tentarTermo(termos, i, chave, ev) {
        if (i >= termos.length) { dock.geo[chave] = null; gravarLS(CH_GEO, dock.geo); if (eventoAtualId === ev.globalId) sincronizarMapa(false); return; }
        fetch('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(termos[i]) + '&format=json&limit=1&accept-language=pt')
            .then(function (r) { return r.json(); })
            .then(function (d) {
                if (d && d.length) {
                    dock.geo[chave] = { lat: parseFloat(d[0].lat), lng: parseFloat(d[0].lon) };
                    gravarLS(CH_GEO, dock.geo);
                    if (eventoAtualId === ev.globalId) sincronizarMapa(false);
                } else tentarTermo(termos, i + 1, chave, ev);
            })
            .catch(function () { tentarTermo(termos, i + 1, chave, ev); });
    }

    // ── "Saber mais": extras + explicação simples ───────────
    // As explicações foram geradas UMA vez (backend: gerar_explicacoes.py) e ficam em
    // explicacoes.json — nenhuma chamada à IA acontece enquanto você usa o site.
    var explicacoes = null, explicacoesPromessa = null;
    function carregarExplicacoes() {
        if (!explicacoesPromessa) {
            explicacoesPromessa = fetch('explicacoes.json')
                .then(function (r) { return r.ok ? r.json() : {}; })
                .catch(function () { return {}; })
                .then(function (d) { explicacoes = d || {}; return explicacoes; });
        }
        return explicacoesPromessa;
    }
    function aoAbrirSaberMais(ev) {
        var topo = $('#modalContent .modal-header-info');
        if (!topo) return;
        var extra = document.createElement('div');
        extra.className = 'tl-modal-extras';
        extra.innerHTML =
            '<button type="button" class="action-btn-mapa" data-m="link">Copiar link</button>' +
            (logado() && indiceGaleria[norm(ev.nome)] ? '<button type="button" class="action-btn-mapa" data-m="galeria">Ver na galeria</button>' : '');
        var caixa = document.createElement('div');
        caixa.className = 'tl-explica';
        caixa.hidden = true;
        topo.insertAdjacentElement('afterend', caixa);
        topo.insertAdjacentElement('afterend', extra);
        extra.addEventListener('click', function (e) {
            var b = e.target.closest('[data-m]');
            if (!b) return;
            var m = b.getAttribute('data-m');
            if (m === 'link') compartilhar(ev);
            else if (m === 'galeria') window.location.href = 'galeria.html?evento=' + encodeURIComponent(ev.nome);
            else if (m === 'ia') alternarExplicacao(ev, b, caixa);
        });
        // o botão só aparece quando existe explicação pronta para este evento
        carregarExplicacoes().then(function (todas) {
            if (!todas[norm(ev.nome)] || !extra.isConnected) return;
            var botao = document.createElement('button');
            botao.type = 'button';
            botao.className = 'action-btn-saber';
            botao.setAttribute('data-m', 'ia');
            botao.textContent = '✨ Explicar de forma simples';
            extra.insertBefore(botao, extra.firstChild);
        });
    }
    function alternarExplicacao(ev, botao, caixa) {
        if (!caixa.hidden) { caixa.hidden = true; botao.textContent = '✨ Explicar de forma simples'; return; }
        caixa.textContent = explicacoes[norm(ev.nome)] || '';
        var s = document.createElement('small');
        s.textContent = 'Resumo gerado por IA a partir do texto do evento — confira nas fontes antes de citar.';
        caixa.appendChild(s);
        caixa.hidden = false;
        botao.textContent = 'Ocultar explicação';
    }

    // ── ciclo de vida ───────────────────────────────────────
    function aoRenderizar() {
        if (!estado.iniciado) return;
        preencherAcoesDosCards();
        sincronizarChips();
        atualizarResumo();
        if (arrayVisto !== eventosFiltrados) {
            arrayVisto = eventosFiltrados;
            reconstruirSegmentos();
            eventoAtualId = null;
            if (dock.mapa) marcarPinos();
        }
        atualizarVisibilidadeBarra();
        if (currentPage === 1) salvarPrefs();
        detectarEventoAtual();
        atualizarPosicao();
        if (alvoLink) {
            var termo = alvoLink; alvoLink = null;
            var ev = eventoPorTermo(termo);
            if (ev) setTimeout(function () { irParaEvento(ev.globalId, { instante: false }); }, 350);
            else avisar('Não encontramos esse evento na linha do tempo.', 'aviso');
        }
    }
    function aoEstarPronto() {
        // link compartilhado: ?evento=Nome (ou #evento=Nome)
        var params = new URLSearchParams(window.location.search);
        var alvo = params.get('evento');
        if (!alvo && /^#evento=/.test(window.location.hash)) alvo = decodeURIComponent(window.location.hash.slice(8));
        if (alvo) alvoLink = alvo;
        else if (params.get('favoritos')) { estado.soFav = true; }   // vindo de "Ver favoritos" nas configurações
        else restaurarPrefs();
        construirChips();
        estado.iniciado = true;
        sincronizarFavoritos();
    }
    function indexarGaleria() {
        fetch('assets/galeria/indice.json').then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
            indiceGaleria = d || {};
            $$('.tl-acoes-extra').forEach(function (s) { s.innerHTML = ''; });
            preencherAcoesDosCards();
        }).catch(function () { });
    }

    document.addEventListener('DOMContentLoaded', function () {
        montarBarra();
        montarDock();
        ligarPrevia();
        indexarGaleria();

        var busca = $('#tlBusca'), tmr = null;
        busca.addEventListener('input', function () {
            clearTimeout(tmr);
            tmr = setTimeout(function () { estado.busca = busca.value.trim(); aplicarFiltros(); }, 220);
        });
        $('#tlChips').addEventListener('click', function (e) {
            var b = e.target.closest('.tl-chip');
            if (!b) return;
            if (b.dataset.fav) { estado.soFav = !estado.soFav; if (estado.soFav) $('#periodoFilter').value = ''; }
            else { estado.soFav = false; $('#periodoFilter').value = b.dataset.todos ? '' : b.dataset.periodo; }
            aplicarFiltros();
        });
        $('#periodoFilter').addEventListener('change', sincronizarChips);
        // o clique de "Limpar filtros" do próprio script.js limpa os campos; aqui só zeramos o que é nosso
        $('#limparFiltros').addEventListener('click', function () { estado.busca = ''; estado.soFav = false; busca.value = ''; });
        $('#timelineItems').addEventListener('click', aoClicarNoTimeline);
        window.addEventListener('scroll', aoRolar, { passive: true });
        window.addEventListener('resize', aoRolar, { passive: true });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharDock(); });
    });
    document.addEventListener('timeline:pronto', aoEstarPronto);
    document.addEventListener('timeline:renderizado', aoRenderizar);
    document.addEventListener('timeline:saber-mais', function (e) { aoAbrirSaberMais(e.detail); });
})();
