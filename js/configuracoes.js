/* ============================================================
   CHRONOHISTORY — ENGRENAGEM + PAINEL DE CONFIGURAÇÕES
   Aparece ao lado esquerdo do botão de tema claro/escuro, só para quem está logado.

   • Conta: trocar o nome e a senha (servidor: PATCH /perfil, POST /alterar-senha)
   • Leitura e aparência: tamanho da fonte, tema, reduzir animações, partículas
   • Dados: cache e filtros salvos neste navegador; sair da conta
   As preferências ficam no navegador (js/prefs.js) e, quando o servidor permite,
   também na conta (GET/PUT /preferencias) para acompanhar você em outros aparelhos.
   Carregado depois de js/auth.js e js/prefs.js.
   ============================================================ */
(function () {
    'use strict';

    var BASE = typeof AUTH_API_BASE !== 'undefined' ? AUTH_API_BASE : 'https://backend-tcc-cronohistory.onrender.com';
    var P = window.chronohistoryPrefs;
    var ROTULOS_FONTE = { 90: 'Pequeno', 100: 'Normal', 115: 'Grande', 130: 'Maior' };
    var ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';

    function $(s, r) { return (r || document).querySelector(s); }
    function esc(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : t; return d.innerHTML; }
    function usuario() { return typeof lerUsuarioLocal === 'function' ? lerUsuarioLocal() : null; }
    function avisar(msg, tipo) { if (window.toast && window.toast[tipo || 'info']) window.toast[tipo || 'info'](msg); }

    // ── servidor ────────────────────────────────────────────
    function api(caminho, metodo, corpo) {
        return fetch(BASE + caminho, {
            method: metodo || 'GET',
            credentials: 'include',
            headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
            body: corpo ? JSON.stringify(corpo) : undefined
        }).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, dados: j }; });
        });
    }
    function mensagemDeErro(r) {
        if (r.status === 401) return 'Não foi possível confirmar sua sessão. Saia e entre novamente.';
        if (r.status === 403) return 'Esta conta não pode ser alterada por aqui.';
        return (r.dados && r.dados.message) || 'Não foi possível concluir agora. Tente novamente.';
    }
    function semConexao() { avisar('Sem conexão com o servidor. Verifique sua internet.', 'erro'); }

    // ── tema (mesma lógica de js/theme.js) ──────────────────
    function temaClaro() { return document.documentElement.getAttribute('data-theme') === 'light'; }
    function definirTema(claro) {
        var raiz = document.documentElement;
        if (claro) raiz.setAttribute('data-theme', 'light'); else raiz.removeAttribute('data-theme');
        try { localStorage.setItem('chronohistory_theme', claro ? 'light' : 'dark'); } catch (_) { /* sem persistir */ }
    }

    // ── preferências: salvar local + enviar para a conta ────
    var timerEnvio = null;
    function enviarPreferencias() {
        var p = P.ler();
        api('/preferencias', 'PUT', {
            preferencias: {
                fonte: p.fonte || 100,
                tema: temaClaro() ? 'claro' : 'escuro',
                reduzirMovimento: !!p.reduzirMovimento,
                particulas: p.particulas !== false
            }
        }).catch(function () { /* sem servidor: fica só no navegador */ });
    }
    function agendarEnvio() { clearTimeout(timerEnvio); timerEnvio = setTimeout(enviarPreferencias, 900); }
    function mudarPreferencia(parcial) { P.salvar(parcial); agendarEnvio(); }

    // traz as preferências da conta uma vez por aba (o que está na conta vale em qualquer aparelho)
    function baixarPreferencias() {
        try { if (sessionStorage.getItem('chronohistory_prefs_baixadas')) return; } catch (_) { /* segue */ }
        api('/preferencias').then(function (r) {
            if (!r.ok) return;
            try { sessionStorage.setItem('chronohistory_prefs_baixadas', '1'); } catch (_) { /* segue */ }
            var s = r.dados.preferencias || {};
            if (!Object.keys(s).length) { enviarPreferencias(); return; } // conta ainda sem nada: sobe o que há neste aparelho
            var local = {};
            if (s.fonte) local.fonte = s.fonte;
            if (typeof s.reduzirMovimento === 'boolean') local.reduzirMovimento = s.reduzirMovimento;
            if (typeof s.particulas === 'boolean') local.particulas = s.particulas;
            P.salvar(local);
            if (s.tema) definirTema(s.tema === 'claro');
        }).catch(function () { /* sem servidor */ });
    }

    // ── botão da engrenagem ─────────────────────────────────
    function colocarBotao() {
        if ($('#configBtn')) return;
        var tema = $('#themeToggle');
        if (!tema || !tema.parentNode) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'configBtn';
        b.className = 'config-btn';
        b.setAttribute('aria-label', 'Configurações');
        b.setAttribute('aria-haspopup', 'dialog');
        b.title = 'Configurações';
        b.innerHTML = ICONE;
        b.addEventListener('click', abrirPainel);
        tema.parentNode.insertBefore(b, tema);

        // em telas estreitas o botão não cabe no cabeçalho: vira um item do menu (☰)
        var menu = $('#mobileMenu');
        if (menu && !$('#mobileConfigBtn')) {
            var a = document.createElement('a');
            a.href = '#';
            a.id = 'mobileConfigBtn';
            a.className = 'mobile-link';
            a.textContent = 'Configurações';
            a.addEventListener('click', function (e) {
                e.preventDefault();
                menu.classList.remove('open');
                abrirPainel();
            });
            var sair = $('#mobileLoginBtn');
            if (sair && sair.parentNode === menu) menu.insertBefore(a, sair); else menu.appendChild(a);
        }
    }
    function tirarBotao() {
        var b = $('#configBtn'); if (b) b.remove();
        var m = $('#mobileConfigBtn'); if (m) m.remove();
    }

    // ── painel ──────────────────────────────────────────────
    var fundo, painel, ultimoFoco = null;

    function html() {
        var u = usuario() || {};
        var nome = u.nome || u.user || '';
        var p = P.ler();
        var fonte = P.FONTES.indexOf(p.fonte) !== -1 ? p.fonte : 100;
        var tamanhos = P.FONTES.map(function (f) {
            return '<button type="button" class="cfg-fonte" data-fonte="' + f + '" aria-pressed="' + (f === fonte) + '">' +
                '<span style="font-size:' + (0.8 + (f - 90) / 100 * 1.1).toFixed(2) + 'rem">Aa</span><small>' + ROTULOS_FONTE[f] + '</small></button>';
        }).join('');
        return '' +
            '<div class="cfg-topo"><h2 id="cfgTitulo">Configurações</h2><button type="button" class="cfg-fechar" id="cfgFechar" aria-label="Fechar">×</button></div>' +
            '<div class="cfg-corpo">' +
            '<div class="cfg-perfil"><div class="cfg-avatar" id="cfgAvatar">' + esc((nome || '?').trim().charAt(0).toUpperCase()) + '</div>' +
            '<div><strong id="cfgNomeTopo">' + esc(nome) + '</strong><span>@' + esc(u.user || '') + '</span></div></div>' +

            '<section class="cfg-secao"><h3>Seu nome</h3>' +
            '<div class="cfg-campo"><label for="cfgNome">Nome de exibição</label><input type="text" id="cfgNome" maxlength="80" autocomplete="name" value="' + esc(nome) + '"></div>' +
            '<p class="cfg-erro" id="cfgNomeErro" role="alert"></p>' +
            '<button type="button" class="cfg-btn" id="cfgSalvarNome">Salvar nome</button></section>' +

            '<section class="cfg-secao"><h3>Trocar a senha</h3>' +
            '<div class="cfg-campo"><label for="cfgSenhaAtual">Senha atual</label><input type="password" id="cfgSenhaAtual" autocomplete="current-password"></div>' +
            '<div class="cfg-campo"><label for="cfgSenhaNova">Nova senha</label><input type="password" id="cfgSenhaNova" autocomplete="new-password" maxlength="20"><p class="cfg-dica">De 8 a 20 caracteres, com ao menos uma letra ou número.</p></div>' +
            '<div class="cfg-campo"><label for="cfgSenhaConf">Repita a nova senha</label><input type="password" id="cfgSenhaConf" autocomplete="new-password" maxlength="20"></div>' +
            '<p class="cfg-erro" id="cfgSenhaErro" role="alert"></p>' +
            '<button type="button" class="cfg-btn" id="cfgSalvarSenha">Alterar senha</button></section>' +

            '<section class="cfg-secao"><h3>Leitura e aparência</h3>' +
            '<div class="cfg-campo"><label>Tamanho da letra</label><div class="cfg-fontes" id="cfgFontes">' + tamanhos + '</div></div>' +
            '<div class="cfg-campo"><label>Tema</label><div class="cfg-duas" id="cfgTema">' +
            '<button type="button" class="cfg-op" data-tema="escuro" aria-pressed="' + !temaClaro() + '">Escuro</button>' +
            '<button type="button" class="cfg-op" data-tema="claro" aria-pressed="' + temaClaro() + '">Claro</button></div></div>' +
            '<div class="cfg-linha"><p>Reduzir animações<small>Menos movimento nas telas e transições.</small></p>' +
            '<button type="button" class="cfg-switch" role="switch" id="cfgMov" aria-label="Reduzir animações" aria-checked="' + !!p.reduzirMovimento + '"></button></div>' +
            '<div class="cfg-linha"><p>Partículas decorativas<small>Os brilhos que sobem pela tela.</small></p>' +
            '<button type="button" class="cfg-switch" role="switch" id="cfgPart" aria-label="Partículas decorativas" aria-checked="' + (p.particulas !== false) + '"></button></div></section>' +

            '<section class="cfg-secao"><h3>Dados e conta</h3>' +
            '<div class="cfg-acoes">' +
            '<button type="button" class="cfg-btn cfg-btn-sec" id="cfgLimpar">Limpar cache e filtros salvos</button>' +
            '<button type="button" class="cfg-btn cfg-btn-perigo" id="cfgSair">Sair da conta</button></div>' +
            '<p class="cfg-rodape">Seus favoritos, o tamanho da letra e o tema ficam salvos na sua conta quando o servidor está disponível; do contrário, ficam só neste navegador.</p></section>' +
            '</div>';
    }

    function montar() {
        if (painel) return;
        fundo = document.createElement('div');
        fundo.className = 'cfg-fundo';
        fundo.addEventListener('click', fecharPainel);
        painel = document.createElement('aside');
        painel.className = 'cfg-painel';
        painel.setAttribute('role', 'dialog');
        painel.setAttribute('aria-modal', 'true');
        painel.setAttribute('aria-labelledby', 'cfgTitulo');
        document.body.appendChild(fundo);
        document.body.appendChild(painel);
        document.addEventListener('keydown', function (e) {
            if (!painel.classList.contains('cfg-on')) return;
            if (e.key === 'Escape') { e.stopPropagation(); fecharPainel(); }
            else if (e.key === 'Tab') prenderFoco(e);
        }, true);
    }
    function prenderFoco(e) {
        var itens = painel.querySelectorAll('button:not([disabled]),input,[tabindex]:not([tabindex="-1"])');
        if (!itens.length) return;
        var primeiro = itens[0], ultimo = itens[itens.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }

    function abrirPainel() {
        montar();
        ultimoFoco = document.activeElement;
        painel.innerHTML = html();
        ligar();
        document.body.style.overflow = 'hidden';
        requestAnimationFrame(function () {
            fundo.classList.add('cfg-on');
            painel.classList.add('cfg-on');
            $('#cfgFechar', painel).focus();
        });
    }
    function fecharPainel() {
        if (!painel) return;
        fundo.classList.remove('cfg-on');
        painel.classList.remove('cfg-on');
        document.body.style.overflow = '';
        if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
    }

    function ligar() {
        $('#cfgFechar', painel).addEventListener('click', fecharPainel);

        // nome
        var campoNome = $('#cfgNome', painel), btnNome = $('#cfgSalvarNome', painel), erroNome = $('#cfgNomeErro', painel);
        function salvarNome() {
            var nome = campoNome.value.replace(/\s+/g, ' ').trim();
            erroNome.textContent = '';
            if (nome.length < 2) { erroNome.textContent = 'Informe um nome com pelo menos 2 letras.'; return; }
            if (!/^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/.test(nome)) { erroNome.textContent = 'O nome deve conter apenas letras e espaços.'; return; }
            btnNome.disabled = true; btnNome.textContent = 'Salvando…';
            api('/perfil', 'PATCH', { nome: nome }).then(function (r) {
                if (!r.ok) { erroNome.textContent = mensagemDeErro(r); return; }
                var novo = r.dados.nome || nome;
                try {
                    var u = JSON.parse(localStorage.getItem('chronohistory_user') || '{}');
                    u.nome = novo;
                    localStorage.setItem('chronohistory_user', JSON.stringify(u));
                } catch (_) { /* segue */ }
                $('#cfgNomeTopo', painel).textContent = novo;
                $('#cfgAvatar', painel).textContent = novo.charAt(0).toUpperCase();
                campoNome.value = novo;
                avisar('Nome atualizado!', 'sucesso');
            }).catch(function () { semConexao(); }).then(function () {
                btnNome.disabled = false; btnNome.textContent = 'Salvar nome';
            });
        }
        btnNome.addEventListener('click', salvarNome);
        campoNome.addEventListener('keydown', function (e) { if (e.key === 'Enter') salvarNome(); });

        // senha
        var atual = $('#cfgSenhaAtual', painel), nova = $('#cfgSenhaNova', painel), conf = $('#cfgSenhaConf', painel);
        var btnSenha = $('#cfgSalvarSenha', painel), erroSenha = $('#cfgSenhaErro', painel);
        function salvarSenha() {
            erroSenha.textContent = '';
            if (!atual.value || !nova.value || !conf.value) { erroSenha.textContent = 'Preencha os três campos.'; return; }
            if (nova.value.length < 8 || nova.value.length > 20) { erroSenha.textContent = 'A nova senha deve ter entre 8 e 20 caracteres.'; return; }
            if (!/[A-Za-z0-9À-ÖØ-öø-ÿ]/.test(nova.value)) { erroSenha.textContent = 'A nova senha deve conter ao menos uma letra ou um número.'; return; }
            if (nova.value !== conf.value) { erroSenha.textContent = 'A confirmação não é igual à nova senha.'; return; }
            btnSenha.disabled = true; btnSenha.textContent = 'Alterando…';
            api('/alterar-senha', 'POST', { senha_atual: atual.value, nova_senha: nova.value }).then(function (r) {
                if (!r.ok) { erroSenha.textContent = mensagemDeErro(r); return; }
                atual.value = nova.value = conf.value = '';
                avisar('Senha alterada com sucesso!', 'sucesso');
            }).catch(function () { semConexao(); }).then(function () {
                btnSenha.disabled = false; btnSenha.textContent = 'Alterar senha';
            });
        }
        btnSenha.addEventListener('click', salvarSenha);
        conf.addEventListener('keydown', function (e) { if (e.key === 'Enter') salvarSenha(); });

        // tamanho da letra
        $('#cfgFontes', painel).addEventListener('click', function (e) {
            var b = e.target.closest('[data-fonte]');
            if (!b) return;
            mudarPreferencia({ fonte: Number(b.getAttribute('data-fonte')) });
            Array.prototype.forEach.call(painel.querySelectorAll('.cfg-fonte'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        });
        // tema
        $('#cfgTema', painel).addEventListener('click', function (e) {
            var b = e.target.closest('[data-tema]');
            if (!b) return;
            definirTema(b.getAttribute('data-tema') === 'claro');
            Array.prototype.forEach.call(painel.querySelectorAll('.cfg-op'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            agendarEnvio();
        });
        // interruptores
        function interruptor(id, chave) {
            var el = $(id, painel);
            el.addEventListener('click', function () {
                var ligado = el.getAttribute('aria-checked') !== 'true';
                el.setAttribute('aria-checked', ligado ? 'true' : 'false');
                var parcial = {}; parcial[chave] = ligado;
                mudarPreferencia(parcial);
            });
        }
        interruptor('#cfgMov', 'reduzirMovimento');
        interruptor('#cfgPart', 'particulas');

        // dados
        $('#cfgLimpar', painel).addEventListener('click', function () {
            ['chronohistory_eventos_v1', 'chronohistory_geo_v1', 'chronohistory_tl_prefs_v1', 'chronohistory_gal_prefs_v1', 'chronohistory_gal_quiz_v1']
                .forEach(function (k) { try { localStorage.removeItem(k); } catch (_) { /* segue */ } });
            avisar('Cache e filtros salvos foram limpos.', 'sucesso');
        });
        $('#cfgSair', painel).addEventListener('click', function (e) {
            if (typeof fazerLogout === 'function') fazerLogout({ preventDefault: function () { }, currentTarget: e.currentTarget });
        });
    }

    // ── início ──────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', function () {
        var u = usuario();
        if (u) colocarBotao();
        if (window.chronohistorySessaoPromise) {
            window.chronohistorySessaoPromise.then(function (s) {
                if (!s) { tirarBotao(); return; }
                if (s.role === 'adm') { tirarBotao(); return; } // o login do administrador não tem linha na tabela de usuários
                colocarBotao();
                baixarPreferencias();
            });
        }
    });
})();
