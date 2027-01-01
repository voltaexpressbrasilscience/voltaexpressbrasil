/*
 * P-08 (P35): o login tem rótulos ligados aos campos, "mostrar senha" e o erro embaixo do formulário.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const signIn = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithPassword: (...a: unknown[]) => signIn(...a) } },
}));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import LoginPage from "@/pages/Login";

const abrir = () =>
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );

describe("Login acessível", () => {
  beforeEach(() => signIn.mockReset());

  it("acha os campos pelo rótulo", () => {
    abrir();
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password");
  });

  it("mostra e oculta a senha", () => {
    abrir();
    const botao = screen.getByRole("button", { name: "Mostrar senha" });
    fireEvent.click(botao);
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "text");
    // R19: só o rótulo troca; sem aria-pressed junto, para não anunciar duas vezes.
    const ocultar = screen.getByRole("button", { name: "Ocultar senha" });
    expect(ocultar).not.toHaveAttribute("aria-pressed");
    expect(screen.getByRole("link", { name: "Esqueci minha senha" })).toHaveClass("text-accent-texto", "max-md:min-h-11");
  });

  it("erro de login aparece no formulário, marca os campos e devolve o foco ao e-mail", async () => {
    signIn.mockResolvedValue({ error: { message: "Invalid login credentials" } });
    abrir();
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "a@b.com" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: /entrar/i }));

    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("E-mail ou senha incorretos.");
    const email = screen.getByLabelText("E-mail");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "login-erro");
    await waitFor(() => expect(email).toHaveFocus());
  });
});
