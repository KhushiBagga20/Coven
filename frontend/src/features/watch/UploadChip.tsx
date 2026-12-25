import { X } from 'lucide-react'

import { cancelUpload, dismissUpload, useSeenInPlace, useUpload } from '@/features/watch/uploadJobs'

/**
 * Where an upload is, on every screen.
 *
 * Without this, leaving the Watch panel left no sign that a film was still
 * going up — which reads, reasonably, as "it stopped".
 */
export function UploadChip() {
  const job = useUpload()
  const inPlace = useSeenInPlace()
  if (!job || (inPlace && job.status === 'sending')) return null

  const percent = Math.round(job.fraction * 100)

  return (
    <div role="status" aria-live="polite" className="fixed bottom-[calc(var(--tabs)+0.5rem)] left-4 z-[140] flex w-[min(24rem,calc(100vw-2rem))] items-center gap-3 rounded-[1.1rem] bg-deep py-3 shadow-[0_1.2rem_2.5rem_-0.8rem_#000,0_0_0_1px_var(--color-line)] pl-5 pr-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{job.status === 'sending' ? `Uploading ${job.name}` : job.status === 'done' ? `${job.name} is up next` : 'That upload didn’t finish'}</p>
        {job.status === 'sending' ? <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-label={`${percent}%`}><div className="h-full bg-hearts transition-[width] duration-300" style={{ width: `${percent}%` }} /></div> : <p className="truncate text-mist">{job.status === 'done' ? 'It may need a minute to get ready.' : job.error}</p>}
      </div>
      {job.status === 'sending' ? <><span className="font-semibold tabular-nums">{percent}%</span><button type="button" onClick={cancelUpload} aria-label={`Cancel uploading ${job.name}`} className="btn btn-small">Cancel</button></> : <button type="button" aria-label="Dismiss" onClick={dismissUpload} className="btn btn-icon btn-quiet"><X aria-hidden className="size-5" /></button>}
    </div>
  )
}
