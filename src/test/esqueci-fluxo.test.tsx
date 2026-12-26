/*
 * esqueci-fluxo.test.tsx — Esqueci a senha com o banco simulado: o link do e-mail leva a
 * /reset-password no endereço do site (urlDoSite), o botão trava enquanto espera e,
 * depois do envio, o formulário sai da tela. O erro ligado ao campo já está em formularios-acessibilidade.test.tsx.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { urlDoSite } from "@/lib/site-url";

const { banco } = vi.hoisted(() => ({
  banco: {
    chamadas: [] as unknown[][],
    responder: (_v: { error: unknown }) => {},
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: (...args: unknown[]) => {
        banco.chamadas.push(args);
        return new Promise((ok) => {
          banco.responder = ok;
        });
      },
    },
  },
}));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {} } }));

import EsqueciSenha from "@/pages/EsqueciSenha";

const EMAIL = ["teste", "example.com"].join("@");

const pedir = () => {
  render(
    <MemoryRouter>
      <EsqueciSenha />
    </MemoryRouter>,
  );
  const campo = screen.getByLabelText("E-mail");
  fireEvent.change(campo, { target: { value: EMAIL } });
  fireEvent.submit(campo.closest("form")!);
};

describe("Esqueci a senha com o banco simulado", () => {
  beforeEach(() => {
    banco.chamadas = [];
  });

  it("pede o link com o e-mail e o endereço de redefinição do site", () => {
    pedir();
    expect(banco.chamadas).toEqual([[EMAIL, { redirectTo: urlDoSite("/reset-password") }]]);
    expect(screen.getByRole("button", { name: "Enviando..." })).toBeDisabled();
  });

  it("depois do envio, o formulário sai e fica a confirmação", async () => {
    pedir();
    await act(async () => banco.responder({ error: null }));
    expect(screen.getByRole("status")).toHaveTextContent(/caixa de entrada/i);
    expect(screen.queryByLabelText("E-mail")).toBeNull();
    expect(screen.queryByRole("button", { name: /enviar link/i })).toBeNull();
  });

  it("com erro, o formulário fica, o botão volta e a nova tentativa limpa o aviso", async () => {
    pedir();
    await act(async () => banco.responder({ error: { message: "Too many requests" } }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    const botao = screen.getByRole("button", { name: /enviar link de recuperação/i });
    expect(botao).toBeEnabled();

    fireEvent.submit(botao.closest("form")!);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(banco.chamadas).toHaveLength(2);
  });
});
