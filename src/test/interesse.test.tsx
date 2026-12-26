/*
 * interesse.test.tsx — "Tenho interesse" com o banco simulado: visitante vai ao login;
 * logado, o contato abre o WhatsApp; sem WhatsApp ou com erro, a janela fecha e a tela avisa.
 * O telefone do teste é fictício e montado em partes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AnuncioCompleto } from "@/lib/anuncio-service";

const { estado } = vi.hoisted(() => ({
  estado: {
    sessao: { user: null as { id: string } | null },
    resposta: (): Promise<string> => Promise.resolve(""),
    chamadas: [] as unknown[][],
    avisos: { erro: [] as string[], info: [] as string[] },
  },
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => estado.sessao }));
vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  registrarInteresse: (...args: unknown[]) => {
    estado.chamadas.push(args);
    return estado.resposta();
  },
}));
vi.mock("sonner", () => ({
  toast: {
    error: (t: string) => estado.avisos.erro.push(t),
    info: (t: string) => estado.avisos.info.push(t),
    success: () => {},
  },
}));

import BotaoInteresse from "@/components/anuncio/BotaoInteresse";

const ANUNCIO = {
  id: "an1",
  origem_cidade: "Campinas",
  destino_cidade: "Curitiba",
  score: 87,
} as AnuncioCompleto;

const TELEFONE = ["32", "9" + "8".repeat(4), "7".repeat(4)].join("");

let janela: { close: () => void; fechada: boolean; location: { href: string } };

const abrir = () =>
  render(
    <MemoryRouter>
      <BotaoInteresse anuncio={ANUNCIO} />
    </MemoryRouter>,
  );

describe("Tenho interesse com o banco simulado", () => {
  beforeEach(() => {
    estado.sessao = { user: { id: "u1" } };
    estado.chamadas = [];
    estado.avisos = { erro: [], info: [] };
    janela = { fechada: false, close: () => (janela.fechada = true), location: { href: "" } };
    vi.spyOn(window, "open").mockImplementation(() => janela as unknown as Window);
  });

  it("visitante vê o link para entrar e não registra nada", () => {
    estado.sessao = { user: null };
    abrir();
    expect(screen.getByRole("link", { name: /entre para falar com o anunciante/i })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("registra o interesse com o score e abre o WhatsApp do anunciante", async () => {
    estado.resposta = () => Promise.resolve(TELEFONE);
    abrir();
    fireEvent.click(screen.getByRole("button", { name: /tenho interesse/i }));

    await waitFor(() => expect(janela.location.href).not.toBe(""));
    expect(estado.chamadas).toEqual([["an1", 87]]);
    expect(janela.location.href).toContain(`phone=55${TELEFONE}`);
    expect(decodeURIComponent(janela.location.href)).toContain("Campinas → Curitiba");
    expect(janela.fechada).toBe(false);
  });

  it("sem WhatsApp cadastrado, fecha a janela e avisa", async () => {
    estado.resposta = () => Promise.resolve("");
    abrir();
    fireEvent.click(screen.getByRole("button", { name: /tenho interesse/i }));

    await waitFor(() => expect(estado.avisos.info).toEqual(["O anunciante ainda não cadastrou um WhatsApp."]));
    expect(janela.fechada).toBe(true);
    expect(janela.location.href).toBe("");
  });

  it("erro do banco fecha a janela, avisa e libera o botão", async () => {
    estado.resposta = () => Promise.reject(new Error("Failed to fetch"));
    abrir();
    const botao = screen.getByRole("button", { name: /tenho interesse/i });
    fireEvent.click(botao);

    await waitFor(() => expect(estado.avisos.erro).toEqual(["Não foi possível abrir o contato"]));
    expect(janela.fechada).toBe(true);
    await waitFor(() => expect(botao).toBeEnabled());
  });
});
