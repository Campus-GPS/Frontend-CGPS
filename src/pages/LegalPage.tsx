import type { ReactNode } from 'react'
import LegalLinks, { LegalLink } from '../components/LegalLinks'
import AppLogo from '../components/AppLogo'
import ThemeToggle from '../components/ThemeToggle'

export type LegalDocument = 'privacy' | 'terms'

interface LegalPageProps {
  document: LegalDocument
  onNavigate: (path: string) => void
  /** Where "Back" goes: home when signed in, otherwise sign in. */
  backTo: string
}

const UPDATED = '27 December 2026'
const CONTACT_URL = 'https://github.com/Campus-GPS'

function Contact() {
  return (
    <a href={CONTACT_URL} target="_blank" rel="noreferrer">
      the Campus GPS team on GitHub
    </a>
  )
}

function PrivacyPolicy() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="legal-updated">Last updated: {UPDATED}</p>

      <p>
        Campus GPS shows how long the queues are at campus bus stops. To do that, it uses the
        location of people waiting at the stops. This policy explains what we collect, why, and
        what you can do about it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your Google account details.</strong> When you sign in with Google we receive
          your name, email address and Google account ID. We keep your email, a display name
          (which you can change) and whether you are a user or an admin.
        </li>
        <li>
          <strong>Your location, only while you are in a queue.</strong> When you join a queue,
          the app sends your phone's GPS position every few seconds until you board, leave or
          stop sharing. We use it to tell when you arrived at the stop and when you left it.
        </li>
        <li>
          <strong>Your queue records.</strong> For each queue you join we keep the bus stop, how
          busy you said it was, when you arrived, when you left, and whether you boarded, walked
          away or lost signal. We do not keep the route you travelled or a history of your GPS
          positions.
        </li>
        <li>
          <strong>Sign-in sessions.</strong> For each device you sign in on we keep its IP
          address, browser details and when the session expires, so we can keep you signed in
          and let you sign out of other devices.
        </li>
        <li>
          <strong>Email preferences.</strong> Whether you want reminder emails, and when we last
          sent you one.
        </li>
      </ul>
      <p>
        Guests who do not sign in can see stops and predicted waits, but we collect no account or location
        data from them.
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>To show live queue lengths and to estimate wait times at each stop.</li>
        <li>To keep you signed in and to protect your account.</li>
        <li>
          To send reminder emails asking you to add your queue, at set times from Monday to
          Saturday. Every email has an unsubscribe link, so you can turn them off at any time.
        </li>
        <li>To find and fix problems with the service.</li>
      </ul>
      <p>
        Wait times and crowd levels shown to other people are worked out from many queue records
        together. Other users never see your name, email or location.
      </p>

      <h2>Location and your phone</h2>
      <p>
        The app only reads your location after you allow it in your browser, and only while a
        queue is active. You can stop sharing at any time by leaving the queue or by turning off
        location access for the site.
      </p>
      <p>
        If you lose internet while in a queue, the app keeps your recent positions on your phone
        and sends them when you are back online. They are deleted from your phone once our server
        has received them, or when you leave the queue. While a queue is active, your latest
        position is held on our server for up to an hour so that a dropped connection does not
        lose your wait.
      </p>

      <h2>What is stored on your device</h2>
      <ul>
        <li>Your sign-in session, kept only until you close the app or browser.</li>
        <li>Your light or dark theme choice.</li>
        <li>When you last dismissed the "install the app" message.</li>
        <li>Queue positions saved while offline, as described above.</li>
      </ul>
      <p>We do not use advertising or tracking cookies.</p>

      <h2>Who we share it with</h2>
      <p>We do not sell your data. We share it only with the services that run Campus GPS:</p>
      <ul>
        <li>Google, to sign you in.</li>
        <li>Our hosting and database providers, which store and run the service.</li>
        <li>Our email provider, which delivers reminder emails.</li>
        <li>Our monitoring provider, which receives error and performance logs.</li>
      </ul>
      <p>We may also share data if the law requires it.</p>

      <h2>How long we keep it</h2>
      <p>
        We keep your account and queue records while your account exists, because past queues are
        what wait-time estimates are built from. Live positions are removed when your queue ends
        or within an hour of losing signal. Expired sign-in sessions are no longer used.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Use the app as a guest, without signing in or sharing location.</li>
        <li>Turn reminder emails off with the unsubscribe link in any reminder email.</li>
        <li>Change your display name in the app.</li>
        <li>
          Ask to see, correct or delete your data by contacting <Contact />. If you delete your
          account, your queue records are deleted with it.
        </li>
      </ul>

      <h2>Security</h2>
      <p>
        Data is sent over encrypted connections, and sign-in tokens are stored as hashes. No
        service is perfectly secure, but we work to protect your information.
      </p>

      <h2>Children</h2>
      <p>Campus GPS is meant for students and staff. It is not aimed at children under 13.</p>

      <h2>Changes</h2>
      <p>
        If we change this policy, we will update the date at the top of this page. For larger
        changes, we will tell you in the app or by email.
      </p>

      <h2>Contact</h2>
      <p>
        For questions about this policy or your data, contact <Contact />.
      </p>
    </>
  )
}

