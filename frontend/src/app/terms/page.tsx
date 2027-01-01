import { LegalPage } from "@/components/legal-page";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata(
  "/terms",
  "Terms of Use",
  "Rules for using the FuzzLoad web app and HTTP prober, the GPL-3.0 licence that covers its source code, the absence of warranty, and how to get in touch.",
);

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated="2027-01-01">
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">1. Use of Service</h2>
        <p>
          Use FuzzLoad lawfully and responsibly. Only probe URLs that you own or are allowed to test. Do not use the HTTP
          prober to overload a site, bypass its access controls, or reach private networks.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">2. Open-Source License</h2>
        <p>
          The source code is available at{" "}
          <a
            href="https://github.com/tanisheesh/FuzzLoad"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#f2efe9] underline underline-offset-4"
          >
            github.com/tanisheesh/FuzzLoad
          </a>{" "}
          under the GNU General Public License v3.0.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">3. No Warranty</h2>
        <p>
          FuzzLoad is provided &ldquo;as is&rdquo;, without warranties of any kind. Simulated results come from a model. Test
          routing changes in your own environment before you rely on them.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display font-black text-2xl uppercase text-[#f2efe9]">4. Contact</h2>
        <p>
          Questions about these terms can be sent to{" "}
          <a href="mailto:hi@tanisheesh.in" className="text-[#f2efe9] underline underline-offset-4">
            hi@tanisheesh.in
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
