# Guia de Estudo — LLM Playground

Este documento é uma releitura do projeto **com foco em aprender os conceitos de IA/LLM por trás de cada decisão**. Não é documentação de API — é guia de estudo. Para a doc seca, ver `DOCS.md`.

---

## 1. O que foi construído (visão geral)

Um playground web onde **3 modelos diferentes recebem o mesmo prompt em paralelo** e cada um responde em sua própria coluna. Existe um **"modo discussão"** opcional: quando ligado, cada modelo recebe junto com o prompt as respostas dos outros modelos como contexto — permitindo que critiquem, refinem ou discordem entre si.

```
┌────────────────────────────────────────────────────────────────┐
│  LLM Playground                       [✓] Modo discussão  Limpar│
├────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Prompt: explique recursão com um exemplo                 │  │
│  └──────────────────────────────────────────────────────────┘  │
│  [LLaMA 8B] [LLaMA 70B] [Qwen 32B]                             │
├────────────┬───────────────┬──────────────────────────────────┤
│ LLaMA 8B   │ LLaMA 70B     │ Qwen 32B                         │
│ (rápido,   │ (lento,       │ (família diferente,              │
│ resposta   │ resposta      │ estilo diferente)                │
│ curta)     │ detalhada)    │                                  │
└────────────┴───────────────┴──────────────────────────────────┘
```

---

## 2. Conceitos centrais de IA/LLM que este projeto te ensina

### 2.1 Roles em chat completion (`system` / `user` / `assistant`)

A API de chat de qualquer LLM moderno (OpenAI, Anthropic, Groq, etc.) trabalha com **mensagens tipadas por papel**:

| Role | O que é | Quem escreve |
|---|---|---|
| `system` | Instruções gerais, persona, contexto de fundo | O dev (você) |
| `user` | A pergunta/pedido concreto | O usuário final |
| `assistant` | A resposta do modelo | O próprio modelo |

O `system` molda **como** o modelo vai responder — sem treinar nada, sem mexer em pesos. É a alavanca mais barata e poderosa que você tem.

**Onde aparece neste projeto:** `lib/providers/groq.ts:18-23` — quando "Modo discussão" está ON, montamos um `system` que diz *"você é o modelo X, os outros responderam Y e Z, agora você responde considerando isso"*.

### 2.2 Prompt augmentation

É o ato de **modificar o prompt antes de enviar pro modelo**. Pode ser:
- Injetar contexto (system prompt enriquecido)
- Recuperar documentos relevantes (RAG)
- Adicionar exemplos few-shot
- Reescrever a pergunta do usuário

**Neste projeto:** o "Modo discussão" é a augmentation mais simples possível — pega as respostas dos siblings e empacota como `system` antes de chamar o modelo.

### 2.3 Resposta síncrona vs streaming

Hoje fazemos:
```ts
const data = await res.json()  // espera a resposta INTEIRA chegar
```
Isso é **síncrono**. O usuário fica olhando "Carregando..." até o modelo terminar tudo.

A alternativa é **streaming**: o modelo emite tokens à medida que gera, e a UI os mostra um a um (efeito ChatGPT digitando). Tecnicamente envolve **Server-Sent Events** (SSE) ou `ReadableStream` no Web Streams API. É o próximo grande passo deste projeto.

### 2.4 Modelos têm **data de validade**

A gente viu isso na prática: `llama3-8b-8192` e `gemma-7b-it` foram descontinuados pelo Groq sem aviso prévio. Por isso, **hard-codar IDs de modelo é frágil** — em produção, isso costuma vir de config externa (feature flag, banco, ENV) pra ser trocado sem deploy.

### 2.5 Comparação multi-modelo (o coração deste playground)

Mandar o mesmo prompt pra modelos diferentes te ensina, na prática, que:
- **Tamanho importa**: 8B vs 70B vs 32B respondem em qualidades muito diferentes
- **Família importa**: LLaMA (Meta) e Qwen (Alibaba) têm "personalidades" diferentes — uns mais formais, outros mais diretos
- **Latência é trade-off**: o 8B responde em ~300ms, o 70B leva 1-2s. Em produção isso decide qual modelo você usa pra cada cenário

### 2.6 Markdown como formato de saída padrão de LLM

LLMs respondem em **markdown** por default — usam `**bold**`, `# headings`, `` ```code``` ``, listas. Se você renderiza isso como texto cru, fica ilegível. Por isso integramos `react-markdown` + `rehype-highlight` — esse é o stack canônico pra renderizar saída de LLM no browser.

