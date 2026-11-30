import { MUNCHI_CONFIG } from '../config/proteinConfig.ts';

export default function LeadsApp() {
  return (
    <div className="min-h-screen bg-[#f0e8e0] text-[#1c1a1f]">
      <header className="border-b border-[#1c1a1f]/10 bg-[#fbf7f0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <a href="/" className="shrink-0" aria-label="Munchi home">
              <img
                src="/assets/aistudio/image_334e65f0.png"
                alt="Munchi"
                className="h-9 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </a>
            <span className="font-mono-num text-xs uppercase tracking-[0.12em] text-[#5c5358]">
              Protein Leads · Placeholder
            </span>
          </div>
          <a
            href="/protein-calculator"
            className="text-sm font-semibold underline underline-offset-4 text-[#1c1a1f]"
          >
            Back to Calculator
          </a>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="bg-[#fbf7f0] border border-[#1c1a1f]/12 rounded-2xl p-6 sm:p-8 space-y-3">
          <h1 className="font-disp text-3xl text-[#1c1a1f]">
            Leads View (Placeholder)
          </h1>
          <p className="text-sm text-[#4a4347] max-w-2xl leading-relaxed">
            Lead capture, email sending, and CSV exports are currently left as
            non-working placeholders using{' '}
            <span className="font-mono-num font-semibold">
              {MUNCHI_CONFIG.discountCode}
            </span>{' '}
            and{' '}
            <span className="font-mono-num font-semibold">
              {MUNCHI_CONFIG.fromEmail}
            </span>
            . No visitor emails or leads are stored.
          </p>
        </div>

        <div className="bg-[#fbf7f0] border border-[#1c1a1f]/12 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#1c1a1f]/12 text-xs font-mono-num uppercase tracking-wider text-[#5c5358]">
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">First Name</th>
                  <th className="py-3 px-4">Weight</th>
                  <th className="py-3 px-4">Goal</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-4">Discount Code</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-[#5c5358]">
                  <td className="py-4 px-4 font-mono-num">[LEAD_EMAIL]</td>
                  <td className="py-4 px-4 font-mono-num">[FIRST_NAME]</td>
                  <td className="py-4 px-4 font-mono-num">[WEIGHT]</td>
                  <td className="py-4 px-4 font-mono-num">[GOAL]</td>
                  <td className="py-4 px-4 font-mono-num">[DAILY_TARGET_G]</td>
                  <td className="py-4 px-4 font-mono-num">
                    {MUNCHI_CONFIG.discountCode}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
