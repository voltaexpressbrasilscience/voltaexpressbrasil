/*
 * P-08 (P35/P38): no Cadastro e no Esqueci a senha, o erro aparece embaixo do campo,
 * ligado a ele, e o foco vai ao primeiro campo com problema.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// O checkbox do Radix usa ResizeObserver, que o jsdom não tem.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const signUp = vi.fn();
const resetEmail = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signUp: (...a: unknown[]) => signUp(...a),
      resetPasswordForEmail: (...a: unknown[]) => resetEmail(...a),
    },
  },
}));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import CadastroPage from "@/pages/Cadastro";
import EsqueciSenha from "@/pages/EsqueciSenha";

const abrir = (el: JSX.Element) => render(<MemoryRouter>{el}</MemoryRouter>);

describe("Cadastro acessível", () => {
  beforeEach(() => signUp.mockReset());

  it("sem persona: mostra o erro no grupo e põe o foco na 1ª opção", () => {
    abrir(<CadastroPage />);
    fireEvent.submit(screen.getByRole("button", { name: /criar minha conta/i }).closest("form")!);
    expect(screen.getByText("Escolha se você tem caminhão ou tem carga.")).toBeInTheDocument();
    expect(screen.getByRole("radiogroup")).toHaveAttribute("aria-describedby", "persona-erro");
    expect(screen.getAllByRole("radio")[0]).toHaveFocus();
    for (const radio of screen.getAllByRole("radio")) expect(radio).toHaveAttribute("aria-describedby", "persona-erro");
    expect(signUp).not.toHaveBeenCalled();
  });

  it("CPF inválido: marca o campo, liga a mensagem e põe o foco nele", () => {
    abrir(<CadastroPage />);
    fireEvent.click(screen.getAllByRole("radio")[0]);
    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: "111.111.111-11" } });
    fireEvent.submit(screen.getByRole("button", { name: /criar minha conta/i }).closest("form")!);
    const cpf = screen.getByLabelText("CPF");
    expect(cpf).toHaveAttribute("aria-invalid", "true");
    expect(cpf).toHaveAttribute("aria-describedby", "cpf-erro");
    expect(document.getElementById("cpf-erro")).toHaveTextContent("CPF inválido");
    expect(cpf).toHaveFocus();
  });

  it("o WhatsApp mantém a dica ligada ao campo", () => {
    abrir(<CadastroPage />);
    expect(screen.getByLabelText("WhatsApp com DDD")).toHaveAttribute("aria-describedby", "telefone-dica");
  });

  it("mostra e oculta a senha", () => {
    abrir(<CadastroPage />);
    fireEvent.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "text");
  });
});

describe("Esqueci a senha acessível", () => {
  beforeEach(() => resetEmail.mockReset());

  it("acha o campo pelo rótulo e mostra o erro ligado a ele", async () => {
    resetEmail.mockResolvedValue({ error: { message: "Too many requests" } });
    abrir(<EsqueciSenha />);
    const email = screen.getByLabelText("E-mail");
    fireEvent.change(email, { target: { value: "teste@exemplo.invalid" } });
    fireEvent.submit(email.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("Muitas tentativas seguidas");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "esqueci-erro");
    await waitFor(() => expect(email).toHaveFocus());
  });

  it("depois do envio, \"Voltar para o login\" é um link, sem botão dentro", async () => {
    resetEmail.mockResolvedValue({ error: null });
    abrir(<EsqueciSenha />);
    const email = screen.getByLabelText("E-mail");
    fireEvent.change(email, { target: { value: "teste@exemplo.invalid" } });
    fireEvent.submit(email.closest("form")!);
    const link = await screen.findByRole("link", { name: /voltar para o login/i });
    expect(link.querySelector("button")).toBeNull();
    expect(screen.getByRole("status")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("status")).toHaveFocus());
  });
});
