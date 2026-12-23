import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Toaster } from "@/components/ui/sonner";

// O nome que vem de fábrica no Sonner é "Notifications", em inglês, no meio de uma tela em português.
it("a área dos avisos tem nome em português para o leitor de tela", () => {
  render(<Toaster />);
  expect(screen.getByRole("region").getAttribute("aria-label")).toMatch(/^Avisos\b/);
  expect(screen.queryByRole("region", { name: /notifications/i })).toBeNull();
});
