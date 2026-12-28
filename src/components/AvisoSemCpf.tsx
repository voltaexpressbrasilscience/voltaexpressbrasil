/*
 * AvisoSemCpf.tsx — a conta entrou sem CPF, porque o do cadastro já era de outra conta (migração v3.3).
 * Só avisa e leva ao Perfil; não impede de anunciar. Se a consulta falha, não mostra nada.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const AvisoSemCpf = () => {
  const { user } = useAuth();
  const [semCpf, setSemCpf] = useState(false);

  useEffect(() => {
    if (!user) return;
    let ativo = true;
    (async () => {
      try {
        const { data } = await supabase.from("vt_usuario").select("documento").eq("user_id", user.id).maybeSingle();
        if (ativo) setSemCpf(data?.documento === null);
      } catch {
        // é só um aviso: a tela segue sem ele
      }
    })();
    return () => {
      ativo = false;
    };
  }, [user]);

  if (!semCpf) return null;
  return (
    <p className="mb-6 rounded-lg border border-border bg-background p-4 text-sm text-foreground">
      <strong>Falta o CPF na sua conta:</strong> o do cadastro já estava em outra.{" "}
      <Link to="/perfil" className="inline-flex min-h-6 items-center font-medium text-primary underline underline-offset-2">Veja no seu perfil</Link>.
    </p>
  );
};

export default AvisoSemCpf;
