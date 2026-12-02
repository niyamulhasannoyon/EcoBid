import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Check,
  ChevronRight,
  CircleDollarSign,
  FileCheck2,
  Fingerprint,
  GlassWater,
  Leaf,
  Recycle,
  Scale,
  ShieldCheck,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { DashboardPreview } from "@/components/site/dashboard-preview";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";

const rates = [
  {
    name: "Plastic",
    detail: "PET bottles, drums, buckets",
    price: "৳25–45",
    tag: "HIGH DEMAND",
    icon: Recycle,
    tone: "text-emerald-300",
  },
  {
    name: "Paper & cardboard",
    detail: "Newspapers, books, cartons",
    price: "৳12–25",
    tag: "STEADY",
    icon: FileCheck2,
    tone: "text-sky-300",
  },
  {
    name: "Metal & iron",
    detail: "Iron, tin, utensils, aluminum",
    price: "৳35–80",
    tag: "TOP VALUE",
    icon: Scale,
    tone: "text-amber-300",
  },
  {
    name: "Glass",
    detail: "Bottles, jars, intact glass",
    price: "৳5–12",
    tag: "STANDARD",
    icon: GlassWater,
    tone: "text-violet-300",
  },
  {
    name: "E-waste",
    detail: "Phones, chargers, small devices",
    price: "৳80–450",
    tag: "BY DEVICE",
    icon: Zap,
    tone: "text-rose-300",
  },
];

const steps = [
  {
    number: "01",
    title: "Post your sorted waste",
    description: "Choose materials, add an estimated weight, and select a pickup window.",
    icon: FileCheck2,
  },
  {
    number: "02",
    title: "Receive per-kg bids",
    description: "Nearby NID-verified recyclers compete with clear ৳/kg offers.",
    icon: ArrowDownRight,
  },
  {
    number: "03",
    title: "Accept your best offer",
    description: "Compare recycler ratings, price, and pickup time before choosing.",
    icon: CircleDollarSign,
  },
  {
    number: "04",
    title: "Weigh & verify on-site",
    description: "Confirm the final weight on a digital scale and verify with OTP.",
    icon: Scale,
  },
  {
    number: "05",
    title: "Get paid & rated",
    description: "Complete the pickup, receive payment, and rate your experience.",
    icon: Banknote,
  },
];

