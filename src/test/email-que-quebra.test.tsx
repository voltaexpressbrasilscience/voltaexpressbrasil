import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";

vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

import { CONTATO } from "@/lib/privacidade";
import Privacidade from "@/pages/Privacidade";
import Termos from "@/pages/Termos";

// C8 (WCAG 1.4.12): a 320 px, com o espaço entre letras aumentado, o e-mail numa linha só fazia a página rolar de lado.
it.each([["Política", Privacidade, 3], ["Termos", Termos, 1]] as const)("%s: o e-mail só quebra antes do @", (_, Pagina, quantos) => {
  render(<MemoryRouter><Pagina /></MemoryRouter>);
  const emails = screen.getAllByRole("link", { name: CONTATO.email });
  expect(emails).toHaveLength(quantos);
  for (const email of emails) {
    expect(email.innerHTML).toMatch(/^[^@<]+<wbr>@[^<]+$/);
    expect(email).toHaveTextContent(CONTATO.email);
    expect(email).toHaveAttribute("href", `mailto:${CONTATO.email}`);
    expect(email).toHaveClass("[overflow-wrap:anywhere]");
  }
});
