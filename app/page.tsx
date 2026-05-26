"use client"

import { useChat } from "@/hooks/useChat"
import { PromptInput } from "@/components/PromptInput"
import { ModelSelector } from "@/components/ModelSelector"
import { ResponseCard } from "@/components/ResponseCard"
import { MODELS } from "@/lib/models/models"

export default function Home() {
  const {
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
  } = useChat()

  return (
    <main className="flex-1 bg-black p-6 flex flex-col min-h-0">
      <header className="flex items-center justify-between mb-4 shrink-0">
        <h1 className="text-2xl font-bold text-white">LLM Playground</h1>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shareContext}
              onChange={(e) => setShareContext(e.target.checked)}
              className="w-4 h-4 accent-blue-500"
            />
            Modo discussão
            <span className="text-xs text-gray-500">
              ({shareContext ? "veem-se mutuamente" : "respostas independentes"})
            </span>
          </label>
          <button
            type="button"
            onClick={reset}
            className="text-sm text-gray-400 hover:text-white transition"
          >
            Limpar
          </button>
        </div>
      </header>

      <div className="shrink-0">
        <PromptInput
          value={prompt}
          onChange={setPrompt}
          disabled={anyLoading}
        />

        <ModelSelector
          onSelect={sendMessage}
          loading={loading}
          disabled={!prompt.trim()}
        />
      </div>

      <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
        {MODELS.map(model => (
          <ResponseCard
            key={model.id}
            modelId={model.id}
            response={responses[model.id]}
            loading={loading[model.id] ?? false}
            error={errors[model.id]}
          />
        ))}
      </div>
    </main>
  )
}
