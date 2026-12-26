import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="title title-m">{title}</h2>
      <div className="mt-4 space-y-4 text-[1.1rem] text-mist [&_li]:mt-2 [&_strong]:text-bone [&_ul]:list-disc [&_ul]:pl-6">{children}</div>
    </section>
  )
}

/**
 * What the browser extension reads, sends and keeps. The Chrome Web Store
 * listing links here, so a change to what `extension/` does belongs here too.
 */
export function PrivacyPage() {
  return (
    <main className="sheet max-w-3xl pb-28 pt-32">
      <h1 className="title title-xl">Privacy and the COVEN extension</h1>
      <p className="mt-5 text-[1.15rem] text-mist">The extension keeps your Netflix, Prime Video or JioHotstar tab in step with your friends. This page says what it reads to do that, what it sends, and what is kept. Last changed 26 December 2026.</p>

      <Part title="Where it runs">
        <p>Only on Netflix, Prime Video, Amazon’s own sites (where Prime Video also plays), JioHotstar and COVEN. It can’t see any other site you visit.</p>
      </Part>

      <Part title="What it reads">
        <ul>
          <li><strong>On the streaming sites:</strong> the title and address of what you’re watching, and the state of the player: the time, the length, the speed, and whether it is playing, paused or loading.</li>
          <li><strong>On COVEN:</strong> which space you’re in, and your COVEN sign-in, which it uses to get a sign-in of its own.</li>
        </ul>
        <p>It never reads your streaming passwords, payment details, profiles, viewing history or anything you buy on Amazon. It doesn’t record, copy or download video.</p>
      </Part>

      <Part title="What it sends, and when">
        <p>It sends the following to the COVEN server:</p>
        <ul>
          <li><strong>When you start a space on a title:</strong> the title, its address, picture and length, and the time you’re at.</li>
          <li><strong>While you watch what the space is watching:</strong> when you play, pause or skip, the reactions you send, and how far you’ve got.</li>
          <li><strong>When you open a title from COVEN to watch by yourself:</strong> the title, its address, its picture and how far you’ve got, so you can carry on later.</li>
        </ul>
        <p>Anything else you watch stays in your browser. To open some Prime Video titles, the extension also asks Prime Video for the title’s address, without your cookies.</p>
      </Part>

      <Part title="Who sees it">
        <p>People in your space see what it is watching and the reactions you send. How far you got by yourself is shown only to you. The companies that host COVEN and carry its traffic handle this data for us.</p>
        <p>We don’t sell it, use it for advertising or credit decisions, or give it to anyone else, unless the law requires it. There are no trackers or analytics in the extension.</p>
      </Part>

      <Part title="What is kept">
        <ul>
          <li><strong>In your browser:</strong> the server’s address, your current space and the extension’s own sign-in, which stops working after 30 days. Removing the extension deletes them.</li>
          <li><strong>On the COVEN server:</strong> what was put on in your space, and how far you and the space got. A title stays in the space’s queue until someone removes it. How far you got is kept until you ask us to delete it.</li>
        </ul>
        <p>To have your data deleted, or to ask anything about this page, write to us from the Support tab of the extension’s page in the Chrome Web Store.</p>
      </Part>

      <Part title="Google’s rules">
        <p>The use of information received from Google APIs will adhere to the <a className="link" href="https://developer.chrome.com/docs/webstore/program-policies/user-data-faq" target="_blank" rel="noopener noreferrer">Chrome Web Store User Data Policy</a>, including the Limited Use requirements.</p>
      </Part>

      <p className="mt-14"><Link to="/" className="btn">Back to COVEN</Link></p>
    </main>
  )
}
