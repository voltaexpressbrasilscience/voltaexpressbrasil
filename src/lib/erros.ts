/**
 * erros.ts — traduz erros técnicos (Supabase, rede, banco) em mensagens claras para o usuário.
 * v3 (T1.3): nenhuma tela mostra texto técnico em inglês ou código de erro.
 *
 * As mensagens que as funções do banco já levantam em português (ex.: "A data fim já passou.")
 * são mantidas como estão: foram escritas para o usuário.
 */

import { SENHA_MINIMA } from "@/lib/senha";

type ErroComMensagem = { message?: unknown; code?: unknown };

/** Pega o texto do erro, seja Error, erro do Supabase ({ message, code }) ou string. */
export function textoDoErro(err: unknown): string {
  if (!err) return "";
  if (typeof err === "string") return err;
  const msg = (err as ErroComMensagem).message;
  return typeof msg === "string" ? msg : "";
}

/** Não diz qual dado foi recusado nem que ele já tem conta: quem lê pode ser um estranho testando CPF ou e-mail. */
export const CONFIRA_OS_DADOS = "Confira os dados. Se você já tem conta, entre ou recupere a senha.";

const TRADUCOES: Array<[RegExp, string]> = [
  [/failed to fetch|networkerror|load failed|network request failed/i, "Sem conexão com o servidor. Confira a internet e tente de novo."],
  [/invalid login credentials/i, "E-mail ou senha incorretos."],
  [/signups? not allowed/i, "O cadastro de contas novas está fechado agora. Quem já tem conta pode entrar."],
  [/email not confirmed/i, "Confirme seu e-mail pelo link que enviamos antes de entrar."],
  [/user already registered|already been registered/i, CONFIRA_OS_DADOS],
  [/vt_usuario_documento_key|duplicate key.*documento/i, CONFIRA_OS_DADOS],
  [/vt_usuario_cnpj|duplicate key.*cnpj/i, CONFIRA_OS_DADOS],
  [/password should be at least|password.*(short|characters)/i, `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`],
  [/password is known to be weak|easy to guess/i, "Esta senha é fácil de adivinhar. Escolha outra."],
  // O gatilho que cria o perfil falhou. O caso conhecido é o CPF repetido.
  [/database error saving new user/i, CONFIRA_OS_DADOS],
  [/same.*password|new password should be different/i, "A nova senha precisa ser diferente da atual."],
  [/rate limit|too many requests|security purposes/i, "Muitas tentativas seguidas. Aguarde um minuto e tente de novo."],
  [/jwt expired|invalid jwt|refresh token/i, "Sua sessão expirou. Entre de novo para continuar."],
  [/permission denied|not authorized|row-level security/i, "Você não tem permissão para esta ação. Entre com a conta certa."],
  [/does not exist|could not find the function/i, "Este recurso ainda não está disponível. Avise o suporte da Volta Express."],
  [/payload too large|exceeded the maximum allowed size/i, "Arquivo grande demais. Envie uma imagem de até 2 MB."],
  [/invalid input syntax|violates check constraint|value too long/i, "Algum campo está com formato inválido. Revise os dados e tente de novo."],
];

/** A pessoa já entrou e pôs no Perfil um CPF que é de outra conta. */
export const cpfDeOutraConta = (err: unknown) => /vt_usuario_documento_key|duplicate key.*documento/i.test(textoDoErro(err));

/** O banco respondeu sem erro, mas não alterou nenhuma linha (por exemplo, a sessão venceu). */
export const NADA_GRAVADO = "Nada foi alterado. Saia, entre de novo e tente outra vez.";

/** A conta existe e a senha está certa, mas falta abrir o link do e-mail. */
export const faltaConfirmarEmail = (err: unknown) =>
  (err as ErroComMensagem | null)?.code === "email_not_confirmed" || /email not confirmed/i.test(textoDoErro(err));

/** Mensagem pronta para o usuário. `padrao` é usado quando o erro não é reconhecido. */
export function mensagemErro(err: unknown, padrao = "Algo deu errado. Tente de novo em instantes."): string {
  const texto = textoDoErro(err).trim();
  if (!texto) return padrao;
  if (texto === NADA_GRAVADO) return NADA_GRAVADO; // sem acento: não passaria na regra das mensagens em português, abaixo
  for (const [padraoErro, mensagem] of TRADUCOES) {
    if (padraoErro.test(texto)) return mensagem;
  }
  // Mensagens do próprio banco (RAISE EXCEPTION) já vêm em português e terminam com ponto.
  if (/[áéíóúãõç]/i.test(texto) && texto.length <= 160) return texto;
  return padrao;
}
