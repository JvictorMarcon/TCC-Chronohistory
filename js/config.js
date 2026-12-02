/* 1) Sessão no celular: envia o token do login para a API (vale em produção; ver abaixo).
   2) Ajuda para testar o site no seu computador. Só age em localhost/127.0.0.1.

   O site usa o servidor de produção (Render). Quando ele não responde ao site
   aberto localmente (CORS, sem internet ou servidor dormindo demais), as chamadas
   são repetidas automaticamente no servidor local (mesmo host, porta 5000:
   `python app.py` na pasta do backend).

   Forçar um lado (vale até fechar a aba):
     ?api=local        → usa sempre o servidor local (porta 5000)
     ?api=local:5001   → idem, em outra porta (se a 5000 estiver ocupada)
     ?api=prod         → volta para o de produção
   Exemplo: http://localhost:5502/linha-do-tempo.html?api=local:5001 */

/* SESSÃO NO CELULAR (vale também em produção).
   O site (Vercel) e a API (Render) ficam em domínios diferentes e muitos celulares
   (Safari/iPhone, Chrome com cookies de terceiros bloqueados, modo anônimo) não
   enviam o cookie de sessão. Aí ações como trocar a foto do perfil davam
   "Não foi possível confirmar sua sessão". O login guarda um token
   (chronohistory_token) e aqui ele vai junto, no cabeçalho Authorization, em toda
   chamada para a API; o servidor usa o token quando o cookie não chega. */
(function () {
    'use strict';
    var original = window.fetch && window.fetch.bind(window);
    if (!original) return;

    function ehApi(url) {
        if (/^https:\/\/backend-tcc-cronohistory\.onrender\.com\//.test(url)) return true;
        // servidor local de testes (python app.py) em outra porta do mesmo PC
        var m = /^http:\/\/(localhost|127\.0\.0\.1):(\d+)\//.exec(url);
        return !!m && m[2] !== window.location.port;
    }
    function tokenGuardado() {
        try {
            var t = localStorage.getItem('chronohistory_token') || '';
            return t.split('.').length === 3 ? t : ''; // só um token de verdade (JWT)
        } catch (_) { return ''; }
    }

    window.fetch = function (entrada, opcoes) {
        try {
            var url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || String(entrada);
            var token = ehApi(url) && tokenGuardado();
            if (token) {
                opcoes = Object.assign({}, opcoes);
                var cab = new Headers(opcoes.headers || (entrada && entrada.headers) || undefined);
                if (!cab.has('Authorization')) {
                    cab.set('Authorization', 'Bearer ' + token);
                    opcoes.headers = cab;
                }
            }
        } catch (_) { /* segue sem o token */ }
        return original(entrada, opcoes);
    };
})();

(function () {
    'use strict';
    var host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return;

    var PROD = 'https://backend-tcc-cronohistory.onrender.com';
    var PORTA_PADRAO = '5000';
    var CHAVE = 'chronohistory_api_modo';
    var original = window.fetch.bind(window);

    function lerModo() { try { return sessionStorage.getItem(CHAVE); } catch (_) { return null; } }
    function gravarModo(m) { try { if (m) sessionStorage.setItem(CHAVE, m); else sessionStorage.removeItem(CHAVE); } catch (_) { /* ignora */ } }

    // modo guardado: 'local' (porta padrão) ou 'local:PORTA'
    function enderecoLocal() {
        var m = /^local(?::(\d{2,5}))?$/.exec(lerModo() || '');
        return 'http://' + host + ':' + ((m && m[1]) || PORTA_PADRAO);
    }

    var forcado = new URLSearchParams(window.location.search).get('api');
    if (forcado === 'prod') gravarModo(null);
    else if (forcado && /^local(:\d{2,5})?$/.test(forcado)) gravarModo(forcado);

    function selo() {
        if (document.getElementById('ch-api-local')) return;
        var s = document.createElement('button');
        s.id = 'ch-api-local';
        s.type = 'button';
        s.textContent = 'Servidor local (' + enderecoLocal().replace('http://', '') + ') · clique para voltar ao de produção';
        s.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483000;padding:6px 12px;border-radius:999px;border:1px solid #C9A227;background:rgba(20,15,12,.92);color:#F5E6C8;font:600 11px/1.2 Inter,system-ui,sans-serif;cursor:pointer;opacity:.9';
        s.addEventListener('click', function () {
            gravarModo(null);
            var u = new URL(window.location.href);
            u.searchParams.set('api', 'prod'); // tira o ?api=local da URL, senão ele forçaria o local de novo
            window.location.href = u.toString();
        });
        (document.body || document.documentElement).appendChild(s);
    }
    function mostrarSelo() {
        if (document.body) selo(); else document.addEventListener('DOMContentLoaded', selo);
    }

    window.fetch = function (entrada, opcoes) {
        var url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
        if (url.indexOf(PROD) !== 0) return original(entrada, opcoes);

        var local = enderecoLocal() + url.slice(PROD.length);
        if (lerModo()) { mostrarSelo(); return original(local, opcoes); }

        return original(entrada, opcoes).catch(function (erro) {
            // erro de rede/CORS: tenta o servidor local; se ele também não estiver no ar, devolve o erro original
            return original(local, opcoes).then(function (resp) {
                gravarModo('local');
                mostrarSelo();
                return resp;
            }, function () { throw erro; });
        });
    };

    if (lerModo()) mostrarSelo();
})();
