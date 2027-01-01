-- PROPOSTA · não testado em banco · não aplicar sem o ok do responsável.
-- Quando aprovada, vira supabase/migrations/<data>_p22_busca_posicao.sql (depois da v32_aceite_termos) e regenera src/integrations/supabase/types.ts.
-- P22: registra cada busca e a posição de cada anúncio exibido, para medir a ordem dos resultados.
-- Sem coordenada exata: a busca guarda só o município (LGPD).

CREATE TABLE IF NOT EXISTS public.vt_match_busca (
  id UUID PRIMARY KEY,                                   -- gerado no front (crypto.randomUUID)
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  lado TEXT NOT NULL CHECK (lado IN ('cargas', 'veiculos')),
  modo TEXT NOT NULL CHECK (modo IN ('rota', 'perto', 'cidade', 'parcial', 'livre')),
  versao TEXT NOT NULL DEFAULT 'v3',
  origem_municipio_id UUID,                              -- sem coordenada exata (LGPD)
  destino_municipio_id UUID,
  raio_km NUMERIC,
  n_resultados SMALLINT NOT NULL CHECK (n_resultados >= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.vt_match_busca ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuario grava as proprias buscas" ON public.vt_match_busca
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuario le as proprias buscas" ON public.vt_match_busca
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_vt_match_busca_user ON public.vt_match_busca (user_id, criado_em);
CREATE INDEX IF NOT EXISTS idx_vt_match_busca_versao ON public.vt_match_busca (versao, criado_em);

ALTER TABLE public.vt_match_evento
  ADD COLUMN IF NOT EXISTS busca_id UUID REFERENCES public.vt_match_busca(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS posicao SMALLINT CHECK (posicao IS NULL OR posicao >= 1);
CREATE INDEX IF NOT EXISTS idx_vt_match_evento_busca ON public.vt_match_evento (busca_id, tipo, posicao);

-- A política de insert do "exibido" passa a conferir que a busca é do próprio usuário.
DROP POLICY IF EXISTS "Users can insert own match events" ON public.vt_match_evento;
CREATE POLICY "Users can insert own match events" ON public.vt_match_evento
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND tipo = 'exibido'
    AND (busca_id IS NULL OR EXISTS (
      SELECT 1 FROM public.vt_match_busca b WHERE b.id = busca_id AND b.user_id = auth.uid()))
  );

-- vt_registrar_interesse ganha 2 parâmetros opcionais. A chamada atual (p_anuncio, p_score) continua igual.
-- A assinatura antiga sai no mesmo passo, para não ficar com 2 versões expostas.
DROP FUNCTION IF EXISTS public.vt_registrar_interesse(UUID, INTEGER);

CREATE OR REPLACE FUNCTION public.vt_registrar_interesse(
  p_anuncio UUID,
  p_score INTEGER DEFAULT NULL,
  p_busca_id UUID DEFAULT NULL,
  p_posicao SMALLINT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_dono UUID;
  v_telefone TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'É preciso estar logado para ver o contato.';
  END IF;

  SELECT a.user_id INTO v_dono
  FROM vt_anuncio a
  WHERE a.id = p_anuncio AND a.status = 'ATIVO' AND a.data_disponivel_fim >= current_date;

  IF v_dono IS NULL THEN
    RAISE EXCEPTION 'Anúncio não encontrado ou encerrado.';
  END IF;

  SELECT u.telefone INTO v_telefone FROM vt_usuario u WHERE u.user_id = v_dono AND u.ativo = true;

  IF v_dono <> v_uid AND NOT EXISTS (
    SELECT 1 FROM vt_match_evento e
    WHERE e.user_id = v_uid AND e.anuncio_id = p_anuncio AND e.tipo = 'contato'
      AND e.criado_em > now() - interval '30 minutes'
  ) THEN
    INSERT INTO vt_match_evento (user_id, anuncio_id, tipo, score, busca_id, posicao)
    VALUES (
      v_uid, p_anuncio, 'contato', p_score,
      CASE WHEN EXISTS (SELECT 1 FROM vt_match_busca b WHERE b.id = p_busca_id AND b.user_id = v_uid)
           THEN p_busca_id END,
      CASE WHEN p_posicao >= 1 THEN p_posicao END
    );
  END IF;

  RETURN coalesce(v_telefone, '');
END;
$$;

REVOKE ALL ON FUNCTION public.vt_registrar_interesse(UUID, INTEGER, UUID, SMALLINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.vt_registrar_interesse(UUID, INTEGER, UUID, SMALLINT) FROM anon;
GRANT EXECUTE ON FUNCTION public.vt_registrar_interesse(UUID, INTEGER, UUID, SMALLINT) TO authenticated;