const trustItems = [
  {
    icon: Fingerprint,
    title: "NID-verified recyclers",
    detail: "Recycler identities are reviewed before they can accept marketplace offers.",
  },
  {
    icon: CircleDollarSign,
    title: "Fair per-kg pricing",
    detail: "Transparent reference rates and competitive bids make offers easier to compare.",
  },
  {
    icon: Scale,
    title: "Digital scale checks",
    detail: "Agree on the final weight together before a pickup is completed.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <SiteHeader />

      <div className="mx-auto max-w-[1360px] px-3 py-4 sm:px-5 lg:px-8 lg:py-7">
        <div className="overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#0b1115] shadow-[0_32px_100px_rgba(0,0,0,.32)] sm:rounded-[32px]">
          <section className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,rgba(16,185,129,.14),transparent_58%),linear-gradient(145deg,#102023_0%,#0d1b20_54%,#0b1518_100%)] px-5 pb-12 pt-16 text-center sm:px-10 sm:pb-16 sm:pt-20 lg:px-16 lg:pb-20 lg:pt-24">
            <div className="hero-grid absolute inset-0 -z-10 opacity-30" />
            <div className="absolute -left-36 top-16 -z-10 h-80 w-80 rounded-full bg-emerald-400/[0.07] blur-[110px]" />
            <div className="absolute -right-36 bottom-0 -z-10 h-80 w-80 rounded-full bg-teal-400/[0.06] blur-[110px]" />

            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/[0.07] px-4 py-2 text-[11px] font-semibold tracking-wide text-emerald-200 sm:text-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,.8)]" />
              HYPERLOCAL REVERSE-BIDDING MARKETPLACE · BANGLADESH
            </div>
            <h1 className="mx-auto mt-8 max-w-5xl text-[2.7rem] font-semibold leading-[1.05] tracking-[-0.055em] text-white sm:mt-9 sm:text-6xl lg:text-[5rem]">
              Turn household waste
              <br />
              into <span className="text-emerald-300">instant value.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-3xl text-sm leading-7 text-slate-300/80 sm:mt-7 sm:text-lg sm:leading-8">
              Post sorted plastic, paper, metal, or e-waste. Verified local
              recyclers compete with per-kilogram bids and pick it up at your
              doorstep.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:mt-9 sm:flex-row">
              <Link href="/register?role=HOUSEHOLD">
                <Button className="min-h-12 w-full px-6 text-sm sm:w-auto">
                  <Recycle size={17} />
                  Sell Your Waste
                  <ArrowRight size={16} />
                </Button>
              </Link>
              <Link href="/register?role=RECYCLER">
                <Button
                  variant="secondary"
                  className="min-h-12 w-full border-white/15 bg-white/[0.045] px-6 text-sm hover:border-emerald-300/30 hover:bg-emerald-300/[0.06] sm:w-auto"
                >
                  <Leaf size={17} className="text-emerald-300" />
                  Join as Recycler
                  <ArrowUpRight size={16} />
                </Button>
              </Link>
            </div>
            <DashboardPreview />

            <div className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-white/[0.08] pt-6 text-xs text-zinc-400 sm:mt-10">
              <span className="inline-flex items-center gap-2">
                <Check size={14} className="text-emerald-300" />
                Free to join
              </span>
              <span className="inline-flex items-center gap-2">
                <Check size={14} className="text-emerald-300" />
                Pickup at your convenience
              </span>
              <span className="inline-flex items-center gap-2">
                <Check size={14} className="text-emerald-300" />
                You choose the offer
              </span>
            </div>
          </section>

          <section
            id="market-rates"
            className="scroll-mt-24 border-t border-white/[0.07] bg-[#0c1418] px-5 py-12 sm:px-8 sm:py-14 lg:px-12"
          >
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                  Market snapshot
                </p>
                <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">
                  Live market reference rates
                </h2>
                <p className="mt-2 max-w-xl text-xs leading-5 text-zinc-400 sm:text-sm">
                  Sample daily BDT/kg ranges to help you compare recycler bids fairly.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 self-start rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-[10px] font-medium text-zinc-400 sm:self-auto">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Updated today · BDT (৳)
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {rates.map(({ name, detail, price, tag, icon: Icon, tone }) => (
                <article
                  key={name}
                  className="group rounded-2xl border border-white/[0.08] bg-[#111c20]/80 p-4 transition duration-200 hover:-translate-y-1 hover:border-emerald-300/20 hover:bg-[#122126]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`grid h-10 w-10 place-items-center rounded-xl bg-white/[0.045] ${tone}`}>
                      <Icon size={19} />
                    </span>
                    <span className="rounded-full border border-white/[0.07] bg-black/10 px-2 py-1 text-[9px] font-semibold tracking-wide text-zinc-500">
                      {tag}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-zinc-100">{name}</h3>
                  <p className="mt-1 min-h-8 text-[11px] leading-4 text-zinc-500">{detail}</p>
                  <div className="mt-3 border-t border-white/[0.07] pt-3">
                    <p className="text-lg font-semibold tracking-tight text-white">
                      {price}
                      <span className="ml-1 text-xs font-normal text-zinc-500">/kg</span>
                    </p>
                  </div>
                </article>
              ))}
            </div>
            <p className="mt-4 text-[10px] leading-4 text-zinc-600">
              Rates are illustrative and can change based on material quality, quantity, and location.
            </p>
          </section>

          <section
            id="how-it-works"
            className="scroll-mt-24 border-t border-white/[0.07] px-5 py-14 sm:px-8 sm:py-16 lg:px-12 lg:py-20"
          >
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                Straightforward from start to finish
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                How EcoBid works
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-400">
                A clear, fair process from your first post to payment — with you in control.
              </p>
            </div>
            <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:mt-10 lg:grid-cols-5">
              {steps.map(({ number, title, description, icon: Icon }, index) => (
                <article
                  key={number}
                  className="relative rounded-2xl border border-white/[0.08] bg-[#101a1e]/75 p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-300/15 bg-emerald-300/[0.06] text-emerald-200">
                      <Icon size={18} />
                    </span>
                    <span className="font-mono text-xs text-zinc-600">{number}</span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-white">{title}</h3>
                  <p className="mt-2 text-xs leading-5 text-zinc-500">{description}</p>
                  {index < steps.length - 1 && (
                    <ChevronRight
                      className="absolute -right-[13px] top-8 z-10 hidden text-zinc-600 lg:block"
                      size={20}
                    />
                  )}
                </article>
              ))}
            </div>
          </section>

          <section
            id="trust"
            className="scroll-mt-24 border-t border-white/[0.07] bg-[#0d171a] px-5 py-14 sm:px-8 sm:py-16 lg:px-12 lg:py-20"
          >
            <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                  Trust & safety
                </p>
                <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-white sm:text-3xl">
                  Better for your wallet. Better for your neighborhood.
                </h2>
                <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-400">
                  A more accountable recycling experience starts with verified people, transparent pricing, and a fair handoff.
                </p>
                <Link
                  href="/register?role=HOUSEHOLD"
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-300 transition hover:gap-3"
                >
                  Make your first post <ArrowRight size={15} />
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {trustItems.map(({ icon: Icon, title, detail }) => (
                  <article
                    key={title}
                    className="rounded-2xl border border-white/[0.08] bg-[#111c20]/75 p-4 sm:p-5"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-300/[0.07] text-emerald-200">
                      <Icon size={19} />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-white">{title}</h3>
                    <p className="mt-2 text-xs leading-5 text-zinc-500">{detail}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="border-t border-white/[0.07] px-5 py-10 sm:px-8 lg:px-12">
            <div className="flex flex-col justify-between gap-5 rounded-2xl border border-emerald-300/15 bg-gradient-to-br from-emerald-400/[0.09] via-[#111c20] to-[#111c20] p-5 sm:flex-row sm:items-center sm:p-7">
              <div>
                <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-300">
                  <ShieldCheck size={14} /> Your neighborhood can do better
                </p>
                <h2 className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  Give recyclables a second life.
                </h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Join households and recyclers making local recycling work.
                </p>
              </div>
              <Link href="/register?role=HOUSEHOLD" className="shrink-0">
                <Button className="w-full sm:w-auto">
                  Get started free <ArrowUpRight size={15} />
                </Button>
              </Link>
            </div>
          </section>

          <footer className="flex flex-col gap-3 border-t border-white/[0.07] px-5 py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
            <Link href="/" className="inline-flex items-center gap-2 font-semibold text-white">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-300 text-[#07120f]">
                <Recycle size={15} />
              </span>
              Eco<span className="-ml-2 text-emerald-300">Bid</span>
            </Link>
            <p className="text-zinc-600">© 2026 EcoBid Bangladesh · Hyperlocal recyclable waste marketplace</p>
            <Link href="/login" className="inline-flex items-center gap-1 text-zinc-500 transition hover:text-zinc-300">
              Account sign in <ArrowUpRight size={12} />
            </Link>
          </footer>
        </div>
      </div>
    </main>
  );
}