---

## 3. Arquitetura — o fluxo de uma request

```
┌──────────────┐  click  ┌─────────────────┐
│ ModelSelector│ ──────▶ │ useChat hook    │
└──────────────┘         │ .sendMessage()  │
                         └────────┬────────┘
                                  │ POST /api/chat
                                  │ { prompt, modelId, siblings }
                                  ▼
                         ┌─────────────────┐
                         │ route.ts        │
                         │ valida + chama  │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │ groqChat()      │
                         │ monta system+   │
                         │ user messages   │
                         └────────┬────────┘
                                  │ Groq SDK
                                  ▼
                         ┌─────────────────┐
                         │ Groq API        │
                         │ (LLM externo)   │
                         └────────┬────────┘
                                  │ ChatResponse
                                  ▼
                         ┌─────────────────┐
                         │ ResponseCard    │
                         │ render markdown │
                         └─────────────────┘
```

**Por que essa separação?** Três motivos não-óbvios:

1. **Segurança**: a `GROQ_API_KEY` **nunca** sai do servidor. Se a chamada fosse direto do navegador, qualquer um abria DevTools e roubava sua chave.
2. **Abstração**: `route.ts` despacha pro provider certo. Quando você adicionar Anthropic e OpenAI, o frontend não muda — só o backend ganha mais `if`s (ou um dispatcher).
3. **Validação centralizada**: rate limiting, autenticação, logging — tudo fica no servidor. Cliente é "burro".

---

## 4. Walkthrough arquivo por arquivo

### 4.1 `lib/types/types.ts` — o contrato

```ts
export type ModelId = "llama-8b" | "llama-70b" | "qwen" | "gpt4" | "claude"
```

**Por que union literal e não `string`?** Porque o TypeScript te avisa em compile time se você esquecer de tratar um `ModelId`. Tente adicionar um novo modelo sem registrá-lo em `MODELS` — o TS chia. Isso é **type-driven development**: o tipo é seu primeiro teste.

`SiblingResponse` é o formato compacto que mandamos pro backend no "modo discussão" — só `label` e `response`, sem `duration` nem `modelId` (informação desnecessária pro system prompt).

### 4.2 `lib/models/models.ts` — o registro de modelos

Catálogo central: `id` (interno), `label` (UI), `provider` (qual SDK chamar), `model` (string que o provider entende), `color` (Tailwind classes pro botão).

**Conceito de design importante:** a coluna `model` é uma string **externa** (do Groq). A coluna `id` é uma string **interna**. Quando o Groq descontinuou modelos, **só essa coluna mudou** — todo o resto do código continuou funcionando. Isso é **isolamento de mudança externa**.

### 4.3 `lib/providers/groq.ts` — adaptador para a Groq

Aqui mora a lógica de **montar a request para a Groq API**:

```ts
const messages: Groq.Chat.Completions.ChatCompletionMessageParam[] = []

if (req.siblings && req.siblings.length > 0) {
  messages.push({ role: "system", content: buildSystemPrompt(...) })
}

messages.push({ role: "user", content: req.prompt })
```

Note três coisas:

1. **`system` só é adicionado se há siblings**. Primeira rodada → sem system → modelo responde "limpo".
2. **`messages` é um array** — porque a API de chat espera uma sequência. Hoje sempre é `[system?, user]`. Quando virar multi-turn, vai ser `[system, user, assistant, user, assistant, user, ...]`.
3. **`duration`** é medido aqui, não no frontend — porque queremos o tempo do **servidor**, não incluindo o round-trip de rede até o navegador.

`buildSystemPrompt()` é a coisa mais "AI" do arquivo: ela é onde você esculpe a personalidade/contexto do modelo. **Reescrever esse texto muda completamente como os modelos se comportam**. Brinca com isso — substitua por *"você é um revisor sênior crítico e sarcástico"* e veja a diferença.

### 4.4 `app/api/chat/route.ts` — o endpoint HTTP

App Router do Next.js 16. Route Handler que aceita `POST` em `/api/chat`.

**Por que `route.ts` é tão fino?** Porque a regra é: **route handler valida e despacha, provider faz o trabalho**. Se hoje você só tem Groq, o `route.ts` parece sobra. Mas no dia que adicionar Anthropic/OpenAI, vai virar:

