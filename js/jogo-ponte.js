/* ============================================================
   CHRONOHISTORY — PONTE ENTRE O SITE E O JOGO (jogo.html)

   O jogo (html5game) não conversa direto com o servidor: ele chama duas
   funções desta página, através da extensão "ext_ponte_site" do GameMaker:

     chJogoEstado()      -> texto JSON com o progresso, ou "" enquanto carrega
     chJogoSalvar(json)  -> recebe o progresso novo do jogo e guarda

   Progresso = { logado, liberado, fase_maxima, conquistas: [ids], dados: {...} }
     • fase_maxima: maior fase liberada da campanha (1 a 21; 21 = zerou)
     • liberado: conta com o jogo todo liberado (adm principal e contas
       marcadas no painel do administrador)
     • dados: o "save" do jogo (moedas, skins, diário, contadores)

   Servidor: GET/PUT /jogo/progresso (mesma sessão do site).
   Sem servidor (fora do ar, sem a migração 004 ou sem internet) o progresso
   fica guardado neste navegador e é enviado na próxima vez que der certo.
   Carregado antes do motor do jogo e depois de js/auth.js.
   ============================================================ */
(function () {
    'use strict';

    var BASE = typeof AUTH_API_BASE !== 'undefined' ? AUTH_API_BASE : 'https://backend-tcc-cronohistory.onrender.com';
    var PREFIXO = 'chronohistory_jogo_';
    var ESPERA_ENVIO = 1500;   // agrupa vários salvamentos seguidos em um envio

    var estado = null;          // progresso atual (null = ainda carregando)
    var chaveLocal = PREFIXO + 'visitante';
    var timerEnvio = null;
    var pendente = false;       // há algo salvo aqui que o servidor ainda não recebeu
    var servidorAceita = false; // o servidor respondeu 200 no carregamento

    function lerUsuario() {
        try { return typeof lerUsuarioLocal === 'function' ? lerUsuarioLocal() : null; } catch (_) { return null; }
    }
    function cabecalhos(json) {
        var h = {};
        if (json) h['Content-Type'] = 'application/json';
        try {
            // o login do administrador principal guarda um token (cookies de terceiros podem estar bloqueados)
            var token = localStorage.getItem('chronohistory_token');
            if (token) h['Authorization'] = 'Bearer ' + token;
        } catch (_) {}
        return h;
    }
    function lerLocal() {
        try { return JSON.parse(localStorage.getItem(chaveLocal) || 'null'); } catch (_) { return null; }
    }
    function gravarLocal() {
        try { localStorage.setItem(chaveLocal, JSON.stringify({ estado: estado, pendente: pendente })); } catch (_) {}
    }
    function vazio(logado) {
        return { logado: !!logado, liberado: false, fase_maxima: 1, conquistas: [], dados: {} };
    }
    function listaConquistas(c) {
        if (Array.isArray(c)) return c.slice();
        if (c && typeof c === 'object') return Object.keys(c);
        return [];
    }
    // junta dois progressos sem nunca perder nada: fase só sobe, conquistas só se somam
    function mesclar(base, novo) {
        var r = {
            logado: base.logado, liberado: base.liberado,
            fase_maxima: Math.max(base.fase_maxima || 1, novo.fase_maxima || 1),
            conquistas: listaConquistas(base.conquistas),
            dados: novo.dados && Object.keys(novo.dados).length ? novo.dados : (base.dados || {})
        };
        listaConquistas(novo.conquistas).forEach(function (id) { if (r.conquistas.indexOf(id) === -1) r.conquistas.push(id); });
        return r;
    }

    function enviar(final) {
        clearTimeout(timerEnvio);
        if (!estado || !estado.logado || estado.liberado || !servidorAceita) return;
        var corpo = JSON.stringify({ fase_maxima: estado.fase_maxima, conquistas: estado.conquistas, dados: estado.dados });
        fetch(BASE + '/jogo/progresso', {
            method: 'PUT', credentials: 'include', headers: cabecalhos(true), body: corpo,
            keepalive: !!final && corpo.length < 60000
        }).then(function (r) {
            if (r.ok) { pendente = false; gravarLocal(); }
        }).catch(function () { /* fica pendente: vai na próxima */ });
    }
    function agendarEnvio() { clearTimeout(timerEnvio); timerEnvio = setTimeout(enviar, ESPERA_ENVIO); }

    function carregar() {
        var u = lerUsuario();
        chaveLocal = PREFIXO + (u && u.user ? String(u.user).toLowerCase() : 'visitante');
        var local = lerLocal();

        return fetch(BASE + '/jogo/progresso', { credentials: 'include', cache: 'no-store', headers: cabecalhos(false) })
            .then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; });
            })
            .then(function (res) {
                if (res.r.ok) {
                    servidorAceita = true;
                    var doServidor = {
                        logado: true, liberado: !!res.j.liberado_tudo,
                        fase_maxima: res.j.fase_maxima || 1,
                        conquistas: listaConquistas(res.j.conquistas), dados: res.j.dados || {}
                    };
                    // algo jogado aqui sem conseguir enviar: soma com o que veio do servidor
                    if (local && local.pendente && local.estado && !doServidor.liberado) {
                        estado = mesclar(doServidor, local.estado);
                        pendente = true;
                        agendarEnvio();
                    } else {
                        estado = doServidor;
                    }
                } else if (res.r.status === 401) {
                    // visitante: progresso só neste navegador
                    chaveLocal = PREFIXO + 'visitante';
                    var v = lerLocal();
                    estado = (v && v.estado) ? v.estado : vazio(false);
                    estado.logado = false; estado.liberado = false;
                } else {
                    // servidor sem a migração 004 ou com erro: usa o que ficou guardado aqui
                    estado = (local && local.estado) ? local.estado : vazio(!!u);
                }
                gravarLocal();
            })
            .catch(function () {
                estado = (local && local.estado) ? local.estado : vazio(!!u);
            });
    }

    // ── funções chamadas pelo jogo ────────────────────────────
    window.chJogoEstado = function () {
        if (!estado) return '';
        return JSON.stringify({
            logado: estado.logado, liberado: estado.liberado,
            fase_maxima: estado.fase_maxima, conquistas: listaConquistas(estado.conquistas),
            dados: estado.dados || {}
        });
    };

    window.chJogoSalvar = function (texto) {
        var novo;
        try { novo = JSON.parse(texto); } catch (_) { return 0; }
        if (!novo || typeof novo !== 'object') return 0;
        if (!estado) estado = vazio(false);
        if (estado.liberado) return 1; // conta liberada: nada a guardar
        estado = mesclar(estado, novo);
        pendente = true;
        gravarLocal();
        agendarEnvio();
        return 1;
    };

    // ao sair da página, envia o que faltou
    window.addEventListener('pagehide', function () { if (pendente) enviar(true); });

    window.chJogoPonte = { carregar: carregar, estado: function () { return estado; } };
    window.chJogoPonte.pronto = carregar();
})();
