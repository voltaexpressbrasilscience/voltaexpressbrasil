-- V3.4 — O cadastro só vale depois que a dona do e-mail abre o link
-- NÃO TESTADA NO SUPABASE: testada num PostgreSQL 16 local, depois das 16 migrações anteriores.
-- Antes: os dados e a senha iam no primeiro formulário, antes de confirmar o e-mail. Um estranho podia cadastrar o e-mail
-- de outra pessoa com a senha dele. E quem tinha conta podia trocar o próprio CPF sem limite, o que revelava quais já existiam.
-- Agora: o primeiro formulário pede só o e-mail. A senha, o CPF e o resto vêm depois do link, na tela /completar-cadastro,
-- por vt_completar_cadastro. Enquanto o cadastro não termina, a conta não anuncia nem vê o telefone de ninguém.
-- Segura para rodar mais de uma vez. A volta está no fim do arquivo.

-- 1. Quando o cadastro terminou. Vazio: falta terminar. As contas que já têm documento contam como completas.
ALTER TABLE public.vt_usuario ADD COLUMN IF NOT EXISTS cadastro_completo_em TIMESTAMPTZ;
UPDATE public.vt_usuario SET cadastro_completo_em = COALESCE(aceite_privacidade_em, created_at)
  WHERE cadastro_completo_em IS NULL AND documento IS NOT NULL;
COMMENT ON COLUMN public.vt_usuario.cadastro_completo_em IS 'Quando a pessoa terminou o cadastro. Só vt_completar_cadastro grava.';
COMMENT ON COLUMN public.vt_usuario.documento IS 'CPF do responsável pela conta. Vazio até o cadastro terminar; depois, só o suporte troca.';

-- 2. A conta nasce vazia: nada do que veio no pedido de cadastro é copiado, porque pode ter vindo de um estranho.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.vt_usuario (user_id, nome, tipo_usuario, telefone)
  VALUES (NEW.id, 'Usuário', 'C', '')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- A cópia do CPF na confirmação (v3.3) sai: ela também usava os dados do pedido.
DROP TRIGGER IF EXISTS on_auth_user_email_confirmado ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_ja_confirmado ON auth.users;
DROP FUNCTION IF EXISTS public.handle_email_confirmado();

-- 3. O site não muda o CPF nem a data do cadastro direto na tabela.
--    current_user, e não auth.role(): dentro de vt_completar_cadastro o current_user é o dono, e auth.role() continua 'authenticated'.
CREATE OR REPLACE FUNCTION public.vt_trava_documento()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND (
    (TG_OP = 'INSERT' AND (NEW.documento IS NOT NULL OR NEW.cadastro_completo_em IS NOT NULL))
    OR (TG_OP = 'UPDATE' AND (NEW.documento IS DISTINCT FROM OLD.documento
                              OR NEW.cadastro_completo_em IS DISTINCT FROM OLD.cadastro_completo_em))
  ) THEN
    RAISE EXCEPTION 'O CPF não pode ser trocado por aqui. Escreva para o suporte.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS vt_usuario_trava_documento ON public.vt_usuario;
CREATE TRIGGER vt_usuario_trava_documento BEFORE INSERT OR UPDATE ON public.vt_usuario
  FOR EACH ROW EXECUTE FUNCTION public.vt_trava_documento();

-- 4. Quem não terminou o cadastro não anuncia nem registra interesse (que mostra o telefone de quem anunciou).
--    Sem auth.uid() é o painel ou uma carga de dados: passa.
CREATE OR REPLACE FUNCTION public.vt_exige_cadastro_completo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.vt_usuario WHERE user_id = auth.uid() AND cadastro_completo_em IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Termine o cadastro para continuar. É só um passo.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS vt_anuncio_cadastro_completo ON public.vt_anuncio;
CREATE TRIGGER vt_anuncio_cadastro_completo BEFORE INSERT ON public.vt_anuncio
  FOR EACH ROW EXECUTE FUNCTION public.vt_exige_cadastro_completo();
DROP TRIGGER IF EXISTS vt_match_evento_cadastro_completo ON public.vt_match_evento;
CREATE TRIGGER vt_match_evento_cadastro_completo BEFORE INSERT ON public.vt_match_evento
  FOR EACH ROW EXECUTE FUNCTION public.vt_exige_cadastro_completo();

-- 5. Tentativas de CPF, por conta e por dia. O site não lê nem escreve aqui.
CREATE TABLE IF NOT EXISTS public.vt_tentativa_documento (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dia DATE NOT NULL,
  tentativas INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, dia)
);
ALTER TABLE public.vt_tentativa_documento ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.vt_tentativa_documento FROM PUBLIC, anon, authenticated;

-- 6. Dígitos verificadores, com o mesmo cálculo de src/lib/documentos.ts. Os pesos vão de 2 em diante, da direita para a esquerda:
--    até 11 no CPF; até 9, e recomeçam, no CNPJ.
CREATE OR REPLACE FUNCTION public.vt_documento_valido(p_numero TEXT, p_tamanho INTEGER)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  v_ciclo INTEGER := CASE WHEN p_tamanho = 11 THEN 10 ELSE 8 END;
  v_soma INTEGER;
