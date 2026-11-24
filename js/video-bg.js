/* Vídeo de fundo (404 e linha do tempo).
   O vídeo só começa a baixar DEPOIS que a página terminou de carregar, para
   não competir com o conteúdo, e não baixa de jeito nenhum em conexão lenta,
   com "economizar dados" ou "reduzir movimento": nesses casos fica só a
   imagem de capa (poster), que já é bonita e pesa ~60 KB. */
(function () {
  "use strict";
  var video = document.querySelector("video[data-video-bg]");
  if (!video) return;

  var conexao = navigator.connection || {};
  var fraca = conexao.saveData || /(^|-)2g$/.test(conexao.effectiveType || "");
  var reduzir = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (fraca || reduzir) return;

  function iniciar() {
    var fonte = document.createElement("source");
    fonte.src = video.getAttribute("data-src");
    fonte.type = "video/mp4";
    video.appendChild(fonte);
    video.load();
    var p = video.play();
    if (p && p.catch) p.catch(function () { /* autoplay bloqueado: segue com a capa */ });
  }

  if (document.readyState === "complete") iniciar();
  else window.addEventListener("load", iniciar, { once: true });
})();
