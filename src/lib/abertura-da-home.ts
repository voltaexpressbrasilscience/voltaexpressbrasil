/*
 * C7: a home abre com uma foto grande. Sem isto, a foto só começa a baixar depois que a tela é montada.
 * Quem entra pela home já baixa a tela e a foto certa ao mesmo tempo; nas outras telas, nada muda.
 */
import fotoGrande from "@/assets/desenho-topo.svg";
import fotoCelular from "@/assets/desenho-topo-celular.svg";

export const FOTO_DA_HOME = { grande: fotoGrande, celular: fotoCelular, mediaCelular: "(max-width: 640px)" };

/* Devolve o endereço da foto que começou a baixar, ou null se a pessoa entrou por outra tela. */
export function adiantarHome(caminho: string, carregarTela: () => Promise<unknown>): string | null {
  if (caminho !== "/") return null;
  carregarTela().catch(() => undefined); // se falhar, quem trata é a própria rota
  const foto = window.matchMedia?.(FOTO_DA_HOME.mediaCelular).matches ? FOTO_DA_HOME.celular : FOTO_DA_HOME.grande;
  new Image().src = foto;
  return foto;
}
