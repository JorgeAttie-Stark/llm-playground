import Groq from "groq-sdk"
import { ChatRequest, ChatResponse, SiblingResponse } from "../types/types"
import { getModel } from "../models/models"

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY
})

function buildSystemPrompt(modelLabel: string, siblings: SiblingResponse[]): string {
  const context = siblings
    .map(s => `--- ${s.label} respondeu:\n${s.response}`)
    .join("\n\n")

  return [
    `Você é o modelo ${modelLabel} respondendo em um playground onde múltiplos LLMs recebem o mesmo prompt.`,
    `Outros modelos já responderam — você pode referenciá-los, refiná-los, discordar ou propor melhorias:`,
    "",
    context
  ].join("\n")
}

export async function groqChat(req: ChatRequest): Promise<ChatResponse> {
  const model = getModel(req.modelId)

  if (!model) throw new Error(`Model ${req.modelId} not found`)

  const messages: Groq.Chat.Completions.ChatCompletionMessageParam[] = []

  if (req.siblings && req.siblings.length > 0) {
    messages.push({
      role: "system",
      content: buildSystemPrompt(model.label, req.siblings)
    })
  }

  messages.push({ role: "user", content: req.prompt })

  const start = Date.now()

  const completion = await client.chat.completions.create({
    model: model.model,
    messages
  })

  return {
    response: completion.choices[0].message.content ?? "",
    modelId: req.modelId,
    duration: Date.now() - start
  }
}
