import {
  ArrowRight,
  Banknote,
  Check,
  FileCheck2,
  Fingerprint,
  GlassWater,
  MapPin,
  Recycle,
  Scale,
  ShieldCheck,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "@/components/site/site-header";

const rates = [
  {
    material: "PET plastic",
    detail: "Bottles and containers",
    price: "৳35–45",
    icon: Recycle,
  },
  {
    material: "Paper & cardboard",
    detail: "Books, cartons and paper",
    price: "৳12–25",
    icon: FileCheck2,
  },
  {
    material: "Iron & metal",
    detail: "Iron, tin and aluminum",
    price: "৳35–80",
    icon: Scale,
  },
  {
    material: "Glass",
    detail: "Clean bottles and jars",
    price: "৳5–12",
    icon: GlassWater,
  },
  {
    material: "E-waste",
    detail: "Phones and small devices",
    price: "৳80–450",
    icon: Zap,
  },
];

const steps = [
  {
    number: "01",
    title: "Post your materials",
    description: "List what you have and enter an estimated weight.",
    icon: FileCheck2,
  },
  {
    number: "02",
    title: "Compare local bids",
    description: "Nearby recyclers make clear offers in BDT per kg.",
    icon: Banknote,
  },
  {
    number: "03",
    title: "Choose an offer",
    description: "Review the price and pickup time before accepting.",
    icon: Check,
  },
  {
    number: "04",
    title: "Weigh and confirm",
    description: "Check the final weight on a digital scale and confirm with OTP.",
    icon: Scale,
  },
  {
    number: "05",
    title: "Complete collection",
    description: "Receive payment and leave a rating after pickup.",
    icon: Recycle,
  },
];

const trustItems = [
  {
    icon: Fingerprint,
    title: "NID-reviewed buyers",
    description: "Recycler accounts are checked before bidding is enabled.",
  },
  {
    icon: Scale,
    title: "Weight checked together",
    description: "Confirm the collected weight on-site before payment.",
  },
  {
    icon: ShieldCheck,
    title: "Offers in the open",
    description: "See each offer as a per-kilogram rate before you accept.",
  },
];

function ActionLink({
  href,
  variant = "primary",
  children,
}: {
  href: string;
  variant?: "primary" | "secondary";
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B] ${
        variant === "primary"
          ? "border-emerald-500 bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
          : "border-zinc-800 bg-[#111113] text-zinc-200 hover:border-zinc-700 hover:bg-zinc-900"
      }`}
    >
      {children}
    </Link>
  );
}

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#09090B]">
      <SiteHeader />

      <section className="mx-auto grid max-w-7xl gap-10 border-b border-zinc-800 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:px-10 lg:py-24">
        <div>
          <p className="flex items-center gap-2 text-xs font-medium text-zinc-400">
            <MapPin size={14} className="text-zinc-500" />
            Dhaka and nearby areas
          </p>
          <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-zinc-50 sm:text-5xl lg:text-[3.75rem]">
            Sell household recyclables at a clear local price.
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base sm:leading-7">
            List sorted materials, compare nearby recycler offers in ৳/kg, and
            arrange a pickup at your address.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <ActionLink href="/register?role=HOUSEHOLD">
              Sell recyclables <ArrowRight size={15} />
            </ActionLink>
            <ActionLink href="/register?role=RECYCLER" variant="secondary">
              Register as a recycler
            </ActionLink>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-2">
              <Check size={13} className="text-zinc-400" /> No listing fee
            </span>
            <span className="inline-flex items-center gap-2">
              <Check size={13} className="text-zinc-400" /> Buyer NID review
            </span>
            <span className="inline-flex items-center gap-2">
              <Check size={13} className="text-zinc-400" /> On-site weighing
            </span>
          </div>
        </div>

        <aside className="rounded-lg border border-zinc-800 bg-[#111113]">
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-4 sm:px-5">
            <div>
              <h2 className="text-sm font-medium text-zinc-100">Reference rates</h2>
              <p className="mt-1 text-xs text-zinc-500">Sample prices · BDT / kg</p>
            </div>
            <span className="text-xs text-zinc-500">Dhaka</span>
          </div>
          <div className="divide-y divide-zinc-800/80 px-4 sm:px-5">
            {rates.slice(0, 4).map(({ material, price, icon: Icon }) => (
              <div key={material} className="flex items-center gap-3 py-3.5">
                <Icon size={16} className="shrink-0 text-zinc-500" />
                <span className="flex-1 text-xs text-zinc-300">{material}</span>
                <span className="font-mono text-xs tabular-nums text-zinc-100">{price}</span>
              </div>
            ))}
          </div>
          <a
            href="#market-rates"
            className="flex items-center justify-between border-t border-zinc-800 px-4 py-3 text-xs text-zinc-400 transition hover:text-zinc-100 sm:px-5"
          >
            View all material rates <ArrowRight size={14} />
          </a>
        </aside>
      </section>

      <section id="market-rates" className="scroll-mt-20 border-b border-zinc-800">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-14">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs text-zinc-500">Reference market rates</p>
              <h2 className="mt-2 text-xl font-semibold text-zinc-100 sm:text-2xl">
                Check the going range before you sell.
              </h2>
            </div>
            <p className="text-xs text-zinc-500">
              Rates vary by grade, quantity, and location.
            </p>
          </div>
          <div className="mt-6 grid overflow-hidden rounded-lg border border-zinc-800 sm:grid-cols-2 lg:grid-cols-5">
            {rates.map(({ material, detail, price, icon: Icon }, index) => (
              <article
                key={material}
                className={`min-w-0 bg-[#111113] p-4 sm:p-5 ${
                  index > 0 ? "border-t border-zinc-800 sm:border-l" : ""
                } ${index === 1 ? "sm:border-t-0 lg:border-l" : ""} ${
                  index === 2 ? "lg:border-t-0" : ""
                }`}
              >
                <Icon size={17} className="text-zinc-500" />
                <h3 className="mt-4 text-sm font-medium text-zinc-100">{material}</h3>
                <p className="mt-1 min-h-8 text-xs leading-4 text-zinc-500">{detail}</p>
                <p className="mt-4 font-mono text-sm tabular-nums text-zinc-100">
                  {price}
                  <span className="ml-1 text-[11px] text-zinc-500">/kg</span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 border-b border-zinc-800">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-14">
          <div className="max-w-xl">
            <p className="text-xs text-zinc-500">Collection process</p>
            <h2 className="mt-2 text-xl font-semibold text-zinc-100 sm:text-2xl">
              Five steps from listing to pickup.
            </h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Review the offer and confirm the weight before closing the collection.
            </p>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map(({ number, title, description, icon: Icon }) => (
              <article
                key={number}
                className="rounded-md border border-zinc-800 bg-[#111113] p-4"
              >
                <div className="flex items-center justify-between">
                  <Icon size={17} className="text-zinc-500" />
                  <span className="font-mono text-[11px] tabular-nums text-zinc-600">
                    {number}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-medium text-zinc-100">{title}</h3>
                <p className="mt-2 text-xs leading-5 text-zinc-500">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="trust" className="scroll-mt-20 border-b border-zinc-800">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-14">
          <div className="max-w-xl">
            <p className="text-xs text-zinc-500">Buyer and pickup checks</p>
            <h2 className="mt-2 text-xl font-semibold text-zinc-100 sm:text-2xl">
              Clear terms for both sides.
            </h2>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {trustItems.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-md border border-zinc-800 bg-[#111113] p-4 sm:p-5"
              >
                <Icon size={17} className="text-zinc-500" />
                <h3 className="mt-4 text-sm font-medium text-zinc-100">{title}</h3>
                <p className="mt-2 text-xs leading-5 text-zinc-500">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
        <Link href="/" className="font-semibold text-zinc-200">EcoBid</Link>
        <p className="text-zinc-600">
          Local reference rates are estimates, not guaranteed offers.
        </p>
        <Link href="/login" className="text-zinc-400 transition hover:text-zinc-100">
          Account sign in
        </Link>
      </footer>
    </main>
  );
}
