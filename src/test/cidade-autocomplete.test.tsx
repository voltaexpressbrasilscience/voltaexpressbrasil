/*
 * cidade-autocomplete.test.tsx — o campo de cidade com sugestões do IBGE (Match v3, M3).
 * Busca só a partir de 2 letras e com a UF escolhida, abre a lista no padrão combobox,
 * escolhe pelo teclado ou pelo mouse, fecha com Esc e segue como texto livre sem sugestões.
 */
import { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { Municipio } from "@/lib/geo-service";

const geo = vi.hoisted(() => ({ buscar: vi.fn() }));

vi.mock("@/lib/geo-service", async (original) => ({
  ...(await original<typeof import("@/lib/geo-service")>()),
  buscarMunicipios: geo.buscar,
}));

import CidadeAutocomplete from "@/components/CidadeAutocomplete";

const CAMPINAS: Municipio = { codigoIbge: 3509502, nome: "Campinas", uf: "SP", lat: -22.9, lng: -47.06 };
const CAMPOS: Municipio = { codigoIbge: 3509601, nome: "Campos do Jordão", uf: "SP", lat: -22.74, lng: -45.59 };

const escolhidos: Municipio[] = [];

const Campo = () => {
  const [cidade, setCidade] = useState("");
  return (
    <CidadeAutocomplete
      id="cidade"
      value={cidade}
      uf="SP"
      onTextoChange={setCidade}
      onEscolher={(m) => {
        escolhidos.push(m);
        setCidade(m.nome);
      }}
    />
  );
};

const digitar = (texto: string) => fireEvent.change(screen.getByRole("combobox"), { target: { value: texto } });

describe("CidadeAutocomplete", () => {
  beforeEach(() => {
    escolhidos.length = 0;
    geo.buscar.mockReset();
    geo.buscar.mockResolvedValue([CAMPINAS, CAMPOS]);
  });

  it("com 1 letra não busca nada", async () => {
    render(<Campo />);
    digitar("C");
    await new Promise((r) => setTimeout(r, 350));
    expect(geo.buscar).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("com 2 letras busca na UF, abre a lista e anuncia quantas cidades", async () => {
    render(<Campo />);
    digitar("Ca");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    expect(geo.buscar).toHaveBeenCalledWith("Ca", "SP");
    expect(screen.getAllByRole("option")).toHaveLength(2);
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("2 cidade(s) sugerida(s)")).toBeInTheDocument();
  });

  it("seta para baixo e Enter escolhem a cidade, e a lista não volta a abrir", async () => {
    render(<Campo />);
    digitar("Ca");
    await screen.findByRole("listbox");
    const campo = screen.getByRole("combobox");
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    expect(campo.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[1].id);
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(escolhidos).toEqual([CAMPOS]);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(campo).toHaveValue("Campos do Jordão");
    await new Promise((r) => setTimeout(r, 350));
    expect(geo.buscar).toHaveBeenCalledTimes(1);
  });

  it("clicar escolhe; Esc fecha sem escolher", async () => {
    render(<Campo />);
    digitar("Ca");
    await screen.findByRole("listbox");
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(escolhidos).toEqual([]);

    digitar("Cam");
    await screen.findByRole("listbox");
    fireEvent.mouseDown(screen.getByRole("option", { name: /Campinas/ }));
    expect(escolhidos).toEqual([CAMPINAS]);
  });

  it("sem sugestões, a lista não abre e o texto livre fica", async () => {
    geo.buscar.mockResolvedValue([]);
    render(<Campo />);
    digitar("Xy");
    await waitFor(() => expect(geo.buscar).toHaveBeenCalled());
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveValue("Xy");
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-expanded", "false");
  });
});

/* Fim de cidade-autocomplete.test.tsx */