function Terms({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <>
      <h1>Terms and Conditions</h1>
      <p className="legal-updated">Last updated: {UPDATED}</p>

      <p>
        These terms apply when you use Campus GPS, on the website or as an installed app. By using
        it, you agree to them. If you do not agree, please do not use Campus GPS.
      </p>

      <h2>What Campus GPS is</h2>
      <p>
        Campus GPS shows queue lengths and estimated wait times at campus bus stops, based on
        information shared by the people using it. It is a student project and is not an official
        transport service.
      </p>

      <h2>Estimates only</h2>
      <p>
        Wait times, crowd levels and predictions are estimates. They can be wrong or out of date,
        for example when few people are sharing data. Do not rely on them when being on time
        really matters, and always follow official notices and the instructions of drivers and
        staff.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You sign in with your Google account and are responsible for what happens on it.</li>
        <li>Keep your display name appropriate. We may change or remove names that are not.</li>
        <li>Tell us if you think someone else has used your account.</li>
      </ul>

      <h2>Sharing your location</h2>
      <p>
        Joining a queue shares your location as described in the{' '}
        <LegalLink to="/privacy" onNavigate={onNavigate}>
          Privacy Policy
        </LegalLink>
        . Only join a queue when you are actually waiting at
        that stop, and leave it if you change your mind.
      </p>

      <h2>Fair use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>submit false queue data, or fake your location;</li>
        <li>use more than one account to influence wait times;</li>
        <li>try to break into, overload, scrape or disrupt the service;</li>
        <li>use the service for anything unlawful.</li>
      </ul>
      <p>
        We may remove false data, and suspend or close accounts that break these terms.
      </p>

      <h2>Stay safe</h2>
      <p>
        Do not use your phone in a way that puts you or others at risk, such as while crossing a
        road. You are responsible for your own safety while travelling.
      </p>

      <h2>Admins</h2>
      <p>
        Admin accounts can manage bus stops and view queue records, including the display name of
        the person who recorded each one. Admins must use this access
        only to run Campus GPS, and must not share other users' information.
      </p>

      <h2>Emails</h2>
      <p>
        Signed-in users may receive reminder emails asking them to add their queue. You can
        unsubscribe with the link in any reminder email.
      </p>

      <h2>Availability</h2>
      <p>
        Campus GPS runs on free hosting. It may be slow to start, unavailable at times, or changed
        or stopped without notice. We do not promise that it will always work.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        Campus GPS is provided "as is", without warranties of any kind. As far as the law allows,
        we are not responsible for missed buses, delays or any other loss that comes from using or
        being unable to use the service.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop using Campus GPS at any time, and ask us to delete your account by contacting{' '}
        <Contact />.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        We may update these terms. We will change the date at the top of this page, and tell you
        about larger changes in the app or by email. If you keep using Campus GPS after a change,
        you accept the new terms.
      </p>

      <h2>Contact</h2>
      <p>
        For questions about these terms, contact <Contact />.
      </p>
    </>
  )
}

export default function LegalPage({ document, onNavigate, backTo }: LegalPageProps) {
  const body: ReactNode = document === 'privacy' ? <PrivacyPolicy /> : <Terms onNavigate={onNavigate} />

  return (
    <div className="legal-page">
      <header className="legal-header">
        <button type="button" className="btn" onClick={() => onNavigate(backTo)}>
          ← Back
        </button>
        <span className="legal-brand">
          <AppLogo size={28} />
          Campus GPS
        </span>
        <ThemeToggle />
      </header>

      <main className="legal-card">
        {body}
      </main>

      <footer className="legal-footer">
        <LegalLinks onNavigate={onNavigate} />
      </footer>
    </div>
  )
}
