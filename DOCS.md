# LLM Playground

Projeto de estudo de IA/LLMs construído com Next.js 16 e React 19. O objetivo é ter um ambiente onde se possa enviar um mesmo prompt para diferentes modelos (LLaMA, Mixtral, Gemma, GPT-4, Claude) e comparar respostas, latência e comportamento.

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Next.js `16.2.6` (App Router) |
| UI | React `19.2.4` |
| Estilo | Tailwind CSS `v4` (via `@tailwindcss/postcss`) |
| Linguagem | TypeScript `5` |
| Lint | ESLint `9` + `eslint-config-next` |
| Provider de LLM | `groq-sdk` `^1.2.0` (somente Groq implementado até agora) |

> Importante: este Next.js é a versão 16 e tem breaking changes em relação a versões anteriores. Consulte `node_modules/next/dist/docs/` antes de assumir APIs que você "já conhece".

## Estrutura de pastas

```
llm-playground/
├── app/
│   ├── api/
│   │   └── chat/
│   │       └── route.ts        # Endpoint POST /api/chat
│   ├── globals.css             # Estilos globais + Tailwind
│   ├── layout.tsx              # Root layout (Geist font, html/body)
│   └── page.tsx                # Home page (ainda o boilerplate do create-next-app)
├── components/
│   ├── ModelSelector.tsx       # VAZIO — botões para escolher o modelo
│   ├── PromptInput.tsx         # Textarea controlada do prompt
│   └── ResponseCard.tsx        # VAZIO — card que exibe a resposta
├── hooks/
│   └── useChat.ts              # Hook React com toda a lógica de chamada à API
├── lib/
│   ├── models/
│   │   └── models.ts           # Catálogo de modelos disponíveis + helper getModel()
│   ├── providers/
│   │   ├── anthropic.ts        # VAZIO — provider para Claude
│   │   ├── groq.ts             # Provider implementado (LLaMA/Mixtral/Gemma)
│   │   └── openai.ts           # VAZIO — provider para GPT-4
│   └── types/
│       └── types.ts            # Tipos compartilhados (ModelId, Model, ChatRequest, ChatResponse)
├── public/                     # Assets estáticos (svgs do template)
├── AGENTS.md                   # Instruções para agentes de IA trabalhando no repo
├── CLAUDE.md                   # Re-exporta AGENTS.md
├── next.config.ts              # Config do Next (vazia)
├── tsconfig.json
├── eslint.config.mjs
└── postcss.config.mjs
```

## Fluxo de dados

```
[User] → PromptInput → useChat.sendMessage(modelId)
                       │
                       │ fetch POST /api/chat { prompt, modelId }
                       ▼
         app/api/chat/route.ts (Route Handler)
                       │
                       │ valida body → getModel(modelId)
                       │ chama groqChat(req)
                       ▼
         lib/providers/groq.ts
                       │
                       │ Groq SDK → completions.create({ model, messages })
                       ▼
                  Groq API
                       │
                       ▼
         ChatResponse { response, modelId, duration } → JSON
                       │
                       ▼
         useChat → setResponse(data) → ResponseCard renderiza
```

## Tipos centrais (`lib/types/types.ts`)

```ts
type ModelId = "llama" | "mixtral" | "gemma" | "gpt4" | "claude"

interface Model {
  id: ModelId
  label: string
  provider: "groq" | "openai" | "anthropic"
  model: string       // ID que o provider espera (ex: "llama3-8b-8192")
  color: string       // classes Tailwind para o botão do ModelSelector
}

interface ChatRequest  { prompt: string; modelId: ModelId }
interface ChatResponse { response: string; modelId: ModelId; duration: number }
```

`duration` é medido no provider (`Date.now()` antes/depois da chamada) e devolvido em milissegundos — útil para comparar performance entre modelos.

## Modelos cadastrados (`lib/models/models.ts`)

