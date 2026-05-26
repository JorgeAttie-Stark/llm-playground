import { Model } from "../types/types"

export const MODELS: Model[] = [
  {
    id: "llama-8b",
    label: "LLaMA 3.1 8B",
    provider: "groq",
    model: "llama-3.1-8b-instant",
    color: "bg-blue-500 hover:bg-blue-600"
  },
  {
    id: "llama-70b",
    label: "LLaMA 3.3 70B",
    provider: "groq",
    model: "llama-3.3-70b-versatile",
    color: "bg-purple-500 hover:bg-purple-600"
  },
  {
    id: "qwen",
    label: "Qwen 3 32B",
    provider: "groq",
    model: "qwen/qwen3-32b",
    color: "bg-green-500 hover:bg-green-600"
  }
]

export function getModel(id: string): Model | undefined {
  return MODELS.find(m => m.id === id)
}