-- V3.3 — O CPF só fica preso à conta depois que a pessoa confirma o e-mail
-- NÃO TESTADA NO SUPABASE: testada num PostgreSQL 16 local, depois das 15 migrações anteriores.
-- Antes: o CPF era gravado assim que a conta nascia. Um estranho, ou um erro de digitação, prendia o CPF de outra pessoa
-- sem confirmar nada, e o cadastro respondia erro só para CPF repetido, o que revelava quem já tinha conta.
-- Agora: a conta nasce sem CPF. Ele vem dos dados do cadastro quando o e-mail é confirmado. Se já for de outra conta,
-- o campo fica vazio, a confirmação segue normal e a tela de Perfil pede o CPF.
-- Segura para rodar mais de uma vez. Não solta o CPF de contas antigas que nunca confirmaram o e-mail.

-- 1. O CPF pode ficar vazio. O UNIQUE continua: vários NULL não conflitam; vários '' conflitavam.
ALTER TABLE public.vt_usuario ALTER COLUMN documento DROP NOT NULL;
UPDATE public.vt_usuario SET documento = NULL WHERE documento = '';
COMMENT ON COLUMN public.vt_usuario.documento IS 'CPF do responsável pela conta. Gravado depois da confirmação do e-mail; vazio quando o CPF do cadastro já era de outra conta (o Perfil pede).';

-- 2. Criação do perfil no cadastro: igual à versão da v3.2 (20261110120000_v32_aceite_termos.sql), mas sem o CPF.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.vt_usuario (
    user_id, nome, tipo_usuario, telefone, cnpj, aceite_privacidade_em, versao_politica,
    aceite_termos_em, versao_termos
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', 'Usuário'),
    COALESCE(NEW.raw_user_meta_data->>'tipo_usuario', 'C'),
    COALESCE(NEW.raw_user_meta_data->>'telefone', ''),
    NULLIF(NEW.raw_user_meta_data->>'cnpj', ''),
    CASE WHEN NEW.raw_user_meta_data->>'aceite_privacidade' = 'true' THEN now() END,
    NULLIF(NEW.raw_user_meta_data->>'versao_politica', ''),
    CASE WHEN COALESCE(NEW.raw_user_meta_data->>'versao_termos', '') <> '' THEN now() END,
    NULLIF(NEW.raw_user_meta_data->>'versao_termos', '')
  )
  ON CONFLICT (user_id) DO UPDATE SET
    nome = EXCLUDED.nome,
    tipo_usuario = EXCLUDED.tipo_usuario,
    telefone = EXCLUDED.telefone,
    cnpj = EXCLUDED.cnpj,
    aceite_privacidade_em = EXCLUDED.aceite_privacidade_em,
    versao_politica = EXCLUDED.versao_politica,
    aceite_termos_em = EXCLUDED.aceite_termos_em,
    versao_termos = EXCLUDED.versao_termos;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. E-mail confirmado: grava o CPF do cadastro, se ele tem 11 números e a conta ainda não tem CPF.
--    O CPF repetido não pode derrubar a confirmação: o link do e-mail deixaria de funcionar.
CREATE OR REPLACE FUNCTION public.handle_email_confirmado()
RETURNS TRIGGER AS $$
DECLARE
  v_cpf TEXT := regexp_replace(COALESCE(NEW.raw_user_meta_data->>'documento', ''), '[^0-9]', '', 'g');
BEGIN
  IF length(v_cpf) = 11 THEN
    BEGIN
      UPDATE public.vt_usuario SET documento = v_cpf WHERE user_id = NEW.id AND documento IS NULL;
    EXCEPTION WHEN unique_violation THEN
      NULL; -- o CPF é de outra conta: fica vazio, e o Perfil pede
    END;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_email_confirmado ON auth.users;
CREATE TRIGGER on_auth_user_email_confirmado
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.handle_email_confirmado();

-- Conta que já nasce confirmada (criada pelo painel). Os gatilhos rodam em ordem de nome: este vem depois de on_auth_user_created.
DROP TRIGGER IF EXISTS on_auth_user_ja_confirmado ON auth.users;
CREATE TRIGGER on_auth_user_ja_confirmado
  AFTER INSERT ON auth.users
  FOR EACH ROW WHEN (NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.handle_email_confirmado();

-- Fim da migração V3.3 (CPF depois da confirmação)
