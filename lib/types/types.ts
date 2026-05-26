export type ModelId = "llama-8b" | "llama-70b" | "qwen" | "gpt4" | "claude"

export interface Model {
  id: ModelId
  label: string
  provider: "groq" | "openai" | "anthropic"
  model: string
  color: string
}

export interface SiblingResponse {
  label: string
  response: string
}

export interface ChatRequest {
  prompt: string
  modelId: ModelId
  siblings?: SiblingResponse[]
}

export interface ChatResponse {
  response: string
  modelId: ModelId
  duration: number
}