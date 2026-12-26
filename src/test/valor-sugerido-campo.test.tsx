/*
 * valor-sugerido-campo.test.tsx — o passo do valor pré-preenche, mostra o piso e avisa sem bloquear.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ValorSugeridoCampo from "@/components/ValorSugeridoCampo";

const base = { categoria: "Carga seca", eixos: 5, km: 400, dataISO: "2026-11-24" };

describe("ValorSugeridoCampo", () => {
  it("campo vazio: pré-preenche com 3.390 e informa o que gravar", () => {
    const onValorChange = vi.fn();
    const onCalculado = vi.fn();
    render(<ValorSugeridoCampo {...base} valor="" onValorChange={onValorChange} onCalculado={onCalculado} />);
    expect(onValorChange).toHaveBeenCalledWith("3390");
    expect(onCalculado).toHaveBeenCalledWith({ piso: 3388.92, versaoTabela: "SUROC-22/2026", sugerido: 3390 });
    expect(screen.getByTestId("bloco-piso")).toHaveTextContent("Piso mínimo da ANTT");
    expect(screen.getByTestId("bloco-piso")).toHaveTextContent("30/09/2026");
  });

  it("não apaga o que a pessoa digitou", () => {
    const onValorChange = vi.fn();
    render(<ValorSugeridoCampo {...base} valor="4000" onValorChange={onValorChange} />);
    expect(onValorChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("valor abaixo do piso: mostra o aviso", () => {
    render(<ValorSugeridoCampo {...base} valor="3000" onValorChange={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("abaixo do piso mínimo da ANTT");
  });

  it("categoria sem tipo na ANTT e sem faixa: sem piso, campo vazio com a dica", () => {
    const onValorChange = vi.fn();
    render(<ValorSugeridoCampo {...base} categoria="Líquidos" valor="" onValorChange={onValorChange} />);
    expect(onValorChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId("bloco-piso")).toBeNull();
    expect(screen.getByText("Informe quanto você paga pela viagem")).toBeInTheDocument();
  });

  it("com faixa: mostra o bloco do comum e o aviso antigolpe abaixo do p10", () => {
    const faixa = { p10: 6, p25: 9, p75: 10.5, p90: 12, n: 30 };
    render(<ValorSugeridoCampo {...base} faixa={faixa} valor="2000" onValorChange={vi.fn()} />);
    expect(screen.getByTestId("bloco-mercado")).toHaveTextContent("30 ofertas");
    expect(screen.getAllByRole("status")).toHaveLength(2);
  });

  it("lembrete fixo do CIOT sempre aparece", () => {
    render(<ValorSugeridoCampo {...base} valor="" onValorChange={vi.fn()} />);
    expect(screen.getByText(/CIOT/)).toBeInTheDocument();
  });
});
