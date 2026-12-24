/** A row of number choices (rounds, seconds) for a game's setup. */
export function Segmented({ label, values, value, onChange, format = String }: {
  label: string
  values: readonly number[]
  value: number
  onChange: (v: number) => void
  format?: (v: number) => string
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {values.map((v) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className="choice min-w-12 justify-center px-4 tabular-nums">{format(v)}</button>
      ))}
    </div>
  )
}