```ts
const fn = { groq: groqChat, anthropic: anthropicChat, openai: openaiChat }[model.provider]
const response = await fn(body)
```

E o frontend nem percebe.

**Outra coisa**: o tratamento de erro foi melhorado pra propagar o erro real (`error.message`) em vez de "Erro interno do servidor". Isso é debuggability — em dev você quer ver o erro real; em produção você ofuscaria de novo.

### 4.5 `hooks/useChat.ts` — o estado da conversa

Esse hook concentra **toda a lógica de UI relacionada a chamar a LLM**. Por que extrair pra hook?

- A `page.tsx` fica **declarativa**: só renderiza o que o hook expõe
- Reutilizável: se você criar outra página (ex: `/single-model`), o hook serve
- Testável: hooks são funções, dá pra testar isolado

**Estado interno (chave!):**

```ts
const [responses, setResponses] = useState<ResponseMap>({})  // mapa por ModelId
const [loading, setLoading]     = useState<LoadingMap>({})   // mapa por ModelId
const [errors, setErrors]       = useState<ErrorMap>({})     // mapa por ModelId
```

**Por que mapas?** Porque você pode ter os 3 modelos respondendo **ao mesmo tempo** (cliques em paralelo). Cada um precisa de seu próprio estado. Se `loading` fosse `boolean` global, você não conseguiria mostrar "LLaMA carregando, Qwen pronto, 70B com erro" — que é justamente a feature.

**Concorrência sem `Promise.all`**: cada `sendMessage(modelId)` é uma chamada independente. O React faz seu próprio gerenciamento — basta cada uma atualizar seu slot no map. Esse é um padrão idiomático React: **estado paralelo via map indexado**.

**Coleta de siblings:**

```ts
const siblings = shareContext
  ? MODELS.filter(m => m.id !== modelId).map(...).filter(...)
  : []
```

Quando `shareContext` (toggle "Modo discussão") está OFF, `siblings = []` sempre. O backend olha pra esse array e decide se injeta `system` ou não. **Frontend e backend cooperam, ambos têm a lógica explícita** — não há "magic flag".

### 4.6 `app/page.tsx` — a composição

`"use client"` no topo porque o componente usa hook (`useChat`) com `useState`. Server Components não podem ter estado.

Arquitetura visual:
- `<main flex flex-col min-h-0>` — coluna full-height, sem overflow
- `<header shrink-0>` — não comprime
- `<PromptInput + ModelSelector shrink-0>` — também não comprime
- `<div grid grid-cols-3 flex-1 min-h-0>` — ocupa o resto **e permite scroll interno nos filhos**

O **truque crítico** é `min-h-0`. Em flex/grid, filhos têm `min-height: auto` por padrão, e isso **bloqueia** o `overflow-y-auto` dos cards. Adicionando `min-h-0` no path inteiro (main → grid → card), o scroll interno funciona.

Isso não é AI, é CSS — mas é o tipo de coisa que **só descobre fazendo**. Anota.

### 4.7 `app/layout.tsx` — a fundação

```tsx
<html h-full>
  <body h-full flex flex-col overflow-hidden>
```

`h-full` (height: 100%) **trava** o body na altura do viewport. `overflow-hidden` impede qualquer vazamento. Esse é o **container raiz** que permite todo o esquema de scroll interno funcionar.

Se o body fosse `min-h-full`, ele cresceria com o conteúdo e nossos cards nunca teriam altura limitada — o scroll interno nunca dispararia.

### 4.8 `components/PromptInput.tsx`

Simples: textarea controlada via `value` + `onChange`. Recebe `disabled` (vem de `anyLoading`).

Decisão: `disabled` durante qualquer loading evita o usuário mudar o prompt enquanto requests estão voando — porque cada request **captura o prompt no momento do `sendMessage()`**, mas se a UI exibe o NOVO prompt enquanto cards mostram resposta do ANTIGO, fica confuso.

### 4.9 `components/ModelSelector.tsx`

Itera sobre `MODELS` renderizando um botão por modelo. Recebe:
- `onSelect(modelId)` — callback
- `loading: Record<ModelId, boolean>` — qual modelo está in-flight
- `disabled: boolean` — global (ex: prompt vazio)

Botão fica disabled **individualmente** quando aquele modelo está carregando, mas os outros continuam clicáveis. Esse é o detalhe que viabiliza paralelismo na UI.

