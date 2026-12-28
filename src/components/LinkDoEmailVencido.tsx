/*
 * LinkDoEmailVencido.tsx — o link de confirmação vencido ou já usado abre a página inicial com o erro no endereço.
 * Sem isto, a pessoa não recebia aviso nenhum. Leva ao login, que explica e deixa pedir outro e-mail.
 * A tela de nova senha trata o próprio link; quem já está com a conta aberta não precisa do aviso.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { erroNoLink } from "@/lib/recuperacao-senha";

const LinkDoEmailVencido = () => {
  // Lido na abertura: o cliente do Supabase pode limpar o hash depois.
  const [comErro] = useState(() => erroNoLink(window.location.hash, window.location.search) !== null);
  const [tratado, setTratado] = useState(false);
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!comErro || tratado || loading) return;
    setTratado(true);
    if (!user && pathname !== "/reset-password") navigate("/login", { replace: true, state: { linkVencido: true } });
  }, [comErro, tratado, loading, user, pathname, navigate]);

  return null;
};

export default LinkDoEmailVencido;
