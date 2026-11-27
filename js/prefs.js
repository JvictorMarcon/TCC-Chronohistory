/* Preferências de leitura do site (tamanho da fonte, animações, partículas).
   Fica no <head>, sem defer, para aplicar ANTES da página aparecer (sem "pulo" de
   tamanho). O painel de configurações (js/configuracoes.js) usa estas funções. */
(function () {
    'use strict';
    var CHAVE = 'chronohistory_prefs_v1';
    var FONTES = [90, 100, 115, 130];

    function ler() {
        try {
            var p = JSON.parse(localStorage.getItem(CHAVE));
            return p && typeof p === 'object' ? p : {};
        } catch (_) { return {}; }
    }

    function aplicar(p) {
        var raiz = document.documentElement;
        var fonte = FONTES.indexOf(p.fonte) !== -1 ? p.fonte : 100;
        raiz.style.fontSize = fonte === 100 ? '' : fonte + '%';
        if (p.reduzirMovimento) raiz.setAttribute('data-reduzir-movimento', ''); else raiz.removeAttribute('data-reduzir-movimento');
        if (p.particulas === false) raiz.setAttribute('data-sem-particulas', ''); else raiz.removeAttribute('data-sem-particulas');
        if (p.espacamento === 'amplo') raiz.setAttribute('data-espacamento', 'amplo'); else raiz.removeAttribute('data-espacamento');
        try { document.dispatchEvent(new CustomEvent('chronohistory:prefs', { detail: p })); } catch (_) { /* navegador antigo */ }
    }

    function salvar(parcial) {
        var p = ler();
        for (var k in parcial) if (Object.prototype.hasOwnProperty.call(parcial, k)) p[k] = parcial[k];
        try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch (_) { /* sem espaço/modo privado: vale só nesta página */ }
        aplicar(p);
        return p;
    }

    // regras que dependem dos atributos acima (um <style> pequeno, injetado uma vez)
    var estilo = document.createElement('style');
    estilo.id = 'ch-prefs-style';
    estilo.textContent =
        ':root[data-reduzir-movimento] *,:root[data-reduzir-movimento] *::before,:root[data-reduzir-movimento] *::after{' +
        'animation-duration:.001ms!important;animation-delay:0s!important;animation-iteration-count:1!important;' +
        'transition-duration:.001ms!important;transition-delay:0s!important;scroll-behavior:auto!important}' +
        ':root[data-sem-particulas] .medieval-particle{display:none!important}' +
        ':root[data-espacamento="amplo"] p,:root[data-espacamento="amplo"] li{line-height:1.95!important}';
    (document.head || document.documentElement).appendChild(estilo);

    window.chronohistoryPrefs = { ler: ler, salvar: salvar, aplicar: aplicar, FONTES: FONTES };
    aplicar(ler());
})();
