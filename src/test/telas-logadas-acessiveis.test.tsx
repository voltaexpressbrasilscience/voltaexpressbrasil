/*
 * telas-logadas-acessiveis.test.tsx — C8 nas telas com login: campos com nome, card sem botão dentro
 * de botão, aba ligada ao formulário e contraste do texto cinza e do selo "Ativo".
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const { sessao, banco } = vi.hoisted(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const linha = {
    nome: "Maria Teste", telefone: "32999990000", tipo_usuario: "C", documento: "00000000000", cnpj: null,
    aceite_privacidade_em: "2026-10-28T00:00:00Z", aceite_termos_em: "2026-11-09T00:00:00Z", foto_url: null, foto_veiculo_url: null,
  };
  const consulta = {
    select: () => consulta,
    eq: () => consulta,
    single: async () => ({ data: linha, error: null }),
    maybeSingle: async () => ({ data: linha, error: null }),
  };
  return { sessao: { user: { id: "u1" }, signOut: () => {} }, banco: { from: () => consulta } };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/AnuncioDetailDialog", () => ({ default: ({ open }: { open: boolean }) => (open ? <p>detalhe aberto</p> : null) }));

import AnuncioCard from "@/components/AnuncioCard";
import SearchFilters from "@/components/SearchFilters";
import CriarAnuncio from "@/pages/CriarAnuncio";
import Perfil from "@/pages/Perfil";
import type { AnuncioCompleto } from "@/lib/anuncio-service";

const ler = (arquivo: string) => readFileSync(resolve(__dirname, "..", arquivo), "utf8");

const ANUNCIO = {
  id: "c1", tipo_anuncio: "C", origem_cidade: "São Paulo", origem_estado: "SP", destino_cidade: "Juiz de Fora", destino_estado: "MG",
  tipo_veiculo: null, tipo_carroceria: null, refrigerado: false, descricao_mercadoria: "Café", valor_sugerido: 3500,
  data_inicio: "2026-12-22", data_fim: "2026-12-24", nome_usuario: "Empresa Teste", telefone: "", created_at: "2026-12-01T10:00:00Z", score: 88,
} as AnuncioCompleto;

describe("telas com login acessíveis (C8)", () => {
  it("Buscar: cada filtro tem nome", () => {
    const filtros = { origemEstado: "all", destinoEstado: "all", tipoVeiculo: "all", tipoCarroceria: "all", refrigerado: false, tipoAnuncio: "all" };
    render(<SearchFilters filters={filtros} onFiltersChange={() => {}} onReset={() => {}} />);
    for (const nome of ["Tipo de Anúncio", "Estado Origem", "Estado Destino", "Tipo de Veículo", "Tipo de Carroceria"]) {
      expect(screen.getByRole("combobox", { name: nome })).toBeInTheDocument();
    }
    expect(screen.getByRole("switch", { name: "Apenas Refrigerado" })).toBeInTheDocument();
  });

  it("card: abrir detalhes e ter interesse são botões separados, um fora do outro", () => {
    render(<MemoryRouter><AnuncioCard anuncio={ANUNCIO} /></MemoryRouter>);
    const abrir = screen.getByRole("button", { name: /Carga de São Paulo\/SP para Juiz de Fora\/MG \(abrir detalhes\)$/ });
    expect(screen.getByRole("button", { name: /Tenho interesse/ })).toBeInTheDocument();
    for (const b of screen.getAllByRole("button")) expect(within(b).queryByRole("button")).toBeNull();
    fireEvent.click(abrir);
    expect(screen.getByText("detalhe aberto")).toBeInTheDocument();
  });

  it("card: Tenho interesse fica por cima da área de clique que cobre o card", () => {
    // O jsdom não calcula camadas; aqui se confere a classe que põe o botão acima do after:inset-0 do trajeto.
    render(<MemoryRouter><AnuncioCard anuncio={ANUNCIO} /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Abrir detalhes/i })).toHaveClass("after:absolute", "after:inset-0");
    expect(screen.getByRole("button", { name: /Tenho interesse/ }).closest(".z-10")).toHaveClass("relative");
  });

  it("nenhuma tela volta a clarear o botão com o mouse em cima", () => {
    // Fundo cheio que perde cor (/10 a /99 ou opacidade) derruba o contraste do texto. Um véu de até /9 num botão vazado passa.
    const telas = (readdirSync(resolve(__dirname, ".."), { recursive: true }) as string[])
      .map((a) => a.replace(/\\/g, "/"))
      .filter((a) => a.endsWith(".tsx") && !a.startsWith("test/"));
    expect(telas).toEqual(expect.arrayContaining(["pages/Index.tsx", "pages/Login.tsx", "pages/Cadastro.tsx", "components/ui/button.tsx", "components/ui/badge.tsx"]));
    const clareia = /hover:(bg-(accent|whatsapp|primary|destructive)\/(\d\d|\[)|opacity-(?!100\b))/;
    for (const ruim of ["hover:bg-accent/90", "hover:bg-primary/40", "hover:bg-accent/[0.9]", "hover:opacity-90"]) expect(ruim).toMatch(clareia);
    for (const bom of ["hover:bg-accent-hover", "hover:bg-primary/5", "hover:opacity-100"]) expect(bom).not.toMatch(clareia);
    expect(telas.filter((a) => clareia.test(ler(a)))).toEqual([]);
  });

  it("Criar anúncio: a aba ativa aponta para o painel do formulário", () => {
    render(<MemoryRouter><CriarAnuncio /></MemoryRouter>);
    const aba = screen.getByRole("tab", { selected: true });
    const painel = document.getElementById(aba.getAttribute("aria-controls")!);
    expect(painel).toHaveAttribute("role", "tabpanel");
    expect(painel).toHaveAttribute("tabindex", "-1"); // o painel começa com um campo: sem parada de Tab a mais
    expect(within(painel!).getByLabelText("Placa")).toBeInTheDocument();
  });

  it("Perfil: nome, perfil e CPF têm rótulo ligado ao campo", async () => {
    render(<MemoryRouter><Perfil /></MemoryRouter>);
    expect(await screen.findByLabelText("Nome")).toHaveValue("Maria Teste");
    expect(screen.getByLabelText("Perfil")).toBeInTheDocument();
    expect(screen.getByLabelText("CPF")).toBeInTheDocument();
  });

  it("o texto cinza, o selo Ativo e os botões com o mouse em cima passam de 4,5:1", () => {
    const css = ler("index.css");
    const lum = (nome: string) => {
      const [h, s, l] = css.match(new RegExp(String.raw`--${nome}:\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%`))!.slice(1).map(Number);
      const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
      const canal = (n: number) => {
        const k = (n + h / 30) % 12;
        const x = Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) / 255; // 8 bits, como na tela
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * canal(0) + 0.7152 * canal(8) + 0.0722 * canal(4);
    };
    for (const cor of ["accent-hover", "whatsapp-hover", "primary-hover", "destructive-hover"]) expect(1.05 / (lum(cor) + 0.05)).toBeGreaterThanOrEqual(4.5);
    expect((lum("muted") + 0.05) / (lum("muted-foreground") + 0.05)).toBeGreaterThanOrEqual(4.5);
    expect(ler("components/anuncio/BotaoInteresse.tsx")).toContain("hover:bg-whatsapp-hover");
    // O contraste do token do selo é medido em contraste-e-alvos.test.ts; aqui, que o Painel usa esse token.
    expect(ler("pages/Painel.tsx")).toMatch(/texto: "Ativo", classe: "[^"]*text-success-texto/);
  });
});
