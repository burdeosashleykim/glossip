const SPARKLES = [
  { ch: '✿', cls: 'left-[6%] top-[10%] text-4xl' },
  { ch: '✦', cls: 'right-[8%] top-[14%] text-3xl' },
  { ch: '♡', cls: 'left-[10%] bottom-[12%] text-3xl' },
  { ch: '✿', cls: 'right-[6%] bottom-[10%] text-5xl' },
  { ch: '✦', cls: 'left-[46%] top-[4%] text-2xl' },
];

// Split card used by Log in and Sign up: brand panel on the left, form on the right.
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4 sm:p-8">
      {SPARKLES.map((s, i) => (
        <span key={i} aria-hidden="true" className={`pointer-events-none absolute select-none text-rose opacity-40 ${s.cls}`}>{s.ch}</span>
      ))}

      <div className="relative flex w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] border-2 border-blush bg-white shadow-2xl md:flex-row">
        {/* brand panel (hidden on phones) */}
        <aside
          className="hidden flex-col items-center justify-center p-10 text-center md:flex md:w-[46%]"
          style={{ background: 'linear-gradient(160deg, #FFE3EC 0%, #F8B4C7 55%, #BFE0EE 130%)', color: '#5A1830' }}
        >
          <span className="brand-name" style={{ fontSize: '3.2rem' }}>Gloss<span>ip</span></span>
          <h2 className="!mt-3 !mb-2 text-2xl">Face card never declines.</h2>
          <p className="!m-0 max-w-[16rem] text-sm" style={{ color: '#7A3550' }}>
            Share your makeup looks, tag the products, and find the dupe.
          </p>

          <div className="relative mt-8 h-60 w-72" aria-hidden="true">
            <div className="absolute left-2 top-10 h-44 w-32 -rotate-12 rounded-3xl border-4 border-white/80 shadow-lg"
              style={{ background: 'linear-gradient(135deg, #BFE0EE, #8FBFD8)' }} />
            <div className="absolute right-2 top-10 h-44 w-32 rotate-12 rounded-3xl border-4 border-white/80 shadow-lg"
              style={{ background: 'linear-gradient(135deg, #FBC9D6, #E98DA6)' }} />
            <div className="absolute left-1/2 top-0 h-52 w-36 -translate-x-1/2 rounded-3xl border-4 border-white bg-white p-2 shadow-2xl">
              <div className="relative h-full w-full rounded-2xl"
                style={{ background: 'linear-gradient(160deg, #FFE3EC, #F6B8C8 60%, #BFE0EE)' }}>
                <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 text-xs font-bold text-maroon">♥ 128</span>
                <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2 text-xs font-bold text-sky">✎ 24</span>
                <span className="absolute inset-x-0 bottom-3 text-center text-2xl text-maroon opacity-70">✿ ✦ ♡</span>
              </div>
            </div>
          </div>
        </aside>

        {/* form panel */}
        <section className="flex-1 p-6 sm:p-10">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-4 text-center md:hidden">
              <span className="brand-name" style={{ fontSize: '2.4rem' }}>Gloss<span>ip</span></span>
            </div>
            <h1 className="!mb-1 text-3xl">{title}</h1>
            {subtitle && <p className="muted !mt-0 mb-2">{subtitle}</p>}
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}