BEGIN
  IF p_numero IS NULL OR length(p_numero) <> p_tamanho OR p_numero !~ '^[0-9]+$' OR p_numero ~ '^(.)\1+$' THEN
    RETURN false;
  END IF;
  FOR v_base IN (p_tamanho - 2)..(p_tamanho - 1) LOOP
    v_soma := 0;
    FOR i IN 1..v_base LOOP
      v_soma := v_soma + substr(p_numero, i, 1)::INTEGER * (2 + (v_base - i) % v_ciclo);
    END LOOP;
    IF (v_soma * 10 % 11) % 10 <> substr(p_numero, v_base + 1, 1)::INTEGER THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END;
$$;

-- 7. Termina o cadastro. Responde com um código, sem levantar erro: um erro desfaria a contagem das tentativas.
CREATE OR REPLACE FUNCTION public.vt_completar_cadastro(
  p_nome TEXT, p_tipo TEXT, p_telefone TEXT, p_cpf TEXT, p_cnpj TEXT, p_versao_politica TEXT, p_versao_termos TEXT
)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_formas JSONB := COALESCE(auth.jwt()->'amr', '[]'::jsonb);
  v_dia DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::DATE;
  v_completo TIMESTAMPTZ;
  v_tentativas INTEGER;
BEGIN
  IF v_uid IS NULL THEN RETURN 'sem_sessao'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_uid AND email_confirmed_at IS NOT NULL) THEN
    RETURN 'abra_o_link';
  END IF;

  SELECT cadastro_completo_em INTO v_completo FROM vt_usuario WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RETURN 'sem_perfil'; END IF;
  IF v_completo IS NOT NULL THEN RETURN 'ja_completo'; END IF;

  -- Só termina quem entrou pelo link do e-mail. Quem entrou com senha pode ser o estranho que pediu o cadastro antes da dona.
  IF jsonb_typeof(v_formas) <> 'array'
     OR v_formas @> '[{"method": "password"}]'
     OR NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(v_formas) f
       WHERE f->>'method' IN ('otp', 'magiclink', 'recovery', 'email/signup', 'invite')
     ) THEN
    RETURN 'abra_o_link';
  END IF;

  IF COALESCE(trim(p_nome), '') = '' OR length(trim(p_nome)) > 200
     OR p_tipo IS NULL OR p_tipo NOT IN ('C', 'E')
     OR COALESCE(p_telefone, '') !~ '^[1-9][0-9]9[0-9]{8}$'
     OR COALESCE(p_versao_politica, '') = '' OR COALESCE(p_versao_termos, '') = ''
     OR (COALESCE(p_cnpj, '') <> '' AND NOT vt_documento_valido(p_cnpj, 14)) THEN
    RETURN 'dados_invalidos';
  END IF;
  IF NOT vt_documento_valido(p_cpf, 11) THEN RETURN 'cpf_invalido'; END IF; -- não conta: não revela nada

  INSERT INTO vt_tentativa_documento AS t (user_id, dia, tentativas) VALUES (v_uid, v_dia, 1)
    ON CONFLICT (user_id, dia) DO UPDATE SET tentativas = t.tentativas + 1
    RETURNING tentativas INTO v_tentativas;
  IF v_tentativas > 5 THEN RETURN 'limite'; END IF;

  BEGIN
    UPDATE vt_usuario SET
      nome = trim(p_nome), tipo_usuario = p_tipo, telefone = p_telefone, documento = p_cpf, cnpj = NULLIF(p_cnpj, ''),
      aceite_privacidade_em = now(), versao_politica = p_versao_politica,
      aceite_termos_em = now(), versao_termos = p_versao_termos,
      cadastro_completo_em = now()
    WHERE user_id = v_uid;
  EXCEPTION WHEN unique_violation THEN
    RETURN 'cpf_em_uso'; -- só este bloco é desfeito; a contagem fica
  END;
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.vt_completar_cadastro(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vt_completar_cadastro(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- A VOLTA (só se precisar; primeiro o site volta à versão anterior, depois rode isto no SQL Editor, sem os traços):
-- DROP TRIGGER IF EXISTS vt_anuncio_cadastro_completo ON public.vt_anuncio;
-- DROP TRIGGER IF EXISTS vt_match_evento_cadastro_completo ON public.vt_match_evento;
-- DROP TRIGGER IF EXISTS vt_usuario_trava_documento ON public.vt_usuario;
-- DROP FUNCTION IF EXISTS public.vt_exige_cadastro_completo();
-- DROP FUNCTION IF EXISTS public.vt_trava_documento();
-- DROP FUNCTION IF EXISTS public.vt_completar_cadastro(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.vt_documento_valido(TEXT, INTEGER);
-- DROP TABLE IF EXISTS public.vt_tentativa_documento;
-- E rode de novo a migração 20261228190000 (v3.3). A coluna cadastro_completo_em fica: ela guarda a data do cadastro.

-- Fim da migração V3.4 (cadastro depois do link)
