/*
 * login-fluxo.test.tsx — Login com o banco simulado: o que vai para o Supabase, o botão
 * travado enquanto espera, a ida para a home e o erro que some na nova tentativa.
 * O erro com foco e rótulos já está em login-acessibilidade.test.tsx.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { banco, avisos } = vi.hoisted(() => ({
  banco: {
    chamadas: [] as unknown[],
    reenvios: [] as { email: string }[],
    responder: (_v: { error: unknown }) => {},
  },
  avisos: { sucesso: [] as string[] },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: (dados: unknown) => {
        banco.chamadas.push(dados);
        return new Promise((ok) => {
          banco.responder = ok;
        });
      },
      signInWithOtp: async (dados: { email: string }) => {
        banco.reenvios.push(dados);
        return { error: null };
      },
    },
  },
}));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: (t: string) => avisos.sucesso.push(t), error: () => {} } }));

import LoginPage from "@/pages/Login";

const EMAIL = ["teste", "example.com"].join("@");

const abrir = () =>
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>home</p>} />
      </Routes>
    </MemoryRouter>,
  );

const entrar = () => {
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: EMAIL } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "senha-de-teste" } });
  fireEvent.submit(screen.getByLabelText("E-mail").closest("form")!);
};

describe("Login com o banco simulado", () => {
  beforeEach(() => {
    banco.chamadas = [];
    avisos.sucesso = [];
  });

  it("envia e-mail e senha, trava o botão enquanto espera e leva para a home", async () => {
    abrir();
    entrar();

    expect(banco.chamadas).toEqual([{ email: EMAIL, password: "senha-de-teste" }]);
    expect(screen.getByRole("button", { name: "Entrando..." })).toBeDisabled();

    await act(async () => banco.responder({ error: null }));
    expect(await screen.findByText("home")).toBeInTheDocument();
    expect(avisos.sucesso).toEqual(["Login realizado com sucesso!"]);
  });

  it("depois de um erro, a nova tentativa limpa o aviso e libera o botão", async () => {
    abrir();
    entrar();
    await act(async () => banco.responder({ error: { message: "Invalid login credentials" } }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^entrar$/i })).toBeEnabled();

    entrar();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(banco.chamadas).toHaveLength(2);
    await act(async () => banco.responder({ error: null }));
    expect(await screen.findByText("home")).toBeInTheDocument();
  });

  it("conta sem confirmar: oferece outro e-mail, para o endereço que tentou entrar", async () => {
    abrir();
    entrar();
    await act(async () => banco.responder({ error: { code: "email_not_confirmed", message: "Email not confirmed" } }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Confirme seu e-mail/);
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "outro" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar o e-mail de novo" }));
    expect(await screen.findByText(/^Pedido feito/)).toBeInTheDocument();
    expect(banco.reenvios.map((r) => r.email)).toEqual([EMAIL]);
  });

  it("senha errada não oferece o reenvio", async () => {
    abrir();
    entrar();
    await act(async () => banco.responder({ error: { message: "Invalid login credentials" } }));
    expect(screen.queryByRole("button", { name: /de novo/ })).toBeNull();
  });

  it("tem os caminhos para recuperar a senha e para criar conta", () => {
    abrir();
    expect(screen.getByRole("link", { name: /esqueci minha senha/i })).toHaveAttribute("href", "/esqueci-senha");
    expect(screen.getByRole("link", { name: /cadastre-se/i })).toHaveAttribute("href", "/cadastro");
  });
});
