// =====================================================================
// EXT_PONTE_SITE — conversa do jogo (HTML5) com a página do site
// A página jogo.html (js/jogo-ponte.js) define window.chJogoEstado e
// window.chJogoSalvar. Fora do site (ou numa exportação sem a página),
// estas funções avisam que a ponte não existe e o jogo salva só localmente.
// =====================================================================

/// 1 se a página do site oferece a ponte de progresso
function ch_ponte_disponivel() {
    return (typeof window !== "undefined" && typeof window.chJogoEstado === "function") ? 1 : 0;
}

/// Progresso da conta em texto JSON, ou "" enquanto ainda está carregando
function ch_ponte_estado() {
    try {
        if (typeof window !== "undefined" && typeof window.chJogoEstado === "function") {
            var t = window.chJogoEstado();
            return (typeof t === "string") ? t : "";
        }
    } catch (e) {}
    return "";
}

/// Entrega o progresso novo (texto JSON) para a página guardar na conta
function ch_ponte_salvar(json) {
    try {
        if (typeof window !== "undefined" && typeof window.chJogoSalvar === "function") {
            return window.chJogoSalvar(String(json)) ? 1 : 0;
        }
    } catch (e) {}
    return 0;
}
