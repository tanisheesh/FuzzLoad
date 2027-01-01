import { LegalPage } from "@/components/legal-page";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata(
  "/privacy",
  "Privacy Policy",
  "What the FuzzLoad web app processes: the URLs you submit to the HTTP prober, hosting logs, and no accounts, cookies, or advertising trackers. Contact included.",
);

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="2027-01-01">
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">1. Information We Process</h2>
        <p>
          FuzzLoad has no accounts and stores no user records. URLs and labels you enter in the HTTP prober are sent to
          our server, which requests those URLs and returns the measurements. The app does not save them.
          Do not submit URLs that contain passwords, tokens, or other secrets.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">2. Hosting & Third Parties</h2>
        <p>
          Our hosting providers (Vercel for the site, Render for the dashboard's live control plane) may process technical logs such
          as IP address, user agent, and request time for security and reliability. The API documentation page loads its
          viewer from the jsDelivr CDN. Sites you probe see a request from our server, not from your browser. We do not sell
          personal data or run advertising trackers.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">3. Cookies & Local Storage</h2>
        <p>
          The app sets no cookies and does not use local storage. Prober results live in memory and disappear when you close
          the page. Dashboard controls change a shared demo cluster, so other visitors can see the settings you pick. They
          are not linked to you and reset when the demo server restarts.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">4. Contact</h2>
        <p>
          For privacy questions or requests, email{" "}
          <a href="mailto:hi@tanisheesh.in" className="text-[#f2efe9] underline underline-offset-4">
            hi@tanisheesh.in
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
