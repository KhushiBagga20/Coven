import { cn } from '@/lib/utils'

/** A file on its way up: which one, how far, and a way to stop it. */
export function UploadBar({ name, fraction, onCancel, className }: { name: string; fraction: number; onCancel: () => void; className?: string }) {
  const percent = Math.round(fraction * 100)
  return (
    <div role="status" className={cn('flex items-center gap-4 rounded-[0.9rem] bg-elevated py-2.5 pl-4 pr-2.5 text-left text-chalk', className)}>
      <div className="min-w-0 flex-1">
        <p className="flex justify-between gap-3 font-semibold"><span className="truncate">Uploading {name}</span><span className="tabular-nums">{percent}%</span></p>
        <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-hearts transition-[width] duration-300" style={{ width: `${percent}%` }} /></div>
      </div>
      <button type="button" onClick={onCancel} className="btn btn-small bg-line!">Cancel</button>
    </div>
  )
}
