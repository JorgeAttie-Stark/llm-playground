import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import rehypeHighlight from "rehype-highlight"
import { ChatResponse, ModelId } from "@/lib/types/types"
import { getModel } from "@/lib/models/models"

interface Props {
  modelId: ModelId
  response: ChatResponse | undefined
  loading: boolean
  error: string | undefined
}

export function ResponseCard({ modelId, response, loading, error }: Props) {
  const model = getModel(modelId)

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg flex flex-col min-h-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 shrink-0">
        <h3 className="text-white font-semibold">{model?.label ?? modelId}</h3>
        {response && (
          <span className="text-xs text-gray-400">{response.duration}ms</span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 text-sm min-h-0">
        {loading && <p className="text-gray-400">Carregando...</p>}

        {!loading && error && (
          <p className="text-red-400 whitespace-pre-wrap break-words">{error}</p>
        )}

        {!loading && !error && response && (
          <div className="markdown text-gray-200 break-words">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
            >
              {response.response}
            </ReactMarkdown>
          </div>
        )}

        {!loading && !error && !response && (
          <p className="text-gray-500 italic">Aguardando prompt...</p>
        )}
      </div>
    </div>
  )
}
