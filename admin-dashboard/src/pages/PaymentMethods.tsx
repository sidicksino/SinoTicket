import { CreditCard, Smartphone } from "lucide-react";
import { Page } from "../components/AdminLayout";
import { PageHead } from "../components/ui/Bits";
import { useTitle, useTranslation } from "../i18n";

/** For organisers: how paying works today, and what is still missing before money can come in. */
export default function PaymentMethods() {
  const { t } = useTranslation();
  const p = t.payments;
  useTitle(p.title);
  const ways = [
    { icon: Smartphone, name: p.mobile, text: p.mobileText },
    { icon: CreditCard, name: p.card, text: p.cardText },
  ];
  return (
    <Page className="max-w-[760px]">
      <PageHead title={p.title} />
      <div className="flex flex-col gap-8">
        <section>
          <h2 className="mb-1.5 text-xl font-bold">{p.state}</h2>
          <p>{p.stateText}</p>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">{p.methods}</h2>
          <div className="overflow-hidden rounded-panel bg-panel">
            {ways.map(({ icon: Icon, name, text }) => (
              <div key={name} className="flex items-center gap-4 border-b border-line px-5 py-3.5">
                <Icon size={22} strokeWidth={2.2} aria-hidden />
                <div>
                  <p className="font-semibold">{name}</p>
                  <p className="text-sm text-soft">{text}</p>
                </div>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
              <span className="font-semibold">{p.currency}</span>
              <span className="text-right text-soft">{p.currencyText}</span>
            </div>
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold">{p.before}</h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 marker:font-bold">
            {p.steps.map((step) => (
              <li key={step} className="pl-1.5">
                {step}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Page>
  );
}
