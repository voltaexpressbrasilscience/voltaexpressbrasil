# Volta Express Brasil — plataforma

Plataforma web que liga quem tem caminhão a quem tem carga, com foco no frete de retorno. O motorista anuncia o caminhão e a rota; o embarcador anuncia a carga. O match ordena os anúncios pela rota e pela data, e o contato é feito direto pelo WhatsApp.

**O que a plataforma não faz hoje:** não intermedeia o pagamento, não emite CIOT e não verifica a identidade de quem se cadastra (confere só o formato do CPF, do CNPJ e do WhatsApp). O frete e as condições são combinados entre as partes.

## Stack

- React 18 + TypeScript, com Vite
- Tailwind CSS + shadcn/ui
- Supabase: Postgres com RLS, Auth e Edge Functions (`route-distance`, `route-cities`)
- Google Maps no navegador (mapa e rota)
- Testes: Vitest + Testing Library (jsdom)

## Rodar localmente

Requisitos: Node 22 e npm (o projeto usa só `package-lock.json`).

1. Clone e instale:

   ```bash
   git clone https://github.com/voltaexpressbrasilscience/voltaexpressbrasil.git
   cd voltaexpressbrasil
   npm ci
   ```

2. Crie um `.env` na raiz (ele não vai para o Git) com as chaves do seu projeto Supabase e do Maps:

   ```env
   VITE_SUPABASE_URL=https://<seu-projeto>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<chave pública do Supabase>
   VITE_GOOGLE_MAPS_BROWSER_KEY=<chave do Maps restrita ao seu domínio>
   VITE_SITE_URL=http://localhost:8080
   ```

   `VITE_SITE_URL` é o endereço usado nos links dos e-mails (confirmação e troca de senha). Em produção, é o domínio do site.

3. Prepare o banco: aplique as migrations de `supabase/migrations/` em ordem e publique as functions de `supabase/functions/`. O roteiro passo a passo está em [docs/APLICAR-NO-DEV.md](docs/APLICAR-NO-DEV.md).

4. Suba o servidor:

   ```bash
   npm run dev   # http://localhost:8080
   ```

## Checagens

O CI (`.github/workflows/qualidade.yml`) roda os mesmos 4 passos depois do `npm ci`. Rode antes de abrir um PR:

```bash
npm run lint
npx tsc --noEmit -p tsconfig.app.json
npm test          # não precisa de Supabase: os testes usam variáveis falsas
npm run build
```

## Branches

- `main`: o que está publicado. Só recebe PR revisado.
- Uma branch por entrega: `feature/…`, `fix/…` ou `docs/…`, mesclada com `--no-ff`.

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/STATUS-MVP.md](docs/STATUS-MVP.md) | Status e o que falta para o MVP |
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Arquitetura |
| [docs/MATCH-PONTUACAO-V3.md](docs/MATCH-PONTUACAO-V3.md) | Regras e pontuação do match |
| [docs/AMBIENTE-LOCAL.md](docs/AMBIENTE-LOCAL.md) | Ambiente local e passagem para produção |
| [docs/APLICAR-NO-DEV.md](docs/APLICAR-NO-DEV.md) | Roteiro para aplicar as migrations e testar |
| [docs/DEMONSTRACAO-V3.md](docs/DEMONSTRACAO-V3.md) | Usuários e anúncios de demonstração |
| [docs/DECISOES.md](docs/DECISOES.md) | Decisões do produto |
| [docs/sql/](docs/sql/) | Consultas de diagnóstico e de demonstração |

---

por Volta Express Brasil · Douglas A B Novato
