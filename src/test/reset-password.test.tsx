/*
 * reset-password.test.tsx — a tela de nova senha com link vencido, sessão válida e troca concluída.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@/components/Header", () => ({ default: () => null }));
const avisos = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: avisos }));

import ResetPassword from "@/pages/ResetPassword";

let ouvinte: ((evento: string) => void) | null = null;

const abrir = (hash = "") => {
  window.history.replaceState(null, "", `/reset-password${hash}`);
  return render(
    <MemoryRouter initialEntries={["/reset-password"]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/" element={<p>página inicial</p>} />
        <Route path="/login" element={<p>tela de login</p>} />
      </Routes>
    </MemoryRouter>,
  );
};

beforeEach(() => {
  ouvinte = null;
  auth.onAuthStateChange.mockImplementation((cb: (evento: string) => void) => {
    ouvinte = cb;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});
afterEach(() => vi.clearAllMocks());

describe("ResetPassword", () => {
  it("link vencido (otp_expired): mostra o aviso e o botão para pedir novo link", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    abrir("#error=access_denied&error_code=otp_expired&error_description=expired");
    expect(await screen.findByTestId("link-invalido")).toHaveTextContent("Link vencido ou inválido");
    expect(screen.getByRole("link", { name: /pedir novo link/i })).toHaveAttribute("href", "/esqueci-senha");
    expect(screen.queryByPlaceholderText("Mínimo 8 caracteres")).toBeNull();
  });

  it("sem sessão de recuperação: link inválido", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    abrir();
    expect(await screen.findByTestId("link-invalido")).toBeInTheDocument();
  });

  it("sessão válida: mostra o formulário", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "t" } } });
    abrir();
    expect(await screen.findByPlaceholderText("Mínimo 8 caracteres")).toBeInTheDocument();
  });

  it("evento PASSWORD_RECOVERY depois da abertura: abre o formulário", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    abrir();
    await screen.findByTestId("link-invalido");
    act(() => ouvinte?.("PASSWORD_RECOVERY"));
    expect(await screen.findByPlaceholderText("Mínimo 8 caracteres")).toBeInTheDocument();
  });

  const trocarSenha = async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "t" } } });
    abrir();
    fireEvent.change(await screen.findByPlaceholderText("Mínimo 8 caracteres"), { target: { value: "NovaSenha#1" } });
    fireEvent.change(screen.getByPlaceholderText("Repita a nova senha"), { target: { value: "NovaSenha#1" } });
    fireEvent.click(screen.getByRole("button", { name: /redefinir senha/i }));
  };
  const descricoes = () => avisos.success.mock.calls.map(([, extra]) => extra.description);

  it("senha atualizada: chama updateUser, encerra a sessão e leva ao login", async () => {
    await trocarSenha();
    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ password: "NovaSenha#1" }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("tela de login", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(descricoes()).toEqual(["Você será redirecionado para o login."]);
  });

  it("enquanto a conta está saindo, o botão continua desativado", async () => {
    auth.signOut.mockReturnValue(new Promise(() => {}));
    await trocarSenha();
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
    await act(async () => {});
    expect(document.querySelector('button[type="submit"]')).toBeDisabled();
  });

  it("senha atualizada, mas a saída falhou: diz que a conta continua aberta e não leva ao login", async () => {
    auth.signOut.mockResolvedValue({ error: { message: "Failed to fetch" } });
    await trocarSenha();
    expect(await screen.findByText("página inicial")).toBeInTheDocument();
    expect(descricoes()).toEqual(["Você continua com a conta aberta neste aparelho. Para encerrar, use \"Sair\" no alto da página."]);
    expect(avisos.error).not.toHaveBeenCalled();
  });
});
