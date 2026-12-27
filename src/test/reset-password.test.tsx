/*
 * reset-password.test.tsx — a tela de nova senha com link vencido, sessão válida e troca concluída.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@/components/Header", () => ({ default: () => null }));
const avisos = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: avisos }));

import ResetPassword from "@/pages/ResetPassword";

let ouvinte: ((evento: string) => void) | null = null;

const abrir = (hash = "") => {
  window.history.replaceState(null, "", `/reset-password${hash}`);
  return render(
    <MemoryRouter initialEntries={["/reset-password"]}>
      <Link to="/login">outra tela</Link>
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

  it("os requisitos dizem em palavras o que falta e o que está atendido, e o sinal fica só para quem vê", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "t" } } });
    abrir();
    const campo = await screen.findByLabelText("Nova Senha");
    expect(campo).toHaveAccessibleDescription(/^Use 8 caracteres ou mais\./);
    fireEvent.change(campo, { target: { value: "abcdefg1" } });
    expect(campo).toHaveAccessibleDescription(/Mínimo 8 caracteres\s*: atendido.*Letra maiúscula\s*: falta.*Número\s*: atendido.*Caractere especial\s*: falta/);
    for (const sinal of screen.getAllByText(/^[✓○]$/)) expect(sinal).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByLabelText("Confirmar Nova Senha")).toBeInTheDocument();
  });

  const trocarSenha = async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "t" } } });
    abrir();
    fireEvent.change(await screen.findByPlaceholderText("Mínimo 8 caracteres"), { target: { value: "NovaSenha#1" } });
    fireEvent.change(screen.getByPlaceholderText("Repita a nova senha"), { target: { value: "NovaSenha#1" } });
    fireEvent.click(screen.getByRole("button", { name: /redefinir senha/i }));
  };
  const descricoes = () => avisos.success.mock.calls.map(([, extra]) => extra.description);
  const avisoDaSaida = (texto: string) => {
    expect(avisos.warning).toHaveBeenCalledExactlyOnceWith("Senha trocada, mas a conta pode seguir aberta", expect.objectContaining({
      description: expect.stringContaining(texto),
      duration: Infinity,
      action: expect.objectContaining({ label: "Entendi" }),
    }));
    expect(avisos.success).not.toHaveBeenCalled();
  };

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
    avisoDaSaida("Você continua com a conta aberta neste aparelho, e talvez em outros. Use \"Sair\"");
    expect(avisos.error).not.toHaveBeenCalled();
  });

  describe("sem resposta do servidor", () => {
    beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
    afterEach(() => { vi.useRealTimers(); });
    const passar = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    const nuncaResponde = () => new Promise(() => {});

    it("a saída demora: em 10 segundos avisa que a senha já vale e sai da tela, sem pedir a senha de novo", async () => {
      auth.signOut.mockReturnValue(nuncaResponde());
      await trocarSenha();
      await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
      await passar(8000);
      expect(screen.queryByText("página inicial")).toBeNull();
      await passar(2500);
      expect(screen.getByText("página inicial")).toBeInTheDocument();
      avisoDaSaida("Não deu para confirmar a saída da conta. Ela pode continuar aberta neste e em outros aparelhos.");
      expect(auth.updateUser).toHaveBeenCalledTimes(1);
    });

    it("a troca demora: avisa, libera o botão, e o segundo toque aceita a senha que já tinha sido trocada", async () => {
      auth.updateUser.mockReturnValueOnce(nuncaResponde());
      await trocarSenha();
      await passar(10500);
      expect(avisos.error).toHaveBeenCalledWith("O servidor não respondeu", expect.anything());
      const botao = screen.getByRole("button", { name: "Redefinir senha" });
      expect(botao).toBeEnabled();
      auth.updateUser.mockResolvedValueOnce({ error: { code: "same_password", message: "New password should be different from the old password." } });
      fireEvent.click(botao);
      await waitFor(() => expect(avisos.success).toHaveBeenCalledTimes(1));
      expect(avisos.error).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["outra senha, igual à atual", "OutraSenha#2", { code: "same_password", message: "New password should be different from the old password." }],
      ["a mesma senha, mas outro erro", "NovaSenha#1", { message: "Failed to fetch" }],
    ])("no segundo toque, %s: continua sendo erro", async (_caso, senha, error) => {
      auth.updateUser.mockReturnValueOnce(nuncaResponde());
      await trocarSenha();
      await passar(10500);
      fireEvent.change(screen.getByPlaceholderText("Mínimo 8 caracteres"), { target: { value: senha } });
      fireEvent.change(screen.getByPlaceholderText("Repita a nova senha"), { target: { value: senha } });
      auth.updateUser.mockResolvedValueOnce({ error });
      fireEvent.click(screen.getByRole("button", { name: "Redefinir senha" }));
      await waitFor(() => expect(avisos.error).toHaveBeenCalledWith("Não foi possível redefinir a senha", expect.anything()));
      expect(avisos.success).not.toHaveBeenCalled();
      expect(auth.signOut).not.toHaveBeenCalled();
    });

    it.each([
      ["a rede caiu: a dúvida continua, e o terceiro aceita", { message: "Failed to fetch" }, 1],
      ["o servidor recusou: a dúvida acabou, e o terceiro é erro", { code: "weak_password", message: "Password is too weak" }, 0],
    ])("no segundo toque, %s", async (_caso, error, sucessos) => {
      auth.updateUser.mockReturnValueOnce(nuncaResponde());
      await trocarSenha();
      await passar(10500);
      auth.updateUser.mockResolvedValueOnce({ error });
      fireEvent.click(screen.getByRole("button", { name: "Redefinir senha" }));
      await waitFor(() => expect(avisos.error).toHaveBeenCalledTimes(2));
      auth.updateUser.mockResolvedValueOnce({ error: { code: "same_password", message: "New password should be different from the old password." } });
      fireEvent.click(await screen.findByRole("button", { name: "Redefinir senha" }));
      await waitFor(() => expect(avisos.success.mock.calls.length + avisos.error.mock.calls.length).toBe(3));
      expect(avisos.success).toHaveBeenCalledTimes(sucessos);
    });

    it("quem saiu da tela durante a espera não é levado para outra", async () => {
      auth.signOut.mockReturnValue(nuncaResponde());
      await trocarSenha();
      await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
      fireEvent.click(screen.getByRole("link", { name: "outra tela" }));
      await passar(10500);
      expect(screen.getByText("tela de login")).toBeInTheDocument();
    });
  });

  it("senha igual à atual, sem demora antes: continua sendo erro", async () => {
    auth.updateUser.mockResolvedValue({ error: { code: "same_password", message: "New password should be different from the old password." } });
    await trocarSenha();
    await waitFor(() => expect(avisos.error).toHaveBeenCalledTimes(1));
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("erro que o Supabase lança, em vez de devolver: avisa e libera o botão", async () => {
    auth.updateUser.mockRejectedValue(new Error("Failed to fetch"));
    await trocarSenha();
    await waitFor(() => expect(avisos.error).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Redefinir senha" })).toBeEnabled();
  });
});
