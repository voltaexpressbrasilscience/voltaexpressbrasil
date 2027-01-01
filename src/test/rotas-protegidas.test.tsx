/*
 * rotas-protegidas.test.tsx — as telas logadas não abrem para visitante.
 * ProtectedRoute: espera a sessão carregar, manda o visitante para /login e mostra a tela a quem entrou.
 * App.tsx: confere quais rotas passam pelo ProtectedRoute e quais ficam abertas.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const auth = vi.hoisted(() => ({ estado: { user: null as unknown, loading: false } }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => auth.estado,
}));

import ProtectedRoute from "@/components/ProtectedRoute";

const abrir = () =>
  render(
    <MemoryRouter initialEntries={["/painel"]}>
      <Routes>
        <Route path="/painel" element={<ProtectedRoute><p>tela do painel</p></ProtectedRoute>} />
        <Route path="/login" element={<p>tela de login</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("ProtectedRoute", () => {
  beforeEach(() => {
    auth.estado = { user: null, loading: false };
  });

  it("enquanto a sessão carrega, não mostra a tela nem manda para o login", () => {
    auth.estado = { user: null, loading: true };
    abrir();
    expect(screen.queryByText("tela do painel")).not.toBeInTheDocument();
    expect(screen.queryByText("tela de login")).not.toBeInTheDocument();
  });

  it("visitante vai para /login", () => {
    abrir();
    expect(screen.getByText("tela de login")).toBeInTheDocument();
    expect(screen.queryByText("tela do painel")).not.toBeInTheDocument();
  });

  it("quem entrou vê a tela", () => {
    auth.estado = { user: { id: "u1" }, loading: false };
    abrir();
    expect(screen.getByText("tela do painel")).toBeInTheDocument();
    expect(screen.queryByText("tela de login")).not.toBeInTheDocument();
  });
});

describe("rotas do App", () => {
  const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
  const rotas = new Map<string, string>();
  for (const m of app.matchAll(/<Route path="([^"]+)" element=\{(.+?)\} \/>/g)) rotas.set(m[1], m[2]);

  it("as telas logadas passam pelo ProtectedRoute", () => {
    for (const p of ["/buscar", "/criar-anuncio", "/matching", "/painel", "/perfil"]) {
      expect(rotas.get(p), p).toMatch(/^<ProtectedRoute>/);
    }
  });

  it("as telas de entrada e as públicas ficam abertas", () => {
    for (const p of ["/", "/login", "/cadastro", "/completar-cadastro", "/esqueci-senha", "/reset-password", "/privacidade", "/termos", "*"]) {
      expect(rotas.get(p), p).toBeDefined();
      expect(rotas.get(p), p).not.toMatch(/ProtectedRoute/);
    }
  });
});

/* Fim de rotas-protegidas.test.tsx */
