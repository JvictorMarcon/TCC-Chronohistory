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

/// 1 se o aparelho tem tela de toque como entrada principal (celular/tablet).
/// O GameMaker HTML5 pode achar que um iPad é "Mac" (o iPadOS se apresenta assim),
/// então os botões de toque do jogo perguntam direto ao navegador.
function ch_tela_toque() {
    try {
        if (typeof window === "undefined" || typeof navigator === "undefined") return 0;
        var toques = navigator.maxTouchPoints || 0;
        var grosso = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
        return (toques > 0 && grosso) ? 1 : 0;
    } catch (e) {}
    return 0;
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
