interface Props {
  value: string
  onChange: (value: string) => void
  disabled: boolean
}

export function PromptInput({ value, onChange, disabled }: Props) {
  return (
    <div className="w-full mb-6">
      <label className="block text-sm text-gray-400 mb-2">
        Prompt
      </label>
      <textarea
        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-4 text-white resize-none h-32 focus:outline-none focus:border-blue-500 disabled:opacity-50"
        placeholder="Digite seu prompt aqui..."
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}