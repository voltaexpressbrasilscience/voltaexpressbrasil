/* troca-de-foto.test.tsx — a foto anterior só é apagada depois que a nova está gravada, e nunca a de outra pessoa. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PerfilPage from "@/pages/Perfil";
import { apagarFotoAnterior, caminhoDaFoto } from "@/lib/foto-anterior";

const BASE = "https://exemplo.test/storage/v1/object/public/user-photos";
const EU = "pessoa-1";
const banco = vi.hoisted(() => ({
  passos: [] as string[],
  envio: null as { message: string } | null,
  gravacao: { data: [{ user_id: "pessoa-1" }] as unknown[] | null, error: null as { message: string } | null },
  apagar: async (): Promise<{ error: { message: string } | null }> => ({ error: null }),
  perfil: {} as Record<string, unknown>,
}));
const aviso = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast: aviso }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
const eu = vi.hoisted(() => ({ user: { id: "pessoa-1" } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => eu }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: banco.perfil, error: null }) }) }),
      update: (campos: Record<string, string>) => ({
        eq: () => ({
          select: async () => {
            banco.passos.push(`gravou ${Object.keys(campos)[0]}`);
            return banco.gravacao;
          },
        }),
      }),
    }),
    storage: {
      from: () => ({
        upload: async (caminho: string) => {
          banco.passos.push(`enviou ${caminho.replace(/\d+/g, (n) => (n.length > 5 ? "N" : n))}`);
          return { error: banco.envio };
        },
        getPublicUrl: (caminho: string) => ({ data: { publicUrl: `https://exemplo.test/storage/v1/object/public/user-photos/${caminho}` } }),
        remove: (caminhos: string[]) => {
          banco.passos.push(`apagou ${caminhos.join()}`);
          return banco.apagar();
        },
      }),
    },
  },
}));

async function trocar(qual: "perfil" | "veiculo") {
  const { container } = render(<MemoryRouter><PerfilPage /></MemoryRouter>);
  await screen.findByRole("button", { name: /Alterar Foto$/ });
  const campo = container.querySelectorAll<HTMLInputElement>('input[type="file"]')[qual === "perfil" ? 0 : 1];
  fireEvent.change(campo, { target: { files: [new File(["x"], "nova.jpg", { type: "image/jpeg" })] } });
  await waitFor(() => expect(aviso.success.mock.calls.length + aviso.error.mock.calls.length).toBeGreaterThan(0));
  await new Promise((r) => setTimeout(r, 0));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  banco.passos.length = 0;
  banco.envio = null;
  banco.gravacao = { data: [{ user_id: EU }], error: null };
  banco.apagar = async () => ({ error: null });
  banco.perfil = { nome: "Teste", telefone: "", tipo_usuario: "MOTORISTA", documento: "", cnpj: "", foto_url: `${BASE}/${EU}/perfil-1.jpg`, foto_veiculo_url: `${BASE}/${EU}/veiculo-2.jpg` };
});

describe("troca de foto no Perfil", () => {
  it("envia, grava e só então apaga a anterior", async () => {
    await trocar("perfil");
    expect(banco.passos).toEqual([`enviou ${EU}/perfil-N.jpg`, "gravou foto_url", `apagou ${EU}/perfil-1.jpg`]);
    expect(aviso.success).toHaveBeenCalledWith("Foto atualizada!");
  });

  it("a foto do veículo apaga só a do veículo", async () => {
    await trocar("veiculo");
    expect(banco.passos).toEqual([`enviou ${EU}/veiculo-N.jpg`, "gravou foto_veiculo_url", `apagou ${EU}/veiculo-2.jpg`]);
  });

  it("a primeira foto não apaga nada", async () => {
    banco.perfil.foto_url = null;
    await trocar("perfil");
    expect(banco.passos).toHaveLength(2);
  });

  it.each([
    ["o envio falha", () => { banco.envio = { message: "falhou" }; }],
    ["a gravação falha", () => { banco.gravacao = { data: null, error: { message: "falhou" } }; }],
    ["nenhuma linha foi gravada", () => { banco.gravacao = { data: [], error: null }; }],
  ])("quando %s, a anterior fica", async (_, preparar) => {
    preparar();
    await trocar("perfil");
    expect(banco.passos.some((p) => p.startsWith("apagou"))).toBe(false);
    expect(aviso.error).toHaveBeenCalledTimes(1);
    expect(aviso.success).not.toHaveBeenCalled();
  });

  it.each([
    ["devolve erro", async () => ({ error: { message: "sem permissão" } })],
    ["cai a conexão", () => Promise.reject(new Error("rede"))],
  ])("se apagar %s, a foto nova fica e a pessoa não vê erro", async (_, apagar) => {
    banco.apagar = apagar;
    await trocar("perfil");
    expect(aviso.success).toHaveBeenCalledWith("Foto atualizada!");
    expect(aviso.error).not.toHaveBeenCalled();
    expect(banco.passos.filter((p) => p.startsWith("gravou"))).toEqual(["gravou foto_url"]);
    expect(screen.getByRole("button", { name: /Alterar Foto$/ })).toBeEnabled();
  });
});

it("nunca apaga a foto que acabou de ser gravada", async () => {
  await apagarFotoAnterior(`${BASE}/${EU}/perfil-1.jpg`, `${EU}/perfil-1.jpg`, EU, "perfil");
  expect(banco.passos).toEqual([]);
});

describe("caminhoDaFoto: na dúvida, não apaga", () => {
  it.each([
    ["a própria foto", `${BASE}/${EU}/perfil-1.jpg`, `${EU}/perfil-1.jpg`],
    ["nome com espaço", `${BASE}/${EU}/perfil-1.minha%20foto`, `${EU}/perfil-1.minha foto`],
    ["foto de outra pessoa", `${BASE}/pessoa-2/perfil-1.jpg`, null],
    ["id parecido", `${BASE}/pessoa-10/perfil-1.jpg`, null],
    ["foto do outro tipo", `${BASE}/${EU}/veiculo-1.jpg`, null],
    ["pasta acima", `${BASE}/${EU}/..%2Fpessoa-2%2Fperfil-1.jpg`, null],
    ["outra pasta de arquivos", `https://exemplo.test/storage/v1/object/public/outra/${EU}/perfil-1.jpg`, null],
    ["foto de fora", "https://outro.test/perfil-1.jpg", null],
    ["link malformado", `${BASE}/${EU}/perfil-%E0%A4%A.jpg`, null],
    ["sem foto", null, null],
  ])("%s", (_, url, esperado) => {
    expect(caminhoDaFoto(url, EU, "perfil")).toBe(esperado);
  });
});

/* Fim de troca-de-foto.test.tsx */
