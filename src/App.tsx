/*
 * App.tsx — rotas da plataforma Volta Express.
 * Páginas carregadas sob demanda (menor bundle inicial). O framer-motion só é usado na home e fica no pacote dela (P-09).
 * P-09: sem o Toaster do Radix (os avisos usam o Sonner) e sem TooltipProvider na raiz (nenhuma tela usa tooltip;
 * o ui/sidebar traz o seu). Os dois puxavam Radix Toast, Radix Tooltip e Floating UI para o pacote inicial.
 */
import { lazy, Suspense } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import LinkDoEmailVencido from "@/components/LinkDoEmailVencido";
import CadastroIncompleto from "@/components/CadastroIncompleto";
import { LimiteDaTela } from "@/components/LimiteDeErro";
import TituloDaAba from "@/components/TituloDaAba";
const Index = lazy(() => import("./pages/Index")); /*import Index from "./pages/Index";*/

const Buscar = lazy(() => import("./pages/Buscar"));
const CriarAnuncio = lazy(() => import("./pages/CriarAnuncio"));
const Matching = lazy(() => import("./pages/Matching"));
const Painel = lazy(() => import("./pages/Painel"));
const Perfil = lazy(() => import("./pages/Perfil"));
const Login = lazy(() => import("./pages/Login"));
const Cadastro = lazy(() => import("./pages/Cadastro"));
const CompletarCadastro = lazy(() => import("./pages/CompletarCadastro"));
const EsqueciSenha = lazy(() => import("./pages/EsqueciSenha"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Privacidade = lazy(() => import("./pages/Privacidade"));
const Termos = lazy(() => import("./pages/Termos"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

/* Exibido enquanto a página é carregada. Na home, a mesma abertura que o index.html já mostrou (C7); nas outras, o indicador. */
const Carregando = () => {
  const abertura = useLocation().pathname === "/" && document.getElementById("abertura")?.innerHTML;
  if (abertura) return <div dangerouslySetInnerHTML={{ __html: abertura }} />;
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Carregando">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
    </div>
  );
};

/* Aplicação com provedores, rotas públicas e rotas protegidas. */
const App = () => (
  <QueryClientProvider client={queryClient}>
    <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <TituloDaAba />
          <LinkDoEmailVencido />
          <CadastroIncompleto />
          <LimiteDaTela>
          <Suspense fallback={<Carregando />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/buscar" element={<ProtectedRoute><Buscar /></ProtectedRoute>} />
              <Route path="/criar-anuncio" element={<ProtectedRoute><CriarAnuncio /></ProtectedRoute>} />
              <Route path="/matching" element={<ProtectedRoute><Matching /></ProtectedRoute>} />
              <Route path="/painel" element={<ProtectedRoute><Painel /></ProtectedRoute>} />
              <Route path="/perfil" element={<ProtectedRoute><Perfil /></ProtectedRoute>} />
              <Route path="/login" element={<Login />} />
              <Route path="/cadastro" element={<Cadastro />} />
              <Route path="/completar-cadastro" element={<CompletarCadastro />} />
              <Route path="/esqueci-senha" element={<EsqueciSenha />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/privacidade" element={<Privacidade />} />
              <Route path="/termos" element={<Termos />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </LimiteDaTela>
        </AuthProvider>
      </BrowserRouter>
  </QueryClientProvider>
);

export default App;

/* Fim de App.tsx */
