import { MODELS } from "@/lib/models/models"
import { ModelId } from "@/lib/types/types"

interface Props {
  onSelect: (modelId: ModelId) => void
  loading: Partial<Record<ModelId, boolean>>
  disabled: boolean
}

export function ModelSelector({ onSelect, loading, disabled }: Props) {
  return (
    <div className="flex flex-wrap gap-3 mb-6">
      {MODELS.map(model => {
        const isLoading = loading[model.id] ?? false
        return (
          <button
            key={model.id}
            type="button"
            onClick={() => onSelect(model.id)}
            disabled={disabled || isLoading}
            className={`${model.color} text-white px-4 py-2 rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {isLoading ? `${model.label}...` : model.label}
          </button>
        )
      })}
    </div>
  )
}
