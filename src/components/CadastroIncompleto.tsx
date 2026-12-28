/*
 * CadastroIncompleto.tsx — leva a /completar-cadastro quem entrou e ainda não terminou o cadastro, de qualquer tela.
 * Vale também para o link de "esqueci a senha": a tela de terminar o cadastro já cria a senha.
 * A Política e os Termos continuam abertos: a pessoa precisa ler antes de aceitar.
 */
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { cadastroIncompleto } from "@/lib/cadastro-incompleto";
import { ROTA_COMPLETAR } from "@/lib/link-do-cadastro";

const LIVRES = [ROTA_COMPLETAR, "/privacidade", "/termos"];

const CadastroIncompleto = () => {
  const { user } = useAuth();
  const userId = user?.id;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const completo = useRef<string | null>(null); // a conta que já se sabe completa: não pergunta a cada tela

  useEffect(() => {
    if (!userId || completo.current === userId || LIVRES.includes(pathname)) return;
    let ativo = true;
    void cadastroIncompleto(userId).then((falta) => {
      if (falta === false) completo.current = userId;
      if (falta && ativo) navigate(ROTA_COMPLETAR, { replace: true });
    });
    return () => {
      ativo = false;
    };
  }, [userId, pathname, navigate]);

  return null;
};

export default CadastroIncompleto;
