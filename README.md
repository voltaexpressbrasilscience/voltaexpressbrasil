# Volta Express Brasil — plataforma

Plataforma web que liga quem tem caminhão a quem tem carga, com foco no frete de retorno. O motorista anuncia o caminhão e a rota; o embarcador anuncia a carga. O match ordena os anúncios pela rota e pela data, e o contato é feito direto pelo WhatsApp.

**O que a plataforma não faz hoje:** não intermedeia o pagamento, não emite CIOT e não verifica a identidade de quem se cadastra (confere só o formato do CPF, do CNPJ e do WhatsApp). O frete e as condições são combinados entre as partes.

## Stack

- React 18 + TypeScript, com Vite
- Tailwind CSS + shadcn/ui
- Supabase: Postgres com RLS, Auth e Edge Function `route-distance` (a `route-cities` é antiga: nenhuma tela a usa, e ela não deve ser publicada)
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

2. Só para olhar as telas, sem banco, suba com um endereço fictício:

   ```bash
   VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=teste npm run dev -- --host localhost
   ```

   Abra http://localhost:8080. As telas públicas abrem, mas não há login, cadastro nem anúncios. Ctrl+C para o servidor. Sem as duas variáveis, a tela para na abertura e não carrega.

### Com banco

1. Crie um `.env` na raiz (ele não vai para o Git) com as chaves do seu projeto Supabase de **desenvolvimento** e do Maps. Com as chaves da produção, o que você cadastrar é gravado no site de verdade.

   ```env
   VITE_SUPABASE_URL=https://<seu-projeto>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<chave pública do Supabase>
   VITE_GOOGLE_MAPS_BROWSER_KEY=<chave do Maps restrita ao seu domínio>
   VITE_SITE_URL=http://localhost:8080
   ```

   `VITE_SITE_URL` é o endereço usado nos links dos e-mails (confirmação e troca de senha). Em produção, é o domínio do site.

2. Prepare o banco: aplique as migrations de `supabase/migrations/` em ordem e publique as functions de `supabase/functions/`. O roteiro passo a passo está em [docs/APLICAR-NO-DEV.md](docs/APLICAR-NO-DEV.md).

3. Suba o servidor:

   ```bash
   npm run dev -- --host localhost   # http://localhost:8080
   ```

## Checagens

O CI (`.github/workflows/qualidade.yml`) roda os mesmos 4 passos depois do `npm ci`. Rode antes de abrir um PR:

```bash
npm run lint      # termina com 0 erros; os 8 avisos são conhecidos
npx tsc --noEmit -p tsconfig.app.json
npm test          # não precisa de Supabase: os testes usam variáveis falsas
npm run build
```

Com o computador ocupado, um teste pode falhar com "Test timed out". Rode de novo com menos processos: `npm test -- --maxWorkers=3 --minWorkers=1`.

## Branches

- `main`: a versão de produção. Só recebe PR revisado.
- Uma branch por entrega: `feature/…`, `fix/…` ou `docs/…`, mesclada com `--no-ff`.

## Montar

O Vite gera o site na pasta `dist/`. Para ver o resultado montado, com o endereço fictício:

```bash
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=teste npm run build
npm run preview -- --host localhost   # http://localhost:4173
```

## Documentação

Os documentos com o aviso "Registro histórico" no topo contam como o projeto chegou aqui e não valem como estado atual.

| Documento | Conteúdo |
|---|---|
| [docs/MVP.md](docs/MVP.md) | Critérios do MVP e o que falta |
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Arquitetura |
| [docs/MATCH-PONTUACAO-V3.md](docs/MATCH-PONTUACAO-V3.md) | Regras e pontuação do match |
| [docs/AMBIENTE-LOCAL.md](docs/AMBIENTE-LOCAL.md) | Ambiente local e passagem para produção |
| [docs/APLICAR-NO-DEV.md](docs/APLICAR-NO-DEV.md) | Roteiro para aplicar as migrations e testar |
| [docs/DEMONSTRACAO-V3.md](docs/DEMONSTRACAO-V3.md) | Usuários e anúncios de demonstração |
| [docs/DECISOES.md](docs/DECISOES.md) | Decisões do produto |
| [docs/sql/](docs/sql/) | Consultas de diagnóstico e de demonstração |

## Licença

Este repositório ainda não tem arquivo de licença.

---

por Volta Express Brasil · Douglas A B Novato
