import { ALargeSmall } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { menuBox, menuItem } from '@/features/club/ClubShell'
import { ACCENTS, type StudyPreferences, type ThemeChoice } from '@/features/study/useStudyPreferences'

const PAGES: [ThemeChoice, string][] = [['light', 'Paper'], ['dark', 'Ink'], ['system', 'Follow my device']]
/** What each accent is called here. The stored names are older than the colours. */
const INKS: Record<(typeof ACCENTS)[number], [string, string]> = { crimson: ['Blue', '#2331d6'], amber: ['Ochre', '#b57610'], emerald: ['Bottle green', '#1f5247'], violet: ['Violet', '#5b3fa0'], blue: ['Slate', '#245f80'] }

/** How it reads: the page, the ink, the size. Only for you. */
export function StudySettings({ preferences, update }: { preferences: StudyPreferences; update: (patch: Partial<StudyPreferences>) => void }) {
  const item = `${menuItem} justify-between data-[state=checked]:after:content-['✓']`
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label="How it reads" title="How it reads" className="btn btn-icon btn-quiet size-10 min-h-10"><ALargeSmall aria-hidden className="size-6" /></DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className={menuBox}>
          <DropdownMenu.RadioGroup value={preferences.theme} onValueChange={(theme) => update({ theme: theme as ThemeChoice })}>
            {PAGES.map(([id, label]) => <DropdownMenu.RadioItem key={id} value={id} onSelect={(event) => event.preventDefault()} className={item}>{label}</DropdownMenu.RadioItem>)}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="hair my-1.5" />
          <DropdownMenu.RadioGroup value={preferences.accent} onValueChange={(accent) => update({ accent: accent as (typeof ACCENTS)[number] })}>
            {ACCENTS.map((accent) => <DropdownMenu.RadioItem key={accent} value={accent} onSelect={(event) => event.preventDefault()} className={item}><span className="flex flex-1 items-center gap-3"><span className="size-5 rounded-full border-[1.5px] border-current" style={{ background: INKS[accent][1] }} />{INKS[accent][0]}</span></DropdownMenu.RadioItem>)}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="hair my-1.5" />
          <DropdownMenu.CheckboxItem checked={preferences.roomy} onCheckedChange={(roomy) => update({ roomy: !!roomy })} onSelect={(event) => event.preventDefault()} className={item}>Larger text</DropdownMenu.CheckboxItem>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
