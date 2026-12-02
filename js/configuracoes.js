/* ============================================================
   CHRONOHISTORY — ENGRENAGEM + PAINEL DE CONFIGURAÇÕES
   Aparece ao lado esquerdo do botão de tema claro/escuro, só para quem está logado.

   Abas:
   • Perfil     — nome, usuário (login) e e-mail (usuário e e-mail pedem a senha atual)
   • Segurança  — trocar a senha, com as regras conferidas enquanto você digita
   • Aparência  — tema, tamanho da letra, espaçamento entre linhas, animações e partículas
   • Dados      — favoritos, baixar seus dados, limpar o cache e sair

   Servidor: GET/PATCH /perfil, POST /alterar-senha, GET/PUT /preferencias, GET /favoritos.
   As preferências ficam no navegador (js/prefs.js) e, quando o servidor permite, na conta.
   Carregado depois de js/auth.js e js/prefs.js.
   ============================================================ */
(function () {
    'use strict';

    var BASE = typeof AUTH_API_BASE !== 'undefined' ? AUTH_API_BASE : 'https://backend-tcc-cronohistory.onrender.com';
    var P = window.chronohistoryPrefs;
    var ROTULOS_FONTE = { 90: 'Pequeno', 100: 'Normal', 115: 'Grande', 130: 'Maior' };
    var ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
    var OLHO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    // olho riscado: aparece enquanto a senha está à mostra (clicar volta a escondê-la)
    var OLHO_RISCADO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.27 21.27 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.27 21.27 0 0 1-3.22 4.44"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
    var USUARIO_OK = /^[A-Za-z0-9._-]{3,30}$/;
    var EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    var NOME_OK = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;
    // Emblemas que podem ser o ícone de perfil (assets/icons/<id>.webp). O servidor aceita só estes ids.
    var AVATARES = [
        { id: 'protagonista', nome: 'Protagonista' },
        { id: 'protagonista-f', nome: 'Protagonista (menina)' },
        { id: 'guardiao-do-tempo', nome: 'Guardião do Tempo' },
        { id: 'jovem-mago', nome: 'Jovem Mago' },
        { id: 'jovem-mago-afro', nome: 'Jovem Mago Afro' },
        { id: 'garota-magica', nome: 'Garota Mágica' }
    ];
    var AVATAR_PADRAO = 'protagonista';
    // Conquistas do jogo (mesmos ids e textos de scripts/scr_conquistas no GameMaker).
    // Ícones em assets/conquistas/<id>.webp e <id>-bloqueada.webp. nivel: 0 fácil, 1 médio, 2 difícil, 3 lendário
    var CONQUISTAS = [
        { id: 'morrer', nome: 'Tropeço no Tempo', desc: 'Morra pela primeira vez.', nivel: 0 },
        { id: 'primeira_moeda', nome: 'Primeira Moeda', desc: 'Pegue uma moeda em qualquer fase.', nivel: 0 },
        { id: 'skin_primeira', nome: 'Visual Novo', desc: 'Compre sua primeira skin na loja.', nivel: 0 },
        { id: 'minigame_um', nome: 'Primeira Vitória', desc: 'Vença um minigame.', nivel: 0 },
        { id: 'quiz_um', nome: 'Nota Dez', desc: 'Acerte todas as perguntas de um quiz.', nivel: 1 },
        { id: 'boss_um', nome: 'Caçador de Chefes', desc: 'Derrote um chefe.', nivel: 1 },
        { id: 'morrer_10', nome: 'Persistente', desc: 'Morra 10 vezes e continue tentando.', nivel: 1 },
        { id: 'cofrinho', nome: 'Cofrinho Cheio', desc: 'Junte 200 moedas ao mesmo tempo.', nivel: 1 },
        { id: 'boss_sem_dano', nome: 'Intocável', desc: 'Derrote um chefe sem tomar nenhum dano.', nivel: 2 },
        { id: 'skin_secreta', nome: 'Segredo Dourado', desc: 'Encontre a skin secreta.', nivel: 2 },
        { id: 'moedas_todas', nome: 'Tesouro dos Séculos', desc: 'Pegue todas as moedas das fases.', nivel: 2 },
        { id: 'npcs_todos', nome: 'Bom de Papo', desc: 'Converse com todos os NPCs das fases.', nivel: 2 },
        { id: 'minigames_todos', nome: 'Mestre dos Minigames', desc: 'Vença todos os minigames.', nivel: 2 },
        { id: 'desafios_todos', nome: 'Mão na Massa', desc: 'Vença todos os desafios históricos.', nivel: 2 },
        { id: 'diario', nome: 'Historiador', desc: 'Descubra todas as anotações do diário.', nivel: 2 },
        { id: 'zerar', nome: 'Viajante do Tempo', desc: 'Termine a história.', nivel: 2 },
        { id: 'quizzes_todos', nome: 'Aluno Exemplar', desc: 'Acerte tudo em todos os quizzes.', nivel: 3 },
        { id: 'skins_todas', nome: 'Guarda-Roupa Completo', desc: 'Libere todas as skins, inclusive a secreta.', nivel: 3 }
    ];
    var NIVEIS = ['Fácil', 'Médio', 'Difícil', 'Lendário'];
    var ERAS = ['1600', '1700', '1800', '1900'];

    function $(s, r) { return (r || document).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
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

    // ── olho do campo de senha ──────────────────────────────
    // Começa com o olho aberto ("clique para mostrar"); com a senha à mostra vira o olho riscado.
    function botaoOlho(idCampo) {
        return '<button type="button" class="cfg-olho" data-olho="' + idCampo + '" aria-pressed="false" aria-label="Mostrar senha" title="Mostrar senha">' + OLHO + '</button>';
    }
    function alternarOlho(botao, campo) {
        var ver = campo.type === 'password';
        campo.type = ver ? 'text' : 'password';
        botao.innerHTML = ver ? OLHO_RISCADO : OLHO;
        botao.setAttribute('aria-pressed', ver ? 'true' : 'false');
        var rotulo = ver ? 'Ocultar senha' : 'Mostrar senha';
        botao.setAttribute('aria-label', rotulo);
        botao.title = rotulo;
    }
    function ligarOlhos(raiz) {
        $$('[data-olho]', raiz).forEach(function (b) {
            b.addEventListener('click', function () { alternarOlho(b, $('#' + b.getAttribute('data-olho'), raiz)); });
        });
    }

    // ── ícone de perfil ─────────────────────────────────────
    // id desconhecido ou vazio (ainda não escolheu) vira o emblema padrão
    function avatarValido(id) {
        return AVATARES.some(function (a) { return a.id === id; }) ? id : AVATAR_PADRAO;
    }
    function caminhoAvatar(id) { return 'assets/icons/' + avatarValido(id) + '.webp'; }
    function avatarAtual() {
        return avatarValido((perfil && perfil.avatar) || (usuario() || {}).avatar);
    }
    function guardarAvatarLocal(id) {
        try {
            var u = JSON.parse(localStorage.getItem('chronohistory_user') || '{}');
            u.avatar = id;
            localStorage.setItem('chronohistory_user', JSON.stringify(u));
        } catch (_) { /* segue */ }
    }
    // mostra o emblema no topo do painel e marca o escolhido na grade
    function mostrarAvatar(id) {
        id = avatarValido(id);
        var img = $('#cfgAvatar', painel);
        if (img) img.src = caminhoAvatar(id);
        $$('.cfg-avatar-op', painel).forEach(function (b) {
            b.setAttribute('aria-checked', b.getAttribute('data-avatar') === id ? 'true' : 'false');
            b.tabIndex = b.getAttribute('data-avatar') === id ? 0 : -1;
        });
    }
    function escolherAvatar(id) {
        var anterior = avatarAtual();
        if (id === anterior) return;
        var erro = $('#cfgAvatarErro', painel);
        erro.textContent = '';
        mostrarAvatar(id); // muda na hora; volta atrás se o servidor recusar
        api('/perfil', 'PATCH', { avatar: id }).then(function (r) {
            if (!r.ok) { mostrarAvatar(anterior); erro.textContent = mensagemDeErro(r); return; }
            var salvo = avatarValido(r.dados.avatar || id);
            perfil = Object.assign({}, perfil || {}, { avatar: salvo });
            guardarAvatarLocal(salvo);
            mostrarAvatar(salvo);
            avisar('Ícone de perfil atualizado!', 'sucesso');
        }).catch(function () { mostrarAvatar(anterior); semConexao(); });
    }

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
                espacamento: p.espacamento === 'amplo' ? 'amplo' : 'normal',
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
            if (s.espacamento) local.espacamento = s.espacamento;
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

    // ── favoritos (guardados por usuário pelo js/timeline-extras.js) ──
    function chaveFavoritosLocal(u) { return (u && (u.user || u.email || u.nome)) ? String(u.user || u.email || u.nome) : 'visitante'; }
    function favoritosLocais() {
        try {
            var tudo = JSON.parse(localStorage.getItem('chronohistory_tl_prog_v1')) || {};
            return ((tudo[chaveFavoritosLocal(usuario())] || {}).fav || []).length;
        } catch (_) { return 0; }
    }
    // trocar o usuário muda a chave local dos favoritos: leva os favoritos junto
    function migrarFavoritosLocais(antigo, novo) {
        if (!antigo || !novo || antigo === novo) return;
        try {
            var tudo = JSON.parse(localStorage.getItem('chronohistory_tl_prog_v1')) || {};
            if (tudo[antigo]) { tudo[novo] = tudo[antigo]; delete tudo[antigo]; localStorage.setItem('chronohistory_tl_prog_v1', JSON.stringify(tudo)); }
        } catch (_) { /* segue */ }
    }

    // ── painel ──────────────────────────────────────────────
    var fundo, painel, ultimoFoco = null;
    var perfil = null; // dados da conta vindos do servidor

    function dataBonita(iso) {
        var d = iso ? new Date(iso) : null;
        return d && !isNaN(d) ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }) : '';
    }

    function html() {
        var u = usuario() || {};
        var nome = u.nome || u.user || '';
        var p = P.ler();
        var fonte = P.FONTES.indexOf(p.fonte) !== -1 ? p.fonte : 100;
        var amplo = p.espacamento === 'amplo';
        var tamanhos = P.FONTES.map(function (f) {
            return '<button type="button" class="cfg-fonte" data-fonte="' + f + '" aria-pressed="' + (f === fonte) + '">' +
                '<span style="font-size:' + (0.8 + (f - 90) / 100 * 1.1).toFixed(2) + 'rem">Aa</span><small>' + ROTULOS_FONTE[f] + '</small></button>';
        }).join('');
        var escolhido = avatarValido(u.avatar);
        var avatares = AVATARES.map(function (a) {
            var marcado = a.id === escolhido;
            return '<button type="button" class="cfg-avatar-op" role="radio" data-avatar="' + a.id + '" aria-checked="' + marcado + '"' +
                ' tabindex="' + (marcado ? 0 : -1) + '" aria-label="' + esc(a.nome) + '" title="' + esc(a.nome) + '">' +
                '<img src="' + caminhoAvatar(a.id) + '" alt="" width="96" height="96" loading="lazy"></button>';
        }).join('');
        function senha(id, rotulo, auto, extra) {
            return '<div class="cfg-campo"><label for="' + id + '">' + rotulo + '</label>' +
                '<div class="cfg-senha"><input type="password" id="' + id + '" autocomplete="' + auto + '" maxlength="' + (extra ? 20 : 60) + '">' +
                botaoOlho(id) + '</div></div>';
        }
        return '' +
            '<div class="cfg-topo"><h2 id="cfgTitulo">Configurações</h2><button type="button" class="cfg-fechar" id="cfgFechar" aria-label="Fechar">×</button></div>' +
            '<div class="cfg-perfil"><img class="cfg-avatar" id="cfgAvatar" src="' + caminhoAvatar(u.avatar) + '" alt="" width="84" height="84">' +
            '<div><strong id="cfgNomeTopo">' + esc(nome) + '</strong><span id="cfgUserTopo">@' + esc(u.user || '') + '</span></div></div>' +
            '<div class="cfg-abas" role="tablist" aria-label="Seções das configurações">' +
            '<button type="button" role="tab" id="cfgTabPerfil" data-aba="perfil" aria-selected="true">Perfil</button>' +
            '<button type="button" role="tab" data-aba="conquistas" aria-selected="false">Conquistas</button>' +
            '<button type="button" role="tab" data-aba="seguranca" aria-selected="false">Segurança</button>' +
            '<button type="button" role="tab" data-aba="aparencia" aria-selected="false">Aparência</button>' +
            '<button type="button" role="tab" data-aba="dados" aria-selected="false">Dados</button></div>' +
            '<div class="cfg-corpo">' +

            // ── perfil
            '<section class="cfg-pane" role="tabpanel" data-pane="perfil">' +
            '<div class="cfg-campo"><label id="cfgAvatarRotulo">Ícone de perfil</label>' +
            '<div class="cfg-avatares" id="cfgAvatares" role="radiogroup" aria-labelledby="cfgAvatarRotulo">' + avatares + '</div>' +
            '<p class="cfg-erro" id="cfgAvatarErro" role="alert"></p></div>' +
            '<div class="cfg-campo"><label for="cfgNome">Nome de exibição</label><input type="text" id="cfgNome" maxlength="80" autocomplete="name" value="' + esc(nome) + '"></div>' +
            '<div class="cfg-campo"><label for="cfgUser">Nome de usuário (para entrar)</label><input type="text" id="cfgUser" maxlength="30" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(u.user || '') + '">' +
            '<p class="cfg-dica">De 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.</p></div>' +
            '<div class="cfg-campo"><label for="cfgEmail">E-mail</label><input type="text" inputmode="email" id="cfgEmail" maxlength="120" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="Carregando…" disabled></div>' +
            '<div class="cfg-campo cfg-confirma" id="cfgConfirma" hidden><label for="cfgConfSenha">Senha atual</label>' +
            '<input type="password" id="cfgConfSenha" autocomplete="current-password"><p class="cfg-dica">Para trocar o usuário ou o e-mail, confirme que é você.</p></div>' +
            '<p class="cfg-erro" id="cfgPerfilErro" role="alert"></p>' +
            '<button type="button" class="cfg-btn" id="cfgSalvarPerfil" disabled>Salvar alterações</button>' +
            '<dl class="cfg-info" id="cfgInfo"></dl></section>' +

            // ── conquistas do jogo (preenchida por carregarConquistas)
            '<section class="cfg-pane" role="tabpanel" data-pane="conquistas" hidden>' +
            '<div class="cfg-conq-resumo" id="cfgConqResumo"><p class="cfg-dica">Carregando suas conquistas…</p></div>' +
            '<ul class="cfg-conq-grade" id="cfgConqGrade" aria-label="Conquistas do jogo"></ul></section>' +

            // ── segurança
            '<section class="cfg-pane" role="tabpanel" data-pane="seguranca" hidden>' +
            senha('cfgSenhaAtual', 'Senha atual', 'current-password', false) +
            senha('cfgSenhaNova', 'Nova senha', 'new-password', true) +
            senha('cfgSenhaConf', 'Repita a nova senha', 'new-password', true) +
            '<ul class="cfg-regras" id="cfgRegras">' +
            '<li data-regra="tamanho">De 8 a 20 caracteres</li>' +
            '<li data-regra="conteudo">Pelo menos uma letra ou número</li>' +
            '<li data-regra="igual">As duas senhas novas são iguais</li></ul>' +
            '<p class="cfg-erro" id="cfgSenhaErro" role="alert"></p>' +
            '<button type="button" class="cfg-btn" id="cfgSalvarSenha" disabled>Alterar senha</button></section>' +

            // ── aparência
            '<section class="cfg-pane" role="tabpanel" data-pane="aparencia" hidden>' +
            '<div class="cfg-campo"><label>Tema</label><div class="cfg-duas" id="cfgTema">' +
            '<button type="button" class="cfg-op" data-tema="escuro" aria-pressed="' + !temaClaro() + '">Escuro</button>' +
            '<button type="button" class="cfg-op" data-tema="claro" aria-pressed="' + temaClaro() + '">Claro</button></div></div>' +
            '<div class="cfg-campo"><label>Tamanho da letra</label><div class="cfg-fontes" id="cfgFontes">' + tamanhos + '</div></div>' +
            '<div class="cfg-campo"><label>Espaçamento entre linhas</label><div class="cfg-duas" id="cfgEspaco">' +
            '<button type="button" class="cfg-op" data-espaco="normal" aria-pressed="' + !amplo + '">Normal</button>' +
            '<button type="button" class="cfg-op" data-espaco="amplo" aria-pressed="' + amplo + '">Amplo</button></div></div>' +
            '<div class="cfg-linha"><p>Reduzir animações<small>Menos movimento nas telas e transições.</small></p>' +
            '<button type="button" class="cfg-switch" role="switch" id="cfgMov" aria-label="Reduzir animações" aria-checked="' + !!p.reduzirMovimento + '"></button></div>' +
            '<div class="cfg-linha"><p>Partículas decorativas<small>Os brilhos que sobem pela tela.</small></p>' +
            '<button type="button" class="cfg-switch" role="switch" id="cfgPart" aria-label="Partículas decorativas" aria-checked="' + (p.particulas !== false) + '"></button></div>' +
            '<p class="cfg-rodape">Salvo neste navegador e na sua conta.</p></section>' +

            // ── dados
            '<section class="cfg-pane" role="tabpanel" data-pane="dados" hidden>' +
            '<div class="cfg-linha"><p>Favoritos<small id="cfgFavTexto">' + favoritosLocais() + ' evento(s) salvo(s)</small></p>' +
            '<a class="cfg-btn cfg-btn-sec cfg-btn-link" href="linha-do-tempo.html?favoritos=1">Ver favoritos</a></div>' +
            '<div class="cfg-acoes cfg-acoes-col">' +
            '<button type="button" class="cfg-btn cfg-btn-sec" id="cfgBaixar">Baixar meus dados</button>' +
            '<button type="button" class="cfg-btn cfg-btn-sec" id="cfgLimpar">Limpar cache e filtros salvos</button>' +
            '<button type="button" class="cfg-btn cfg-btn-perigo" id="cfgSair">Sair da conta</button></div></section>' +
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
        var itens = $$('button:not([disabled]),input:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])', painel)
            .filter(function (el) { return el.offsetParent !== null; });
        if (!itens.length) return;
        var primeiro = itens[0], ultimo = itens[itens.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }

    function abrirPainel() {
        montar();
        ultimoFoco = document.activeElement;
        perfil = null;
        painel.innerHTML = html();
        ligar();
        carregarPerfil();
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
    function irParaAba(nome) {
        $$('.cfg-abas [data-aba]', painel).forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-aba') === nome ? 'true' : 'false'); });
        $$('.cfg-pane', painel).forEach(function (s) { s.hidden = s.getAttribute('data-pane') !== nome; });
        var corpo = $('.cfg-corpo', painel); if (corpo) corpo.scrollTop = 0;
    }

    // dados da conta (e-mail, fase do jogo, data de criação) vêm do servidor
    function carregarPerfil() {
        api('/perfil').then(function (r) {
            var campoEmail = $('#cfgEmail', painel);
            if (!r.ok) {
                if (campoEmail) campoEmail.placeholder = 'Indisponível agora';
                var erro = $('#cfgPerfilErro', painel);
                if (erro) erro.textContent = r.status === 401 ? mensagemDeErro(r) : 'Não foi possível carregar os dados da conta agora.';
                return;
            }
            perfil = r.dados;
            if (perfil.avatar) guardarAvatarLocal(avatarValido(perfil.avatar));
            mostrarAvatar(perfil.avatar || (usuario() || {}).avatar);
            if ($('#cfgNome', painel)) $('#cfgNome', painel).value = perfil.nome || '';
            if ($('#cfgUser', painel)) $('#cfgUser', painel).value = perfil.user || '';
            if (campoEmail) { campoEmail.value = perfil.email || ''; campoEmail.disabled = false; campoEmail.placeholder = 'voce@email.com'; }
            var info = [];
            if (perfil.fase_jogo != null) info.push('<dt>Progresso no jogo</dt><dd>Fase ' + esc(perfil.fase_jogo) + '</dd>');
            if (dataBonita(perfil.criado_em)) info.push('<dt>Conta criada em</dt><dd>' + esc(dataBonita(perfil.criado_em)) + '</dd>');
            $('#cfgInfo', painel).innerHTML = info.join('');
            atualizarPerfilEstado();
        }).catch(function () {
            var campoEmail = $('#cfgEmail', painel);
            if (campoEmail) campoEmail.placeholder = 'Indisponível agora';
        });
        api('/favoritos').then(function (r) {
            if (r.ok && $('#cfgFavTexto', painel)) $('#cfgFavTexto', painel).textContent = (r.dados.favoritos || []).length + ' evento(s) salvo(s)';
        }).catch(function () { /* fica o número local */ });
        carregarConquistas();
    }

    // ── aba Conquistas: o que a conta já conseguiu no jogo (GET /jogo/progresso) ──
    function textoCampanha(fase, liberado) {
        if (liberado) return 'Jogo inteiro liberado nesta conta';
        if (fase > 20) return 'Campanha concluída: todas as 20 fases';
        var era = ERAS[Math.floor((fase - 1) / 5)] || ERAS[0];
        return 'Fase ' + (((fase - 1) % 5) + 1) + ' de ' + era + ' (' + (fase - 1) + ' de 20 fases concluídas)';
    }
    function desenharConquistas(feitas, fase, liberado, aviso) {
        var grade = $('#cfgConqGrade', painel), resumo = $('#cfgConqResumo', painel);
        if (!grade || !resumo) return;
        var total = CONQUISTAS.length;
        var n = CONQUISTAS.filter(function (c) { return feitas.indexOf(c.id) !== -1; }).length;
        resumo.innerHTML =
            '<div class="cfg-conq-contagem"><strong>' + n + '</strong><span>de ' + total + ' conquistas</span></div>' +
            '<div class="cfg-conq-barra" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + n + '">' +
            '<span style="width:' + Math.round(n / total * 100) + '%"></span></div>' +
            '<p class="cfg-dica">' + esc(textoCampanha(fase, liberado)) + '</p>' +
            (aviso ? '<p class="cfg-dica">' + esc(aviso) + '</p>' : '');
        grade.innerHTML = CONQUISTAS.map(function (c) {
            var ok = feitas.indexOf(c.id) !== -1;
            return '<li class="cfg-conq' + (ok ? ' cfg-conq-ok' : '') + '" data-nivel="' + c.nivel + '">' +
                '<img src="assets/conquistas/' + c.id + (ok ? '' : '-bloqueada') + '.webp" alt="" width="64" height="64" loading="lazy">' +
                '<div><strong>' + esc(c.nome) + '</strong><small>' + esc(c.desc) + '</small>' +
                '<span class="cfg-conq-nivel">' + NIVEIS[c.nivel] + (ok ? ' · Conquistada' : ' · Bloqueada') + '</span></div></li>';
        }).join('');
    }
    function carregarConquistas() {
        api('/jogo/progresso').then(function (r) {
            if (!painel) return;
            if (r.ok) {
                var c = r.dados.conquistas || {};
                desenharConquistas(Array.isArray(c) ? c : Object.keys(c), r.dados.fase_maxima || 1, !!r.dados.liberado_tudo);
                return;
            }
            // servidor sem a migração do jogo: mostra o que este navegador guardou
            var local = null;
            try {
                var u = usuario() || {};
                local = JSON.parse(localStorage.getItem('chronohistory_jogo_' + String(u.user || 'visitante').toLowerCase()) || 'null');
            } catch (_) {}
            var e = (local && local.estado) || {};
            desenharConquistas(e.conquistas || [], e.fase_maxima || 1, !!e.liberado,
                r.status === 503 ? 'Mostrando o que foi salvo neste navegador.' : 'Não foi possível carregar do servidor agora.');
        }).catch(function () {
            desenharConquistas([], 1, false, 'Sem conexão com o servidor.');
        });
    }

    // ── aba Perfil: só habilita "Salvar" quando algo mudou; pede a senha ao mudar usuário/e-mail ──
    function valoresDoPerfil() {
        var u = usuario() || {};
        return {
            nome: ((perfil && perfil.nome) || u.nome || '').trim(),
            user: ((perfil && perfil.user) || u.user || '').trim(),
            email: ((perfil && perfil.email) || '').trim().toLowerCase()
        };
    }
    function alteracoes() {
        var v = valoresDoPerfil(), m = {};
        var nome = $('#cfgNome', painel).value.replace(/\s+/g, ' ').trim();
        var user = $('#cfgUser', painel).value.trim();
        var email = $('#cfgEmail', painel).value.trim().toLowerCase();
        if (nome !== v.nome) m.nome = nome;
        if (user !== v.user) m.user = user;
        if (perfil && !$('#cfgEmail', painel).disabled && email !== v.email) m.email = email;
        return m;
    }
    function atualizarPerfilEstado() {
        var m = alteracoes();
        var precisaSenha = ('user' in m) || ('email' in m);
        $('#cfgConfirma', painel).hidden = !precisaSenha;
        $('#cfgSalvarPerfil', painel).disabled = !Object.keys(m).length;
    }
    function salvarPerfil() {
        var m = alteracoes(), erro = $('#cfgPerfilErro', painel), btn = $('#cfgSalvarPerfil', painel);
        erro.textContent = '';
        if ('nome' in m) {
            if (m.nome.length < 2) { erro.textContent = 'Informe um nome com pelo menos 2 letras.'; return; }
            if (!NOME_OK.test(m.nome)) { erro.textContent = 'O nome deve conter apenas letras e espaços.'; return; }
        }
        if ('user' in m && !USUARIO_OK.test(m.user)) { erro.textContent = 'O usuário deve ter de 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.'; return; }
        if ('email' in m && !EMAIL_OK.test(m.email)) { erro.textContent = 'Informe um e-mail em um formato válido (ex.: usuario@email.com).'; return; }
        var corpo = {};
        Object.keys(m).forEach(function (k) { corpo[k] = m[k]; });
        if (('user' in m) || ('email' in m)) {
            var senha = $('#cfgConfSenha', painel).value;
            if (!senha) { erro.textContent = 'Informe a senha atual para alterar o usuário ou o e-mail.'; $('#cfgConfSenha', painel).focus(); return; }
            corpo.senha_atual = senha;
        }
        var userAntigo = valoresDoPerfil().user;
        btn.disabled = true; btn.textContent = 'Salvando…';
        api('/perfil', 'PATCH', corpo).then(function (r) {
            if (!r.ok) { erro.textContent = mensagemDeErro(r); return; }
            var d = r.dados;
            perfil = Object.assign({}, perfil || {}, { nome: d.nome, user: d.user, email: d.email });
            if (d.avatar) perfil.avatar = d.avatar;
            // nome/usuário mudou: o servidor manda um token novo (usado quando o celular bloqueia o cookie)
            if (d.token) { try { localStorage.setItem('chronohistory_token', d.token); } catch (_) { /* segue */ } }
            try {
                var u = JSON.parse(localStorage.getItem('chronohistory_user') || '{}');
                u.nome = d.nome; u.user = d.user;
                localStorage.setItem('chronohistory_user', JSON.stringify(u));
            } catch (_) { /* segue */ }
            migrarFavoritosLocais(userAntigo, d.user);
            $('#cfgNomeTopo', painel).textContent = d.nome;
            $('#cfgUserTopo', painel).textContent = '@' + d.user;
            $('#cfgConfSenha', painel).value = '';
            avisar('Perfil atualizado!', 'sucesso');
        }).catch(function () { semConexao(); }).then(function () {
            btn.textContent = 'Salvar alterações';
            atualizarPerfilEstado();
        });
    }

    // ── aba Segurança: regras conferidas ao digitar ──
    function atualizarRegras() {
        var atual = $('#cfgSenhaAtual', painel).value, nova = $('#cfgSenhaNova', painel).value, conf = $('#cfgSenhaConf', painel).value;
        var regras = {
            tamanho: nova.length >= 8 && nova.length <= 20,
            conteudo: /[A-Za-z0-9À-ÖØ-öø-ÿ]/.test(nova),
            igual: nova !== '' && nova === conf
        };
        $$('#cfgRegras li', painel).forEach(function (li) { li.classList.toggle('cfg-ok', !!regras[li.getAttribute('data-regra')]); });
        $('#cfgSalvarSenha', painel).disabled = !(atual && regras.tamanho && regras.conteudo && regras.igual);
    }
    function salvarSenha() {
        var atual = $('#cfgSenhaAtual', painel), nova = $('#cfgSenhaNova', painel), conf = $('#cfgSenhaConf', painel);
        var btn = $('#cfgSalvarSenha', painel), erro = $('#cfgSenhaErro', painel);
        erro.textContent = '';
        btn.disabled = true; btn.textContent = 'Alterando…';
        api('/alterar-senha', 'POST', { senha_atual: atual.value, nova_senha: nova.value }).then(function (r) {
            if (!r.ok) { erro.textContent = mensagemDeErro(r); return; }
            atual.value = nova.value = conf.value = '';
            avisar('Senha alterada com sucesso!', 'sucesso');
        }).catch(function () { semConexao(); }).then(function () {
            btn.textContent = 'Alterar senha';
            atualizarRegras();
        });
    }

    // ── aba Dados: baixar tudo o que a conta guarda ──
    function baixarMeusDados() {
        var btn = $('#cfgBaixar', painel);
        btn.disabled = true;
        Promise.all([
            api('/perfil').catch(function () { return null; }),
            api('/favoritos').catch(function () { return null; }),
            api('/preferencias').catch(function () { return null; })
        ]).then(function (rs) {
            var perfilR = rs[0] && rs[0].ok ? rs[0].dados : null;
            var dados = {
                gerado_em: new Date().toISOString(),
                perfil: perfilR ? { user: perfilR.user, nome: perfilR.nome, email: perfilR.email, avatar: perfilR.avatar || null, fase_jogo: perfilR.fase_jogo, criado_em: perfilR.criado_em } : null,
                favoritos: rs[1] && rs[1].ok ? rs[1].dados.favoritos : null,
                preferencias: rs[2] && rs[2].ok ? rs[2].dados.preferencias : P.ler()
            };
            var blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'chronohistory-meus-dados.json';
            document.body.appendChild(a);
            a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
            avisar('Arquivo com os seus dados baixado.', 'sucesso');
        }).then(function () { btn.disabled = false; });
    }

    function ligar() {
        $('#cfgFechar', painel).addEventListener('click', fecharPainel);

        // abas (setas esquerda/direita trocam de aba)
        var abas = $$('.cfg-abas [data-aba]', painel);
        abas.forEach(function (b, i) {
            b.addEventListener('click', function () { irParaAba(b.getAttribute('data-aba')); });
            b.addEventListener('keydown', function (e) {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                var alvo = abas[(i + (e.key === 'ArrowRight' ? 1 : abas.length - 1)) % abas.length];
                alvo.focus(); irParaAba(alvo.getAttribute('data-aba'));
            });
        });

        // ícone de perfil (grupo de opções: clique, ou setas para andar entre os emblemas)
        var opcoesAvatar = $$('.cfg-avatar-op', painel);
        opcoesAvatar.forEach(function (b, i) {
            b.addEventListener('click', function () { escolherAvatar(b.getAttribute('data-avatar')); });
            b.addEventListener('keydown', function (e) {
                var passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                if (!passo) return;
                e.preventDefault();
                var alvo = opcoesAvatar[(i + passo + opcoesAvatar.length) % opcoesAvatar.length];
                alvo.focus();
                escolherAvatar(alvo.getAttribute('data-avatar'));
            });
        });

        // perfil
        ['#cfgNome', '#cfgUser', '#cfgEmail'].forEach(function (id) { $(id, painel).addEventListener('input', atualizarPerfilEstado); });
        $('#cfgSalvarPerfil', painel).addEventListener('click', salvarPerfil);
        painel.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && e.target.matches('#cfgNome,#cfgUser,#cfgEmail,#cfgConfSenha') && !$('#cfgSalvarPerfil', painel).disabled) salvarPerfil();
            if (e.key === 'Enter' && e.target.matches('#cfgSenhaAtual,#cfgSenhaNova,#cfgSenhaConf') && !$('#cfgSalvarSenha', painel).disabled) salvarSenha();
        });

        // senha
        ['#cfgSenhaAtual', '#cfgSenhaNova', '#cfgSenhaConf'].forEach(function (id) { $(id, painel).addEventListener('input', atualizarRegras); });
        $('#cfgSalvarSenha', painel).addEventListener('click', salvarSenha);
        ligarOlhos(painel);

        // aparência
        $('#cfgTema', painel).addEventListener('click', function (e) {
            var b = e.target.closest('[data-tema]');
            if (!b) return;
            definirTema(b.getAttribute('data-tema') === 'claro');
            $$('#cfgTema .cfg-op', painel).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            agendarEnvio();
        });
        $('#cfgFontes', painel).addEventListener('click', function (e) {
            var b = e.target.closest('[data-fonte]');
            if (!b) return;
            mudarPreferencia({ fonte: Number(b.getAttribute('data-fonte')) });
            $$('.cfg-fonte', painel).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        });
        $('#cfgEspaco', painel).addEventListener('click', function (e) {
            var b = e.target.closest('[data-espaco]');
            if (!b) return;
            mudarPreferencia({ espacamento: b.getAttribute('data-espaco') });
            $$('#cfgEspaco .cfg-op', painel).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        });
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
        $('#cfgBaixar', painel).addEventListener('click', baixarMeusDados);
        $('#cfgLimpar', painel).addEventListener('click', function () {
            ['chronohistory_eventos_v1', 'chronohistory_geo_v1', 'chronohistory_tl_prefs_v1', 'chronohistory_gal_prefs_v1']
                .forEach(function (k) { try { localStorage.removeItem(k); } catch (_) { /* segue */ } });
            avisar('Cache e filtros salvos foram limpos.', 'sucesso');
        });
        $('#cfgSair', painel).addEventListener('click', function (e) {
            if (typeof fazerLogout === 'function') fazerLogout({ preventDefault: function () { }, currentTarget: e.currentTarget });
        });
    }

    // ── aviso obrigatório: o administrador redefiniu a sua senha ──
    // O servidor avisa em /login e em /me (senha_redefinida). A janela não fecha: só some
    // depois que a pessoa cria uma senha nova (a temporária que o administrador passou
    // vale como "senha atual").
    var avisoSenhaAberto = false;
    function mostrarAvisoSenhaRedefinida() {
        if (avisoSenhaAberto) return;
        avisoSenhaAberto = true;
        function campoSenha(id, rotulo, auto) {
            return '<div class="cfg-campo"><label for="' + id + '">' + rotulo + '</label>' +
                '<div class="cfg-senha"><input type="password" id="' + id + '" autocomplete="' + auto + '" maxlength="30">' +
                botaoOlho(id) + '</div></div>';
        }
        var ov = document.createElement('div');
        ov.className = 'cfg-aviso';
        ov.setAttribute('role', 'alertdialog');
        ov.setAttribute('aria-modal', 'true');
        ov.setAttribute('aria-labelledby', 'avTitulo');
        ov.setAttribute('aria-describedby', 'avTexto');
        ov.innerHTML =
            '<div class="cfg-aviso-caixa">' +
            '<div class="cfg-aviso-icone"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>' +
            '<h2 id="avTitulo">Sua senha foi redefinida</h2>' +
            '<p id="avTexto">O administrador redefiniu a sua senha. Por segurança, crie agora uma senha nova — só você deve saber qual é. Use a senha temporária que ele te passou no primeiro campo.</p>' +
            campoSenha('avAtual', 'Senha temporária (a que o administrador te passou)', 'current-password') +
            campoSenha('avNova', 'Nova senha', 'new-password') +
            campoSenha('avConf', 'Repita a nova senha', 'new-password') +
            '<ul class="cfg-regras" id="avRegras">' +
            '<li data-regra="tamanho">De 8 a 20 caracteres</li>' +
            '<li data-regra="conteudo">Pelo menos uma letra ou número</li>' +
            '<li data-regra="igual">As duas senhas novas são iguais</li></ul>' +
            '<p class="cfg-erro" id="avErro" role="alert"></p>' +
            '<div class="cfg-aviso-botoes"><button type="button" class="cfg-btn" id="avSalvar" disabled>Salvar nova senha</button>' +
            '<button type="button" class="cfg-btn cfg-btn-sec" id="avSair">Sair da conta</button></div></div>';
        document.body.appendChild(ov);
        document.body.style.overflow = 'hidden';

        var atual = $('#avAtual', ov), nova = $('#avNova', ov), conf = $('#avConf', ov), salvar = $('#avSalvar', ov), erro = $('#avErro', ov);
        function conferir() {
            var r = {
                tamanho: nova.value.length >= 8 && nova.value.length <= 20,
                conteudo: /[A-Za-z0-9À-ÖØ-öø-ÿ]/.test(nova.value),
                igual: nova.value !== '' && nova.value === conf.value
            };
            $$('#avRegras li', ov).forEach(function (li) { li.classList.toggle('cfg-ok', !!r[li.getAttribute('data-regra')]); });
            salvar.disabled = !(atual.value && r.tamanho && r.conteudo && r.igual);
        }
        [atual, nova, conf].forEach(function (c) { c.addEventListener('input', conferir); });
        ligarOlhos(ov);
        function enviar() {
            if (salvar.disabled) return;
            erro.textContent = '';
            salvar.disabled = true; salvar.textContent = 'Salvando…';
            api('/alterar-senha', 'POST', { senha_atual: atual.value, nova_senha: nova.value }).then(function (r) {
                if (!r.ok) { erro.textContent = mensagemDeErro(r); return; }
                ov.remove();
                document.body.style.overflow = '';
                avisoSenhaAberto = false;
                avisar('Senha nova criada! Obrigado.', 'sucesso');
            }).catch(function () { semConexao(); }).then(function () {
                if (document.body.contains(ov)) { salvar.textContent = 'Salvar nova senha'; conferir(); }
            });
        }
        salvar.addEventListener('click', enviar);
        ov.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && e.target.matches('input')) enviar();
            else if (e.key === 'Escape') e.preventDefault(); // não dá para fechar sem trocar a senha
            else if (e.key === 'Tab') {
                var itens = $$('input,button:not([disabled])', ov);
                var primeiro = itens[0], ultimo = itens[itens.length - 1];
                if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
                else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
            }
        });
        $('#avSair', ov).addEventListener('click', function (e) {
            if (typeof fazerLogout === 'function') fazerLogout({ preventDefault: function () { }, currentTarget: e.currentTarget });
        });
        atual.focus();
    }

    // Nos testes (Node + jsdom) o arquivo é avaliado com `module` definido: expõe as funções puras.
    // No navegador `module` não existe e esta linha não faz nada.
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            mensagemDeErro: mensagemDeErro, dataBonita: dataBonita, migrarFavoritosLocais: migrarFavoritosLocais,
            favoritosLocais: favoritosLocais, botaoOlho: botaoOlho, alternarOlho: alternarOlho,
            avatarValido: avatarValido, caminhoAvatar: caminhoAvatar, AVATARES: AVATARES,
            USUARIO_OK: USUARIO_OK, EMAIL_OK: EMAIL_OK, NOME_OK: NOME_OK, OLHO: OLHO, OLHO_RISCADO: OLHO_RISCADO
        };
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
                if (s.senha_redefinida) mostrarAvisoSenhaRedefinida();
            });
        }
    });
})();
