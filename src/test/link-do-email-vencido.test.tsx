/*
 * link-do-email-vencido.test.tsx — o link de confirmação vencido abre a página inicial com o erro no endereço.
 * Quem não entrou vai ao login com a explicação. Quem já entrou e a tela de nova senha ficam como estão.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { sessao } = vi.hoisted(() => ({ sessao: { user: null as unknown, loading: false } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {} } }));
vi.mock("@/components/Header", () => ({ default: () => null }));

import LinkDoEmailVencido from "@/components/LinkDoEmailVencido";
import LoginPage from "@/pages/Login";

const VENCIDO = "#error=access_denied&error_code=otp_expired";
const abrir = (caminho: string, hash: string) => {
  window.history.replaceState({}, "", caminho + hash);
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <LinkDoEmailVencido />
      <Routes>
        <Route path="/" element={<p>home</p>} />
        <Route path="/reset-password" element={<p>nova senha</p>} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </MemoryRouter>,
  );
};

describe("link do e-mail vencido", () => {
  afterEach(() => {
    sessao.user = null;
    window.history.replaceState({}, "", "/");
  });

  it("sem conta aberta: vai ao login e explica", () => {
    abrir("/", VENCIDO);
    expect(screen.getByRole("status")).toHaveTextContent(/O link do e-mail venceu ou já foi usado/);
  });
  it("com a conta aberta, sem erro no endereço ou na tela de nova senha: não mexe", () => {
    sessao.user = { id: "u1" };
    abrir("/", VENCIDO).unmount();
    sessao.user = null;
    const { unmount } = abrir("/", "");
    expect(screen.getByText("home")).toBeInTheDocument();
    unmount();
    abrir("/reset-password", VENCIDO);
    expect(screen.getByText("nova senha")).toBeInTheDocument();
  });
});