| `id` | Label | Provider | Modelo upstream |
|---|---|---|---|
| `llama` | LLaMA 3 | groq | `llama3-8b-8192` |
| `mixtral` | Mixtral | groq | `mixtral-8x7b-32768` |
| `gemma` | Gemma | groq | `gemma-7b-it` |

`ModelId` ainda declara `"gpt4"` e `"claude"`, mas não há entradas em `MODELS` nem providers implementados.

## API — `POST /api/chat`

**Request body**
```json
{ "prompt": "string", "modelId": "llama | mixtral | gemma | gpt4 | claude" }
```

**Respostas**
- `200` → `ChatResponse`
- `400` → `{ "error": "prompt e modelId são obrigatórios" }`
- `404` → `{ "error": "Modelo <id> não encontrado" }`
- `500` → `{ "error": "Erro interno do servidor" }`

Implementação em `app/api/chat/route.ts:6`. Hoje só roteia para `groqChat` — não há despacho por `provider`.

## Hook `useChat` (`hooks/useChat.ts`)

Estado exposto:
- `prompt`, `setPrompt`
- `response: ChatResponse | null`
- `loading: boolean`
- `activeModel: ModelId | null` — qual modelo está respondendo agora
- `error: string | null`
- `sendMessage(modelId)` — dispara o request
- `reset()` — limpa tudo

Pontos relevantes:
- Não cancela request anterior se o usuário clicar em outro modelo (não há `AbortController`).
- Não tem histórico de mensagens — é "1 prompt → 1 resposta", sempre substituindo a anterior.
- `err: any` no `catch` deveria ser `unknown` (regra TS estrita).

## Componentes

| Arquivo | Estado | O que faz |
|---|---|---|
| `PromptInput.tsx` | Implementado | Textarea controlada, props `value`, `onChange`, `disabled` |
| `ModelSelector.tsx` | **Vazio** | Deve renderizar um botão por modelo de `MODELS` e chamar `sendMessage(id)` |
| `ResponseCard.tsx` | **Vazio** | Deve mostrar `response.response`, `modelId`, `duration`, estados de loading/erro |

## Página principal (`app/page.tsx`)

**Ainda é o boilerplate do `create-next-app`.** O hook e os componentes ainda não foram plugados aqui — esse é o primeiro fio solto a amarrar.

## Variáveis de ambiente

| Variável | Onde | Necessária para |
|---|---|---|
| `GROQ_API_KEY` | `lib/providers/groq.ts:6` | Chamar a API da Groq |

Crie um `.env.local` na raiz:
```
GROQ_API_KEY=gsk_...
```

> Futuramente: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`.

## Como rodar

```bash
npm install
# crie .env.local com GROQ_API_KEY
npm run dev      # http://localhost:3000
npm run lint
npm run build
npm run start
```

## Status atual / pontos em aberto

1. `app/page.tsx` precisa ser reescrita usando `useChat` + os 3 componentes.
2. `components/ModelSelector.tsx` e `components/ResponseCard.tsx` estão vazios.
3. `lib/providers/anthropic.ts` e `lib/providers/openai.ts` estão vazios — `ModelId` já reserva `"gpt4"` e `"claude"`.
4. `app/api/chat/route.ts` hoje chama `groqChat` diretamente; quando entrarem novos providers vai precisar de um *dispatcher* por `model.provider`.
5. Sem streaming — a resposta vem inteira via `await res.json()`. Streaming token-a-token é a próxima evolução natural.
6. Sem histórico/contexto multi-turn — cada `sendMessage` é independente.
7. Sem cancelamento de request (`AbortController`).
8. `metadata` em `app/layout.tsx` ainda é "Create Next App" — bom atualizar.

## Convenções observadas no código

- App Router do Next 16 (sem `pages/`).
- Aliases TS: `@/lib/...` resolvendo para a raiz do projeto.
- Estilo: Tailwind v4 inline nas classes (sem CSS modules).
- Mensagens de erro em português no backend (`"prompt e modelId são obrigatórios"`).
- Tipagem estrita — `ModelId` é union literal, não `string`.