### 4.10 `components/ResponseCard.tsx`

Quatro estados visuais (mutuamente exclusivos):
1. `loading` → "Carregando..."
2. `error` → mensagem vermelha
3. `response` → markdown renderizado
4. Nenhum → "Aguardando prompt..."

A renderização de markdown usa:

```tsx
<ReactMarkdown
  remarkPlugins={[remarkGfm]}        // tabelas, checkboxes, autolinks
  rehypePlugins={[rehypeHighlight]}  // adiciona classes hljs aos code blocks
>
  {response.response}
</ReactMarkdown>
```

A pipeline de markdown tem dois estágios:
1. **`remark`** = manipula o AST do markdown (texto)
2. **`rehype`** = manipula o AST do HTML (depois da conversão)

`remarkGfm` roda no estágio 1 (entende sintaxe extra), `rehypeHighlight` roda no estágio 2 (já é HTML, ele só aplica classes nas `<pre><code>`). Esse é um padrão geral de pipelines de markdown — `remark` para sintaxe, `rehype` para HTML.

### 4.11 `app/globals.css`

Duas seções:

1. **Importações**: `tailwindcss` + tema `github-dark` do `highlight.js` (esse último é puro CSS — ele só define cores pras classes que o `rehypeHighlight` aplica)

2. **Estilos `.markdown`**: como `react-markdown` renderiza HTML cru (`<h1>`, `<ul>`, `<code>`, etc.), sem CSS isso ficaria com defaults do browser (h1 enorme branco, sem espaçamento decente). A classe `.markdown` define toda a tipografia do conteúdo de LLM dentro do card.

---

## 5. Exercícios pra fixar

Para cada um, primeiro pense **onde no código** você mudaria. Depois faça.

1. **Mudar o tom dos modelos**: edite `buildSystemPrompt` em `groq.ts` pra fazer eles "discutirem com mais agressividade". Compare antes/depois.
2. **Adicionar GPT-OSS 20B**: o Groq também tem `openai/gpt-oss-20b`. Você precisa mexer em quais arquivos? (Resposta: `types.ts` + `models.ts`. Nada mais.)
3. **Mostrar o system prompt**: no `ResponseCard`, adicione um botão "ver contexto" que mostra o que foi enviado como `system` pra aquele modelo. Você precisaria expor isso na `ChatResponse`.
4. **Limitar tamanho da resposta**: passe `max_tokens: 200` na chamada `client.chat.completions.create()`. O que muda nas respostas longas?
5. **Mudar temperatura**: adicione `temperature: 0.1` (muito determinístico) vs `1.5` (muito criativo) e veja a diferença em prompts criativos.

---

## 6. Conceitos pra estudar a seguir (em ordem de profundidade)

1. **Streaming (SSE)** — trocar `await res.json()` por leitura token-a-token. Esse é o pulo conceitual mais grande.
2. **Multi-turn / histórico** — guardar mensagens anteriores e enviar como contexto. Aí você sente o que é *context window* e por que ele importa.
3. **Tool use / function calling** — o LLM pode chamar funções **suas**. Esse é o pré-requisito pra agents.
4. **Embeddings + RAG** — dar memória de longo prazo ou conhecimento privado pro modelo.
5. **Eval / benchmarking** — como saber se uma mudança no prompt melhorou ou piorou a saída? (Spoiler: ainda é problema aberto.)

---

## 7. Glossário relâmpago

| Termo | O que é |
|---|---|
| **Token** | Unidade de texto que o LLM processa (~4 chars em inglês). Você é cobrado por isso. |
| **Context window** | Quantos tokens o modelo "lembra" em uma chamada. Ultrapassou, ele esquece o começo. |
| **System prompt** | Mensagem inicial que define persona/regras. |
| **Few-shot** | Dar exemplos no prompt pra ensinar formato. |
| **Temperature** | Aleatoriedade da resposta (0 = determinístico, 2 = caótico). |
| **Tool use** | LLM chama funções suas pra executar ações ou buscar info. |
| **RAG** | Retrieval-Augmented Generation: buscar docs relevantes antes de responder. |
| **Embedding** | Vetor numérico que representa o "significado" de um texto. |
| **Streaming** | Receber a resposta token-a-token enquanto ela é gerada. |
| **Provider** | Quem hospeda o modelo (Groq, OpenAI, Anthropic, Together, etc.) |
