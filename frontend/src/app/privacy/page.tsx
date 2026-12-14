import { MarketingFooter, MarketingNav } from "@/components/Marketing";

export const metadata = { title: "Privacy & terms · PropIntel AI" };

const S = ({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-24 border-t border-line py-8">
    <h2 className="font-display text-2xl">{title}</h2>
    <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-700">{children}</div>
  </section>
);

export default function Privacy() {
  return (
    <div className="bg-paper">
      <MarketingNav />
      <main className="mx-auto max-w-3xl px-5 py-16">
        <div className="label">Legal</div>
        <h1 className="mt-2 font-display text-4xl tracking-tight">Privacy notice, terms & disclaimers</h1>
        <p className="mt-3 text-sm text-ink-500">Prototype draft (version v1-2026-12). Have this reviewed by a qualified Indian lawyer before public launch.</p>
        <S title="What we collect">
          <p>Account details (name, email, a bcrypt hash of your password), your consent record, property details you enter, the valuations, saved items and reports you create, and technical logs (IP address, endpoint, timing) for security.</p>
        </S>
        <S title="Why we use it">
          <p>To provide valuations, reports and the assistant; to secure the service; and, only if you opt in, to send product updates. We do not sell personal data.</p>
          <p>When the AI assistant is enabled, your question and the relevant platform figures are sent to our AI provider (Anthropic) to write the answer. Your password and contact details are never sent.</p>
        </S>
        <S title="Your rights (Digital Personal Data Protection Act, 2023)">
          <p>You can download your data and permanently delete your account at any time from <b>Account & privacy</b>. Deleting your account erases your profile, the properties you entered, valuations, saved items and reports. Minimal anonymised audit entries may be kept for security.</p>
          <p>You can withdraw consent by deleting your account. Grievances: contact the grievance officer named at launch.</p>
        </S>
        <S title="Security">
          <p>Passwords are hashed with bcrypt; sessions use signed, expiring tokens; access is role-based; administrative actions and sign-in failures are audit-logged; API keys are kept on the server only.</p>
        </S>
        <S id="terms" title="Terms & important disclaimers">
          <ul className="list-disc space-y-2 pl-5">
            <li><b>Indicative estimates only.</b> PropIntel valuations are statistical estimates for decision support. They are not statutory, government, bank or registered-valuer valuations.</li>
            <li><b>No guarantees.</b> Future price scenarios are illustrations based on stated assumptions. Property prices can fall. Nothing here guarantees appreciation, rent or returns.</li>
            <li><b>No legal verification.</b> PropIntel does not verify title, ownership, encumbrances, RERA registration or approvals. Use a qualified lawyer and check official records.</li>
            <li><b>Not financial advice.</b> PropIntel is not a registered investment adviser. Consult qualified professionals before deciding.</li>
            <li><b>Prototype data.</b> In this prototype all market prices, rents and statistics are synthetic demonstration data and do not describe real Ahmedabad transactions.</li>
            <li><b>Advertised vs verified.</b> Advertised listing prices are kept separate from transaction prices and are labelled as such.</li>
          </ul>
        </S>
      </main>
      <MarketingFooter />
    </div>
  );
}
