/*
 * C8: o nome de cada tela na aba do navegador. Quem usa leitor de tela ou tem várias abas abertas sabe onde está.
 * Rota nova em App.tsx entra aqui também: src/test/titulo-da-aba.test.tsx falha se faltar.
 */
const MARCA = "Volta Express";

/* O mesmo do index.html, que é o que buscadores e prévias leem. */
const INICIO = "Volta Express | Frete de retorno: o caminhão que voltaria vazio leva a sua carga";

export const TITULOS: Record<string, string> = {
  "/": INICIO,
  "/buscar": `Oportunidades | ${MARCA}`,
  "/criar-anuncio": `Criar anúncio | ${MARCA}`,
  "/matching": `Match de frete | ${MARCA}`,
  "/painel": `Meu painel | ${MARCA}`,
  "/perfil": `Meu perfil | ${MARCA}`,
  "/login": `Entrar | ${MARCA}`,
  "/cadastro": `Criar conta | ${MARCA}`,
  "/completar-cadastro": `Terminar o cadastro | ${MARCA}`,
  "/esqueci-senha": `Recuperar senha | ${MARCA}`,
  "/reset-password": `Redefinir senha | ${MARCA}`,
  "/privacidade": `Política de Privacidade | ${MARCA}`,
  "/termos": `Termos de Uso | ${MARCA}`,
};

export const TITULO_NAO_ENCONTRADA = `Página não encontrada | ${MARCA}`;

/* O roteador aceita maiúsculas e a barra no fim; o título também. */
export function tituloDaTela(caminho: string): string {
  const rota = caminho.toLowerCase().replace(/\/+$/, "") || "/";
  return TITULOS[rota] ?? TITULO_NAO_ENCONTRADA;
}
