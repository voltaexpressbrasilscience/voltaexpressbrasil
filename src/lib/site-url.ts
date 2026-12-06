/*
 * site-url.ts — o endereço público da plataforma, para os links dos e-mails de login.
 * Não usa window.location.origin: o e-mail precisa levar ao domínio oficial,
 * mesmo quando a ação parte de um endereço de preview ou do endereço antigo.
 */
export const SITE_URL_PADRAO = "https://voltaexpress.com.br";

// VITE_SITE_URL troca o domínio (ex.: http://localhost:8080 em desenvolvimento).
// Vazio ou sem http(s)://, vale o domínio oficial.
export function siteUrl(valor: string | undefined = import.meta.env.VITE_SITE_URL): string {
  const v = (valor ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^/\s]+$/.test(v) ? v : SITE_URL_PADRAO;
}

export function urlDoSite(caminho = "/", valor?: string): string {
  const base = valor === undefined ? siteUrl() : siteUrl(valor);
  return base + (caminho.startsWith("/") ? caminho : `/${caminho}`);
}
