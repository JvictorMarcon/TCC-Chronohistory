/* ============================================================
   CHRONOHISTORY — GALERIA: recursos extras
   Carregado depois de js/galeria.js (usa as variáveis e funções dele:
   todosEventos, eventosFiltrados, renderGaleria, abrirDetalhe, abrirZoom...).

   • Filtro por tema (classificação por palavras-chave) + modo Mosaico
   • Setas, teclado e deslizar para trocar de imagem (modal e zoom)
   • Zoom com roda do mouse, arrastar e pinça
   • "Ver na linha do tempo" e "Copiar link" de cada imagem
   • Quiz "que época é essa?"
   • Modo apresentação (tela cheia, automático, som ambiente opcional)
   • Preferências salvas neste navegador
   ============================================================ */
(function () {
    'use strict';

    var CH_PREFS = 'chronohistory_gal_prefs_v1';
    var CH_QUIZ = 'chronohistory_gal_quiz_v1';

    function $(s, r) { return (r || document).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
    function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
    function esc(t) { return typeof escapeHtml === 'function' ? escapeHtml(t) : String(t == null ? '' : t); }
    function lerLS(k, p) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? p : v; } catch (_) { return p; } }
    function gravarLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sem espaço */ } }
    function avisar(m, t) { if (window.toast && window.toast[t || 'info']) window.toast[t || 'info'](m); }
    // vale o pedido do sistema OU a opção "Reduzir animações" do painel de configurações
    function queroMenosMovimento() {
        return (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
            document.documentElement.hasAttribute('data-reduzir-movimento');
    }
    var reduzMovimento = queroMenosMovimento();
    document.addEventListener('chronohistory:prefs', function () { reduzMovimento = queroMenosMovimento(); });
    var modoAtivo = null; // 'quiz' | 'apres' | null

    // ── temas (classificação aproximada por palavras-chave) ──
    var TEMAS = [
        { id: 'politica', nome: 'Política e sociedade', re: /democracia|republica|monarqu|imperio|revolucao|constituic|direitos|independencia|governo|estado|senado|feudal|federac|tratado|politic|cidadania|reino|dinastia|codigo|\blei\b|\bleis\b/ },
        { id: 'ciencia', nome: 'Ciência e tecnologia', re: /cienc|cientifi|tecnolog|invenc|imprensa|industrial|maquina|vapor|eletric|computador|internet|medicin|vacina|astronom|fisica|darwin|evoluc|ferramenta|fogo|metalurg|roda|escrita|agricultura|domestic|descoberta/ },
        { id: 'arte', nome: 'Arte e cultura', re: /\barte\b|artist|renascimento|pintura|escultur|literatur|teatro|musica|arquitet|piramide|monument|poesia|catedral|gotic|barroc|cultural|ceramica|cultura/ },
        { id: 'religiao', nome: 'Religião e filosofia', re: /religi|igreja|crist|islam|budis|hindu|reforma|papa|monote|templo|filosof|iluminismo|teologi|sagrad/ },
        { id: 'exploracao', nome: 'Exploração e comércio', re: /navegac|descobrimento|explorac|viagem|expedic|colombo|rota|comerc|migrac|povoamento|colonizac|colonias|conquista/ },
        { id: 'conflitos', nome: 'Guerras e conflitos', re: /guerra|batalha|conflito|conquista|invas|cruzada|cerco|nuclear|bomba|genocid|holocausto|escravi|muro de berlim|revolta|exercito|armas|militar/ }
    ];
    var cacheTemas = new WeakMap();
    function temasDe(ev) {
        var t = cacheTemas.get(ev);
        if (!t) {
            var texto = norm([ev.nome, ev.oque_aconteceu, ev.oque_mudou].join(' '));
            t = TEMAS.filter(function (x) { return x.re.test(texto); }).map(function (x) { return x.id; });
            cacheTemas.set(ev, t);
        }
        return t;
    }
    window.gxTemaConfere = function (ev, tema) { return !tema || tema === 'todos' || temasDe(ev).indexOf(tema) !== -1; };

    var assinaturaTemas = '';
    function construirTemas() {
        var box = $('#gxTemas');
        if (!box) return;
        var assinatura = todosEventos.length + '|' + (todosEventos[0] ? todosEventos[0].globalId : '');
        if (assinatura !== assinaturaTemas) {
            assinaturaTemas = assinatura;
            var html = '<button type="button" class="filtro-btn" data-tema="todos" aria-pressed="false">Todos</button>';
            TEMAS.forEach(function (t) {
                var n = todosEventos.filter(function (e) { return temasDe(e).indexOf(t.id) !== -1; }).length;
                if (n) html += '<button type="button" class="filtro-btn" data-tema="' + t.id + '" aria-pressed="false">' + t.nome + '<span class="gx-n">' + n + '</span></button>';
            });
            box.innerHTML = html;
        }
        sincronizarBotoes();
    }
    function sincronizarBotoes() {
        $$('#gxTemas .filtro-btn').forEach(function (b) {
            var on = b.getAttribute('data-tema') === temaAtual;
            b.classList.toggle('filtro-ativo', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        $$('.galeria-filtros .filtro-btn[data-filtro]').forEach(function (b) {
            var on = b.getAttribute('data-filtro') === filtroAtual;
            b.classList.toggle('filtro-ativo', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        $$('.gx-vista .filtro-btn').forEach(function (b) {
            var on = b.getAttribute('data-vista') === vistaAtual;
            b.classList.toggle('filtro-ativo', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }
    function salvarPrefs() { gravarLS(CH_PREFS, { periodo: filtroAtual, tema: temaAtual, vista: vistaAtual }); }

    // ── navegação entre imagens ─────────────────────────────
    function listaAtual() {
        return (galeriaEventoAtivo && eventosFiltrados.indexOf(galeriaEventoAtivo) === -1) ? todosEventos : eventosFiltrados;
    }
    function navegar(delta) {
        var lista = listaAtual();
        if (!galeriaEventoAtivo || lista.length < 2) return;
        var i = lista.indexOf(galeriaEventoAtivo);
        var prox = lista[(i + delta + lista.length) % lista.length];
        var zoomAberto = !$('#zoomModal').classList.contains('hidden');
        abrirDetalhe(prox.globalId);
        var c = $('.modal-galeria-container'); if (c) c.scrollTop = 0;
        if (zoomAberto) abrirZoom($('#modalImagem').src, prox.nome);
    }
    function aoAbrirDetalhe(ev) {
        var lista = listaAtual();
        var i = lista.indexOf(ev);
        var n = lista.length;
        $('#gxContador').textContent = (i + 1) + ' / ' + n;
        var mostrar = n > 1 ? '' : 'none';
        $('#gxAnterior').style.display = mostrar;
        $('#gxProximo').style.display = mostrar;
        // pré-carrega as vizinhas para a troca ser instantânea
        [lista[(i + 1) % n], lista[(i - 1 + n) % n]].forEach(function (v) { if (v && v.imagem) { var im = new Image(); im.src = v.imagem; } });
    }
    function legendaDoZoom() {
        var ev = galeriaEventoAtivo;
        if (!ev) return;
        var lista = listaAtual();
        $('#gxZoomLegenda').innerHTML = '<strong>' + esc(ev.nome) + '</strong><span>' + esc(ev.ano) + ' · ' + esc(ev.lugar) + ' · ' + (lista.indexOf(ev) + 1) + '/' + lista.length + '</span>';
        var m = lista.length > 1 ? '' : 'none';
        $('#gxZoomAnterior').style.display = m;
        $('#gxZoomProximo').style.display = m;
    }

    // ── zoom: roda, arrastar, pinça, clique ─────────────────
    var Z = { s: 1, x: 0, y: 0 };
    var zImg, zModal, ponteiros = new Map(), arrasto = null, pinca = null, moveu = false;
    function aplicarZoom(animar) {
        zImg.style.transition = animar ? 'transform 0.22s ease' : 'none';
        zImg.style.transform = Z.s === 1 && !Z.x && !Z.y ? '' : 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.s + ')';
        zImg.classList.toggle('gx-ampliada', Z.s > 1);
    }
    function resetarZoom() { Z.s = 1; Z.x = 0; Z.y = 0; if (zImg) { zImg.style.transform = ''; zImg.classList.remove('gx-ampliada', 'gx-arrastando'); } }
    function zoomEm(novoS, clientX, clientY, animar) {
        novoS = Math.min(5, Math.max(1, novoS));
        var r = zImg.getBoundingClientRect();
        // ponto do cursor relativo ao centro da imagem (já com a escala atual)
        var px = clientX - (r.left + r.width / 2), py = clientY - (r.top + r.height / 2);
        var k = novoS / Z.s;
        Z.x = Z.x + px - px * k;
        Z.y = Z.y + py - py * k;
        Z.s = novoS;
        if (Z.s === 1) { Z.x = 0; Z.y = 0; }
        aplicarZoom(animar);
    }
    function ligarZoom() {
        zImg = $('#zoomImagem'); zModal = $('#zoomModal');
        zImg.addEventListener('wheel', function (e) {
            e.preventDefault();
            zoomEm(Z.s * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX, e.clientY, false);
        }, { passive: false });
        zImg.addEventListener('pointerdown', function (e) {
            zImg.setPointerCapture(e.pointerId);
            ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
            moveu = false;
            if (ponteiros.size === 2) {
                var p = Array.from(ponteiros.values());
                pinca = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), s: Z.s };
                arrasto = null;
            } else if (Z.s > 1) {
                arrasto = { x: e.clientX, y: e.clientY, ox: Z.x, oy: Z.y };
                zImg.classList.add('gx-arrastando');
            }
        });
        zImg.addEventListener('pointermove', function (e) {
            if (!ponteiros.has(e.pointerId)) return;
            ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinca && ponteiros.size === 2) {
                var p = Array.from(ponteiros.values());
                var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
                zoomEm(pinca.s * d / pinca.d, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2, false);
                moveu = true;
            } else if (arrasto) {
                var dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
                if (Math.abs(dx) + Math.abs(dy) > 4) moveu = true;
                Z.x = arrasto.ox + dx; Z.y = arrasto.oy + dy;
                aplicarZoom(false);
            }
        });
        function soltou(e) {
            ponteiros.delete(e.pointerId);
            if (ponteiros.size < 2) pinca = null;
            if (!ponteiros.size) { arrasto = null; zImg.classList.remove('gx-arrastando'); }
        }
        zImg.addEventListener('pointerup', function (e) {
            var eraToque = !moveu && !pinca;
            soltou(e);
            if (eraToque) { // clique simples: alterna 1x ↔ 2,4x no ponto clicado
                if (Z.s > 1) { Z.s = 1; Z.x = 0; Z.y = 0; aplicarZoom(true); } else zoomEm(2.4, e.clientX, e.clientY, true);
            }
        });
        zImg.addEventListener('pointercancel', soltou);
        // deslizar (touch) com a imagem sem ampliar → troca de imagem
        var tx = null;
        zModal.addEventListener('touchstart', function (e) { tx = (e.touches.length === 1 && Z.s === 1) ? e.touches[0].clientX : null; }, { passive: true });
        zModal.addEventListener('touchend', function (e) {
            if (tx == null || Z.s !== 1) return;
            var dx = e.changedTouches[0].clientX - tx;
            if (Math.abs(dx) > 70) navegar(dx < 0 ? 1 : -1);
            tx = null;
        }, { passive: true });
    }

    // ── compartilhar / linha do tempo ───────────────────────
    function copiarLink() {
        if (!galeriaEventoAtivo) return;
        var u = new URL(window.location.href);
        u.search = '?evento=' + encodeURIComponent(galeriaEventoAtivo.nome); u.hash = '';
        var url = u.toString();
        function ok() { avisar('Link da imagem copiado!', 'sucesso'); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(ok, function () { avisar('Não foi possível copiar. Link: ' + url, 'aviso'); });
        } else avisar('Seu navegador não permite copiar automaticamente. Link: ' + url, 'aviso');
    }

    // ── quiz ────────────────────────────────────────────────
    var ERAS = [
        { id: 'pre-historia', nome: 'Pré-História' }, { id: 'idade-antiga', nome: 'Idade Antiga' },
        { id: 'idade-media', nome: 'Idade Média' }, { id: 'idade-moderna', nome: 'Idade Moderna' },
        { id: 'idade-contemporanea', nome: 'Idade Contemporânea' }
    ];
    function eraDe(ev) {
        for (var i = 0; i < ERAS.length; i++) if (matchFiltro(ev, ERAS[i].id)) return ERAS[i].id;
        return null;
    }
    var quizEl, Q = null;
    function montarQuiz() {
        quizEl = document.createElement('div');
        quizEl.className = 'gx-overlay';
        quizEl.setAttribute('role', 'dialog');
        quizEl.setAttribute('aria-modal', 'true');
        quizEl.setAttribute('aria-label', 'Quiz: que época é essa?');
        quizEl.innerHTML = '<div class="gx-quiz-caixa"><button type="button" class="gx-fechar" id="gxQuizFechar" aria-label="Fechar quiz">×</button><div id="gxQuizCorpo"></div></div>';
        document.body.appendChild(quizEl);
        $('#gxQuizFechar').addEventListener('click', fecharQuiz);
        quizEl.addEventListener('click', function (e) { if (e.target === quizEl) fecharQuiz(); });
    }
    function embaralhar(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function abrirQuiz() {
        var pool = todosEventos.filter(function (e) { return e.imagem && eraDe(e); });
        if (pool.length < 4) { avisar('Ainda há poucas imagens para montar o quiz.', 'aviso'); return; }
        Q = { fila: embaralhar(pool).slice(0, 10), i: 0, acertos: 0, respondeu: false };
        modoAtivo = 'quiz';
        quizEl.classList.add('gx-on');
        document.body.style.overflow = 'hidden';
        rodadaQuiz();
    }
    function fecharQuiz() {
        quizEl.classList.remove('gx-on');
        document.body.style.overflow = '';
        modoAtivo = null; Q = null;
    }
    function rodadaQuiz() {
        var ev = Q.fila[Q.i];
        Q.respondeu = false;
        $('#gxQuizCorpo').innerHTML =
            '<div class="gx-quiz-topo"><span>Pergunta ' + (Q.i + 1) + ' de ' + Q.fila.length + '</span><span>' + Q.acertos + ' acerto' + (Q.acertos === 1 ? '' : 's') + '</span></div>' +
            '<div class="gx-quiz-img"><img alt="Imagem histórica sem legenda" src="' + esc(ev.imagem) + '"></div>' +
            '<p class="gx-quiz-pergunta">De qual época é esta imagem?</p>' +
            '<div class="gx-quiz-opcoes">' + ERAS.map(function (e, k) {
                return '<button type="button" class="gx-quiz-opcao" data-era="' + e.id + '"><kbd>' + (k + 1) + '</kbd>' + e.nome + '</button>';
            }).join('') + '</div><div class="gx-quiz-feedback" id="gxQuizFb" hidden></div>';
        $$('.gx-quiz-opcao', quizEl).forEach(function (b) { b.addEventListener('click', function () { responderQuiz(b.getAttribute('data-era')); }); });
    }
    function responderQuiz(eraEscolhida) {
        if (!Q || Q.respondeu) return;
        Q.respondeu = true;
        var ev = Q.fila[Q.i], certa = eraDe(ev), acertou = eraEscolhida === certa;
        if (acertou) Q.acertos++;
        $$('.gx-quiz-opcao', quizEl).forEach(function (b) {
            b.disabled = true;
            var id = b.getAttribute('data-era');
            if (id === certa) b.classList.add('gx-certa');
            else if (id === eraEscolhida) b.classList.add('gx-errada');
        });
        var ultima = Q.i === Q.fila.length - 1;
        var fb = $('#gxQuizFb');
        fb.hidden = false;
        fb.innerHTML = (acertou ? '✔ Acertou! ' : '✘ Não foi dessa vez. ') + '<b>' + esc(ev.nome) + '</b>' + esc(ev.ano) + ' · ' + esc(ev.lugar) + ' — ' + esc(ERAS.filter(function (e) { return e.id === certa; })[0].nome) +
            '<div class="gx-quiz-acoes"><button type="button" class="gx-btn-principal" id="gxQuizProx">' + (ultima ? 'Ver resultado' : 'Próxima →') + '</button></div>';
        $('#gxQuizProx').addEventListener('click', proximaQuiz);
        $('#gxQuizProx').focus();
    }
    function proximaQuiz() {
        if (!Q || !Q.respondeu) return;
        if (Q.i < Q.fila.length - 1) { Q.i++; rodadaQuiz(); return; }
        var melhor = lerLS(CH_QUIZ, { melhor: 0 });
        var novoRecorde = Q.acertos > melhor.melhor;
        if (novoRecorde) gravarLS(CH_QUIZ, { melhor: Q.acertos, de: Q.fila.length });
        var pct = Math.round(Q.acertos / Q.fila.length * 100);
        $('#gxQuizCorpo').innerHTML =
            '<div class="gx-quiz-fim"><h3>' + Q.acertos + ' de ' + Q.fila.length + ' (' + pct + '%)</h3>' +
            '<p>' + (pct >= 80 ? 'Excelente! Você domina as épocas da história.' : pct >= 50 ? 'Muito bem! Mais uma rodada e você chega lá.' : 'Bom começo — explore a galeria e tente de novo!') + '</p>' +
            '<p>' + (novoRecorde ? '🏆 Novo recorde neste navegador!' : 'Seu recorde: ' + melhor.melhor + ' acerto' + (melhor.melhor === 1 ? '' : 's')) + '</p>' +
            '<div class="gx-quiz-acoes"><button type="button" class="gx-btn-principal" id="gxQuizDeNovo">Jogar de novo</button><button type="button" class="gx-btn-sec" id="gxQuizSair">Voltar à galeria</button></div></div>';
        $('#gxQuizDeNovo').addEventListener('click', abrirQuiz);
        $('#gxQuizSair').addEventListener('click', fecharQuiz);
    }

    // ── modo apresentação ───────────────────────────────────
    var DURACAO_SLIDE = 7000;
    var A = null, apresEl, audio = null;
    function montarApresentacao() {
        apresEl = document.createElement('div');
        apresEl.className = 'gx-overlay gx-apres';
        apresEl.setAttribute('role', 'dialog');
        apresEl.setAttribute('aria-modal', 'true');
        apresEl.setAttribute('aria-label', 'Modo apresentação');
        apresEl.innerHTML =
            '<div class="gx-apres-prog"><span id="gxApresBarra"></span></div>' +
            '<div class="gx-apres-cena"><img class="gx-cena" id="gxCenaA" alt=""><img class="gx-cena" id="gxCenaB" alt=""><div class="gx-apres-fundo"></div></div>' +
            '<button type="button" class="gx-fechar" id="gxApresFechar" aria-label="Sair da apresentação">×</button>' +
            '<div class="gx-apres-legenda" id="gxApresLegenda"></div>' +
            '<div class="gx-apres-ctl">' +
            '<button type="button" id="gxApresAnt" aria-label="Anterior">‹</button>' +
            '<button type="button" id="gxApresPlay" aria-label="Pausar" aria-pressed="false">Pausar</button>' +
            '<button type="button" id="gxApresProx" aria-label="Próxima">›</button>' +
            '<span class="gx-pos" id="gxApresPos"></span>' +
            '<button type="button" id="gxApresSom" aria-pressed="false" title="Som ambiente">Som</button>' +
            '<button type="button" id="gxApresTela" title="Tela cheia">Tela cheia</button></div>';
        document.body.appendChild(apresEl);
        $('#gxApresFechar').addEventListener('click', fecharApresentacao);
        $('#gxApresAnt').addEventListener('click', function () { irSlide(A.i - 1); });
        $('#gxApresProx').addEventListener('click', function () { irSlide(A.i + 1); });
        $('#gxApresPlay').addEventListener('click', alternarPausa);
        $('#gxApresSom').addEventListener('click', alternarSom);
        $('#gxApresTela').addEventListener('click', alternarTelaCheia);
        var tmr = null;
        apresEl.addEventListener('mousemove', function () {
            apresEl.classList.remove('gx-apres-esconde');
            clearTimeout(tmr);
            tmr = setTimeout(function () { if (modoAtivo === 'apres') apresEl.classList.add('gx-apres-esconde'); }, 3200);
        });
    }
    function abrirApresentacao() {
        if (!eventosFiltrados.length) { avisar('Não há imagens para apresentar com os filtros atuais.', 'aviso'); return; }
        A = { lista: eventosFiltrados.slice(), i: -1, pausado: false, decorrido: 0, ultimo: 0, camada: 0, raf: null };
        modoAtivo = 'apres';
        apresEl.classList.add('gx-on');
        document.body.style.overflow = 'hidden';
        irSlide(0);
        A.ultimo = performance.now();
        A.raf = requestAnimationFrame(passo);
        // entra em tela cheia quando o navegador permite (precisa do clique do usuário, que acabou de acontecer)
        try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () { }); } catch (_) { }
    }
    function fecharApresentacao() {
        if (!A) return;
        cancelAnimationFrame(A.raf);
        A = null; modoAtivo = null;
        apresEl.classList.remove('gx-on', 'gx-apres-esconde');
        document.body.style.overflow = '';
        pararSom(true);
        try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (_) { }
    }
    function irSlide(n) {
        if (!A) return;
        var total = A.lista.length;
        A.i = (n + total) % total;
        A.decorrido = 0;
        var ev = A.lista[A.i];
        var entra = $(A.camada ? '#gxCenaA' : '#gxCenaB'), sai = $(A.camada ? '#gxCenaB' : '#gxCenaA');
        A.camada = A.camada ? 0 : 1;
        entra.classList.remove('gx-kb-in', 'gx-kb-out');
        entra.onload = function () {
            void entra.offsetWidth; // reinicia a animação
            entra.classList.add('gx-visivel', A && A.i % 2 ? 'gx-kb-out' : 'gx-kb-in');
            sai.classList.remove('gx-visivel');
        };
        entra.onerror = function () { entra.classList.add('gx-visivel'); sai.classList.remove('gx-visivel'); };
        entra.alt = ev.nome;
        entra.src = ev.imagem;
        if (entra.complete && entra.naturalWidth) entra.onload();
        $('#gxApresLegenda').innerHTML = '<small>' + esc(ev.periodoNome) + '</small><h2>' + esc(ev.nome) + '</h2><p>' + esc(ev.ano) + ' · ' + esc(ev.lugar) + '</p>' +
            (ev.oque_aconteceu ? '<p>' + esc(ev.oque_aconteceu.length > 170 ? ev.oque_aconteceu.slice(0, 167) + '…' : ev.oque_aconteceu) + '</p>' : '');
        $('#gxApresPos').textContent = (A.i + 1) + ' / ' + total;
        var prox = A.lista[(A.i + 1) % total]; if (prox && prox.imagem) { var im = new Image(); im.src = prox.imagem; }
    }
    function passo(agora) {
        if (!A) return;
        var dt = agora - A.ultimo; A.ultimo = agora;
        if (!A.pausado && !document.hidden) {
            A.decorrido += dt;
            $('#gxApresBarra').style.width = Math.min(100, A.decorrido / DURACAO_SLIDE * 100) + '%';
            if (A.decorrido >= DURACAO_SLIDE) irSlide(A.i + 1);
        }
        A.raf = requestAnimationFrame(passo);
    }
    function alternarPausa() {
        A.pausado = !A.pausado;
        var b = $('#gxApresPlay');
        b.textContent = A.pausado ? 'Continuar' : 'Pausar';
        b.setAttribute('aria-pressed', A.pausado ? 'true' : 'false');
        $$('.gx-cena', apresEl).forEach(function (c) { c.style.animationPlayState = A.pausado ? 'paused' : 'running'; });
    }
    function alternarTelaCheia() {
        try {
            if (document.fullscreenElement) document.exitFullscreen();
            else document.documentElement.requestFullscreen();
        } catch (_) { avisar('Seu navegador não permite tela cheia aqui.', 'aviso'); }
    }
    // som ambiente: acorde suave gerado na hora (sem arquivo de áudio)
    function alternarSom() {
        var b = $('#gxApresSom');
        if (audio && audio.tocando) { pararSom(false); b.setAttribute('aria-pressed', 'false'); return; }
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) { avisar('Seu navegador não suporta o som ambiente.', 'aviso'); return; }
        if (!audio) {
            var ctx = new Ctx(), mestre = ctx.createGain(), filtro = ctx.createBiquadFilter();
            filtro.type = 'lowpass'; filtro.frequency.value = 700;
            mestre.gain.value = 0;
            filtro.connect(mestre); mestre.connect(ctx.destination);
            [110, 164.81, 220, 277.18].forEach(function (f, k) {
                var o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
                o.type = k % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (k - 1.5) * 4;
                g.gain.value = 0.16 / (k + 1);
                lfo.frequency.value = 0.07 + k * 0.03; lg.gain.value = 0.06 / (k + 1);
                lfo.connect(lg); lg.connect(g.gain);
                o.connect(g); g.connect(filtro);
                o.start(); lfo.start();
            });
            audio = { ctx: ctx, mestre: mestre, tocando: false };
        }
        audio.ctx.resume();
        audio.mestre.gain.cancelScheduledValues(audio.ctx.currentTime);
        audio.mestre.gain.linearRampToValueAtTime(0.5, audio.ctx.currentTime + 2.5);
        audio.tocando = true;
        b.setAttribute('aria-pressed', 'true');
    }
    function pararSom(fechando) {
        if (!audio || !audio.tocando) return;
        audio.mestre.gain.cancelScheduledValues(audio.ctx.currentTime);
        audio.mestre.gain.linearRampToValueAtTime(0, audio.ctx.currentTime + (fechando ? 0.4 : 1.2));
        audio.tocando = false;
        var a = audio;
        setTimeout(function () { if (!a.tocando) a.ctx.suspend(); }, 1500);
        var b = $('#gxApresSom'); if (b) b.setAttribute('aria-pressed', 'false');
    }

    // ── ligações ────────────────────────────────────────────
    document.addEventListener('galeria:renderizada', construirTemas);
    document.addEventListener('galeria:detalhe', function (e) { aoAbrirDetalhe(e.detail); });
    document.addEventListener('galeria:zoom-aberto', function () { resetarZoom(); legendaDoZoom(); });
    document.addEventListener('galeria:zoom-fechado', resetarZoom);

    document.addEventListener('DOMContentLoaded', function () {
        ligarZoom();
        montarQuiz();
        montarApresentacao();
        construirTemas();

        $('#gxTemas').addEventListener('click', function (e) {
            var b = e.target.closest('[data-tema]');
            if (!b) return;
            var t = b.getAttribute('data-tema');
            temaAtual = (t === temaAtual && t !== 'todos') ? 'todos' : t;
            renderGaleria(); salvarPrefs();
        });
        $$('.gx-vista .filtro-btn').forEach(function (b) {
            b.addEventListener('click', function () {
                vistaAtual = b.getAttribute('data-vista') === 'mosaico' ? 'mosaico' : 'grade';
                renderGaleria(); sincronizarBotoes(); salvarPrefs();
            });
        });
        // os botões de período são tratados pelo galeria.js; aqui só guardamos a escolha
        document.addEventListener('click', function (e) { if (e.target.closest('.galeria-filtros [data-filtro]')) salvarPrefs(); });

        $('#gxQuiz').addEventListener('click', abrirQuiz);
        $('#gxApresentar').addEventListener('click', abrirApresentacao);
        $('#gxAnterior').addEventListener('click', function () { navegar(-1); });
        $('#gxProximo').addEventListener('click', function () { navegar(1); });
        $('#gxZoomAnterior').addEventListener('click', function (e) { e.stopPropagation(); navegar(-1); });
        $('#gxZoomProximo').addEventListener('click', function (e) { e.stopPropagation(); navegar(1); });
        $('#gxCopiar').addEventListener('click', copiarLink);
        $('#gxVerTempo').addEventListener('click', function () {
            if (galeriaEventoAtivo) window.location.href = 'linha-do-tempo.html?evento=' + encodeURIComponent(galeriaEventoAtivo.nome);
        });
        // a legenda do zoom também precisa mudar quando navegamos com o zoom aberto
        document.addEventListener('galeria:detalhe', function () {
            if (!$('#zoomModal').classList.contains('hidden')) legendaDoZoom();
        });

        document.addEventListener('keydown', function (e) {
            if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
            if (modoAtivo === 'quiz' && Q) {
                if (e.key === 'Escape') { fecharQuiz(); return; }
                if (/^[1-5]$/.test(e.key) && !Q.respondeu) responderQuiz(ERAS[Number(e.key) - 1].id);
                else if (e.key === 'Enter' && Q.respondeu) { e.preventDefault(); proximaQuiz(); }
                return;
            }
            if (modoAtivo === 'apres' && A) {
                if (e.key === 'ArrowRight') irSlide(A.i + 1);
                else if (e.key === 'ArrowLeft') irSlide(A.i - 1);
                else if (e.key === ' ') { e.preventDefault(); alternarPausa(); }
                else if (e.key === 'Escape' && !document.fullscreenElement) fecharApresentacao();
                else if (e.key.toLowerCase() === 'f') alternarTelaCheia();
                return;
            }
            var detalheAberto = !$('#galeriaModal').classList.contains('hidden');
            var zoomAberto = !$('#zoomModal').classList.contains('hidden');
            if (!detalheAberto && !zoomAberto) return;
            if (e.key === 'ArrowRight') navegar(1);
            else if (e.key === 'ArrowLeft') navegar(-1);
        });

        sincronizarBotoes();
    });
})();
