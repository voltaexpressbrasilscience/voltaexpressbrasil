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
  if (!modelo || !modelo.content || !raiz || raiz.firstChild) return;
  raiz.appendChild(modelo.content.cloneNode(true));
  var abertura = raiz.firstElementChild;

  // C6: se o código não vier, a abertura pareceria uma página pronta e sem saída. Quando a plataforma monta, ela tira
  // a abertura do lugar, e este aviso não aparece.
  setTimeout(function () {
    if (abertura.parentNode !== raiz) return;
    var lugar = abertura.querySelector("[data-lugar-dos-botoes]");
    abertura.removeAttribute("aria-busy"); // com ele, o leitor de tela poderia calar o aviso
    var aviso = document.createElement("p");
    aviso.setAttribute("role", "alert");
    aviso.className = "text-lg text-white";
    aviso.textContent = "A página não terminou de abrir.";
    var botao = document.createElement("button");
    botao.type = "button";
    botao.className = "min-h-12 rounded-md bg-accent px-4 text-sm font-medium text-accent-foreground";
    botao.textContent = "Tentar de novo";
    botao.onclick = function () { location.reload(); };
    lugar.replaceChildren(aviso, botao);
  }, 10000);
})();
