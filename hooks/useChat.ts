import { useState } from "react"
import { ChatResponse, ModelId, SiblingResponse } from "@/lib/types/types"
import { MODELS } from "@/lib/models/models"

type ResponseMap = Partial<Record<ModelId, ChatResponse>>
type LoadingMap = Partial<Record<ModelId, boolean>>
type ErrorMap = Partial<Record<ModelId, string>>

export function useChat() {
  const [prompt, setPrompt] = useState("")
  const [responses, setResponses] = useState<ResponseMap>({})
  const [loading, setLoading] = useState<LoadingMap>({})
  const [errors, setErrors] = useState<ErrorMap>({})
  const [shareContext, setShareContext] = useState(false)

  async function sendMessage(modelId: ModelId) {
    if (!prompt.trim()) return

    const siblings: SiblingResponse[] = shareContext
      ? MODELS
          .filter(m => m.id !== modelId)
          .map(m => {
            const r = responses[m.id]
            return r ? { label: m.label, response: r.response } : null
          })
          .filter((s): s is SiblingResponse => s !== null)
      : []

    setLoading(prev => ({ ...prev, [modelId]: true }))
    setErrors(prev => ({ ...prev, [modelId]: undefined }))
    setResponses(prev => ({ ...prev, [modelId]: undefined }))

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, modelId, siblings })
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error)
      }

      const data: ChatResponse = await res.json()
      setResponses(prev => ({ ...prev, [modelId]: data }))

    } catch (err) {
      const message = err instanceof Error ? err.message : "Algo deu errado"
      setErrors(prev => ({ ...prev, [modelId]: message }))
    } finally {
      setLoading(prev => ({ ...prev, [modelId]: false }))
    }
  }

  function reset() {
    setPrompt("")
    setResponses({})
    setErrors({})
    setLoading({})
  }

  const anyLoading = Object.values(loading).some(Boolean)

  return {
    prompt,
    setPrompt,
    responses,
    loading,
    errors,
    anyLoading,
    shareContext,
    setShareContext,
    sendMessage,
    reset
  }
}
