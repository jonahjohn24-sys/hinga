"use client";

import dynamic from "next/dynamic";
import TripHistory from "./TripHistory";

const Map = dynamic(() => import("./Map"), {
  ssr: false,
});

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-8">

        {/* HEADER */}
        <header className="mb-5">
          <div className="flex items-center justify-between">

            <div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                Hinga
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Breathe better. Move smarter.
              </p>
            </div>

            {/* Status */}
            <div className="flex items-center gap-2 rounded-full bg-slate-900 px-3 py-2 text-xs font-medium text-slate-400 ring-1 ring-slate-800">

              <span className="h-2 w-2 rounded-full bg-emerald-400" />

              Ready

            </div>

          </div>
        </header>


        {/* INTRO CARD */}
        <section className="mb-5 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-slate-900 to-slate-900 p-5 ring-1 ring-slate-800 sm:p-6">

          <div className="max-w-2xl">

            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
              Your outdoor air companion
            </p>

            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Know what you're breathing.
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">
              Track your movement, monitor PM2.5 exposure,
              and see how healthy your route really is.
            </p>

          </div>

        </section>


        {/* MAP + TRACKING */}
        <section className="overflow-hidden rounded-3xl ring-1 ring-slate-800">

          <Map />

        </section>


        {/* INFORMATION CARDS */}
        <section className="mt-5 grid gap-3 sm:grid-cols-3">

          {/* GPS */}
          <div className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">

            <div className="flex items-start gap-3">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-lg">
                📍
              </div>

              <div>

                <h3 className="font-semibold">
                  Live GPS
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Your route is tracked in real time.
                </p>

              </div>

            </div>

          </div>


          {/* AIR QUALITY */}
          <div className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">

            <div className="flex items-start gap-3">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-lg">
                🌫️
              </div>

              <div>

                <h3 className="font-semibold">
                  PM2.5
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Air quality is monitored during your trip.
                </p>

              </div>

            </div>

          </div>


          {/* HINGA SCORE */}
          <div className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">

            <div className="flex items-start gap-3">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-lg">
                💨
              </div>

              <div>

                <h3 className="font-semibold">
                  Hinga Score
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Understand the air you're exposed to.
                </p>

              </div>

            </div>

          </div>

        </section>


        {/* TRIP HISTORY */}
        <TripHistory />


        {/* FOOTER */}
        <footer className="mt-8 pb-4 text-center">

          <p className="text-xs text-slate-600">
            Hinga · Outdoor air quality tracking
          </p>

        </footer>

      </div>
    </main>
  );
}