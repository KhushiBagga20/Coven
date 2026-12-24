import { useExtensionInstalled } from '@/features/watch/useExtensionInstalled'
import { EXTENSION_STORE_URL } from '@/lib/config'

/**
 * Getting the browser extension that keeps streaming tabs in step.
 *
 * Published to the Web Store, this is one button and Chrome keeps it updated.
 * Unpublished, an extension can only be loaded by hand: a folder on disk,
 * developer mode, and somebody who has to be told when there is a new version,
 * because nothing else will tell them. Those are the only two ways Chrome has.
 */
export function StreamingSetup() {
  const installed = useExtensionInstalled()
  const outdated = installed !== null && installed !== __EXTENSION_VERSION__
  if (installed && !outdated) return <p className="mt-6 font-medium">Your extension is set up. Leave this page open and it does the rest.</p>

  const steps = outdated
    ? ['Unzip it over the folder you used before.', 'Go to chrome://extensions and press Reload.']
    : ['Unzip it somewhere it can stay. Chrome reads that folder every time it starts.', 'Go to chrome://extensions and turn on Developer mode.', 'Press Load unpacked and choose the folder.', 'Come back here. It sets itself up.']
  return (
    <details className="mt-6 border-t border-line pt-5" open={outdated}>
      <summary className="cursor-pointer font-semibold">{outdated ? `There’s a newer extension than your version ${installed}` : 'To stay in step, you need our Chrome extension'}</summary>
      {EXTENSION_STORE_URL ? (
        <>
          <p className="mt-3 max-w-[56ch] text-mist">{outdated ? 'Chrome updates it by itself within a few hours.' : 'One click, then come back to this tab. There’s nothing to type.'}</p>
          <a href={EXTENSION_STORE_URL} target="_blank" rel="noreferrer noopener" className="btn btn-ink mt-4">{outdated ? 'Open it in the store' : 'Add it to Chrome'}</a>
        </>
      ) : (
        <>
          <ol className="mt-4 max-w-[60ch] list-decimal space-y-1.5 pl-5 text-mist">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
          <p className="mt-3 max-w-[60ch] text-mist">Chrome asks about developer mode each time it restarts. Choose Keep.</p>
          <a href="/huddle-extension.zip" download className="btn btn-ink mt-4">Download version {__EXTENSION_VERSION__}</a>
        </>
      )}
    </details>
  )
}
