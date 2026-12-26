import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, Truck, Plus, Search, User, LogIn, LogOut, Zap, UserCircle, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import logo from "@/assets/logo-volta-express.webp";

/** Falso quando o elemento, ou algo em volta dele, está escondido pela largura da tela. */
const estaNaTela = (e: HTMLElement) => {
  for (let no: HTMLElement | null = e; no; no = no.parentElement) if (getComputedStyle(no).display === "none") return false;
  return true;
};

const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { user, signOut } = useAuth();

  const navItems = [
    { label: "Início", href: "/", icon: Truck },
    { label: "Oportunidades", href: "/buscar", icon: Search },
    { label: "Match de frete", href: "/matching", icon: Zap },
    { label: "Anunciar", href: "/criar-anuncio", icon: Plus },
    ...(user ? [{ label: "Meu painel", href: "/painel", icon: LayoutDashboard }] : []),
  ];

  // Menu recolhido aberto: Esc fecha e devolve o foco ao botão; o Tab dá a volta entre o botão e o último item; tocar fora fecha.
  // O resto da tela fica inerte: o leitor de tela também não chega ao que está atrás.
  const botaoMenu = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const cabecalho = botaoMenu.current?.closest("header");
    const fundo = [...(cabecalho?.parentElement?.children ?? [])].filter((e) => e !== cabecalho && !e.hasAttribute("inert"));
    fundo.forEach((e) => e.setAttribute("inert", ""));
    const aoTeclar = (e: KeyboardEvent) => {
      const botao = botaoMenu.current;
      if (!botao || e.defaultPrevented) return;
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        botao.focus();
        return;
      }
      // Se a tela alargou com o menu aberto, o botão e o menu somem: nada a segurar.
      if (e.key !== "Tab" || !estaNaTela(botao)) return;
      const ultimo = [...(menu.current?.querySelectorAll<HTMLElement>("a, button") ?? [])].filter(estaNaTela).pop() ?? botao;
      const ativo = document.activeElement;
      const fora = ativo !== botao && !menu.current?.contains(ativo);
      if (e.shiftKey ? ativo !== botao && !fora : ativo !== ultimo && !fora) return;
      e.preventDefault();
      (e.shiftKey && !fora ? ultimo : botao).focus();
    };
    const aoTocar = (e: MouseEvent) => {
      if (!botaoMenu.current?.closest("header")?.contains(e.target as Node)) setMobileMenuOpen(false);
    };
    // Se a tela alarga, o menu some: fecha, para o fundo não ficar parado.
    const aoMudarDeTamanho = () => {
      if (botaoMenu.current && !estaNaTela(botaoMenu.current)) setMobileMenuOpen(false);
    };
    window.addEventListener("resize", aoMudarDeTamanho);
    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("click", aoTocar);
    return () => {
      fundo.forEach((e) => e.removeAttribute("inert"));
      window.removeEventListener("resize", aoMudarDeTamanho);
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("click", aoTocar);
    };
  }, [mobileMenuOpen]);

  const isActive = (href: string) => location.pathname === href;

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <img src={logo} alt="Volta Express — página inicial" className="h-14 w-auto" width={84} height={56} />
        </Link>

        {/* Menu aberto só a partir de 1024 px: com login, os botões não cabem num tablet em pé e a página rolava para o lado. */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Principal">
          {navItems.map((item) => (
            <Button asChild key={item.href} variant={isActive(item.href) ? "default" : "ghost"} size="sm" className="gap-2">
              <Link to={item.href} aria-current={isActive(item.href) ? "page" : undefined}>
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            </Button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 lg:flex">
            {user ? (
              <>
                <Button asChild variant={isActive("/perfil") ? "default" : "ghost"} size="sm" className="gap-2">
                  <Link to="/perfil" aria-current={isActive("/perfil") ? "page" : undefined}>
                    <UserCircle className="h-4 w-4" />
                    Perfil
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" className="gap-2" onClick={signOut}>
                  <LogOut className="h-4 w-4" />
                  Sair
                </Button>
              </>
            ) : (
              <Button asChild variant="ghost" size="sm" className="gap-2">
                <Link to="/login">
                  <LogIn className="h-4 w-4" />
                  Entrar
                </Link>
              </Button>
            )}
          </div>

          {/* O "Criar conta" fica à vista também no tablet em pé, ao lado do botão do menu. */}
          {!user && (
            <Button asChild size="sm" className="hidden h-11 bg-accent text-accent-foreground hover:bg-accent-hover md:inline-flex lg:h-9">
              <Link to="/cadastro" onClick={() => setMobileMenuOpen(false)}>
                <User className="h-4 w-4" />
                Criar conta
              </Link>
            </Button>
          )}

          {/* Mobile toggle */}
          <Button
            ref={botaoMenu}
            variant="ghost"
            size="icon"
            className="h-11 w-11 lg:hidden"
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div ref={menu} className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-card p-4 lg:hidden">
          <nav className="flex flex-col gap-2">
            {navItems.map((item) => (
              <Button asChild key={item.href} variant={isActive(item.href) ? "default" : "ghost"} className="w-full justify-start gap-2">
                <Link to={item.href} aria-current={isActive(item.href) ? "page" : undefined} onClick={() => setMobileMenuOpen(false)}>
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              </Button>
            ))}
            <div className="my-2 border-t border-border" />
            {user ? (
              <>
                <Button asChild variant={isActive("/perfil") ? "default" : "ghost"} className="w-full justify-start gap-2">
                  <Link to="/perfil" aria-current={isActive("/perfil") ? "page" : undefined} onClick={() => setMobileMenuOpen(false)}>
                    <UserCircle className="h-4 w-4" />
                    Perfil
                  </Link>
                </Button>
                <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => { signOut(); setMobileMenuOpen(false); }}>
                  <LogOut className="h-4 w-4" />
                  Sair
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" className="w-full justify-start gap-2">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    <LogIn className="h-4 w-4" />
                    Entrar
                  </Link>
                </Button>
                {/* A partir do tablet em pé, o "Criar conta" já está ao lado do botão do menu. */}
                <Button asChild className="w-full justify-start gap-2 bg-accent text-accent-foreground hover:bg-accent-hover md:hidden">
                  <Link to="/cadastro" onClick={() => setMobileMenuOpen(false)}>
                    <User className="h-4 w-4" />
                    Criar conta
                  </Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};

export default Header;
