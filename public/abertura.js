/*
 * C7: mostra a abertura da home (o <template id="abertura"> do index.html) enquanto o código da plataforma baixa.
 * Só na página inicial. Nas outras telas, o template fica parado e a foto dele não é baixada.
 * Fica fora do index.html para continuar valendo quando a CSP bloquear script embutido.
 */
(function () {
  if (location.pathname !== "/") return;
  var modelo = document.getElementById("abertura");
  var raiz = document.getElementById("root");
  // Se a plataforma já montou a tela, não há o que mostrar.
  if (modelo && modelo.content && raiz && !raiz.firstChild) raiz.appendChild(modelo.content.cloneNode(true));
})();
