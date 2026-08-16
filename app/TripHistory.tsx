"use client";

import { useEffect, useState } from "react";
import {
  clearTrips,
  deleteTrip,
  getTrips,
  SavedTrip,
} from "./trips";

function formatDuration(
  seconds: number
) {
  const hours = Math.floor(
    seconds / 3600
  );

  const minutes = Math.floor(
    (seconds % 3600) / 60
  );

  const remainingSeconds =
    seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes
      .toString()
      .padStart(2, "0")}m`;
  }

  return `${minutes}m ${remainingSeconds
    .toString()
    .padStart(2, "0")}s`;
}

function formatDate(
  timestamp: number
) {
  return new Date(
    timestamp
  ).toLocaleString(
    undefined,
    {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

function activityIcon(
  activity: SavedTrip["activity"]
) {
  switch (activity) {
    case "Walking":
      return "🚶";

    case "Running":
      return "🏃";

    case "Cycling":
      return "🚴";

    case "Driving":
      return "🚗";

    default:
      return "💨";
  }
}

function scoreLabel(
  score: number | null
) {
  if (score === null) {
    return "No score";
  }

  if (score >= 90) {
    return "Excellent";
  }

  if (score >= 75) {
    return "Good";
  }

  if (score >= 60) {
    return "Moderate";
  }

  if (score >= 40) {
    return "Poor";
  }

  return "Very Poor";
}

export default function TripHistory() {
  const [trips, setTrips] =
    useState<SavedTrip[]>([]);

  const [selectedTrip, setSelectedTrip] =
    useState<SavedTrip | null>(null);

  useEffect(() => {
    setTrips(getTrips());
  }, []);

  function handleDelete(
    tripId: string
  ) {
    deleteTrip(tripId);

    setTrips(
      (previous) =>
        previous.filter(
          (trip) =>
            trip.id !== tripId
        )
    );

    if (
      selectedTrip?.id === tripId
    ) {
      setSelectedTrip(null);
    }
  }

  function handleClear() {
    const confirmed =
      window.confirm(
        "Delete all Hinga trip history?"
      );

    if (!confirmed) {
      return;
    }

    clearTrips();

    setTrips([]);

    setSelectedTrip(null);
  }

  /*
   * Empty state
   */

  if (trips.length === 0) {
    return (
      <section className="mt-6 rounded-3xl bg-slate-900 p-6 text-center ring-1 ring-slate-800">

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-3xl">
          🗂️
        </div>

        <h2 className="mt-4 text-2xl font-black">
          Trip History
        </h2>

        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          Your completed Hinga trips
          will appear here.
        </p>

        <div className="mt-5 rounded-2xl bg-slate-800/70 px-4 py-4 text-sm text-slate-400">
          Complete your first trip
          to start building your
          history.
        </div>

      </section>
    );
  }

  /*
   * History interface
   */

  return (
    <section className="mt-6">

      {/* Header */}

      <div className="flex items-center justify-between rounded-3xl bg-slate-900 p-5 ring-1 ring-slate-800">

        <div>

          <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Your activity
          </div>

          <h2 className="mt-1 text-2xl font-black">
            Trip History
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            {trips.length}{" "}
            {trips.length === 1
              ? "trip"
              : "trips"}{" "}
            recorded
          </p>

        </div>

        <button
          type="button"
          onClick={
            handleClear
          }
          className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-500/20"
        >
          CLEAR
        </button>

      </div>

      {/* Trip cards */}

      <div className="mt-3 space-y-3">

        {trips.map(
          (trip) => (
            <button
              key={trip.id}
              type="button"
              onClick={() =>
                setSelectedTrip(
                  trip
                )
              }
              className="w-full rounded-3xl bg-slate-900 p-5 text-left ring-1 ring-slate-800 transition hover:ring-slate-700 active:scale-[0.99]"
            >

              {/* Top row */}

              <div className="flex items-start justify-between gap-4">

                <div className="flex items-center gap-3">

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-2xl">
                    {activityIcon(
                      trip.activity
                    )}
                  </div>

                  <div>

                    <div className="font-bold">
                      {trip.activity}
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      {formatDate(
                        trip.date
                      )}
                    </div>

                  </div>

                </div>

                {trip.hingaScore !==
                  null && (
                  <div className="text-right">

                    <div className="text-2xl font-black">
                      {
                        trip.hingaScore
                      }
                    </div>

                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Hinga Score
                    </div>

                  </div>
                )}

              </div>

              {/* Stats */}

              <div className="mt-4 grid grid-cols-3 gap-2">

                <div className="rounded-2xl bg-slate-800/70 p-3 text-center">

                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Distance
                  </div>

                  <div className="mt-1 text-sm font-bold">
                    {trip.distanceKm.toFixed(
                      2
                    )}{" "}
                    km
                  </div>

                </div>

                <div className="rounded-2xl bg-slate-800/70 p-3 text-center">

                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Duration
                  </div>

                  <div className="mt-1 text-sm font-bold">
                    {formatDuration(
                      trip.durationSeconds
                    )}
                  </div>

                </div>

                <div className="rounded-2xl bg-slate-800/70 p-3 text-center">

                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    PM2.5
                  </div>

                  <div className="mt-1 text-sm font-bold">
                    {trip.averagePM25 !==
                    null
                      ? trip.averagePM25.toFixed(
                          1
                        )
                      : "--"}
                  </div>

                </div>

              </div>

            </button>
          )
        )}

      </div>

      {/* Selected trip */}

      {selectedTrip && (
        <div className="fixed inset-0 z-[1000] flex items-end bg-black/60 p-3 backdrop-blur-sm sm:items-center sm:justify-center">

          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-slate-900 p-6 shadow-2xl ring-1 ring-slate-700">

            {/* Modal header */}

            <div className="flex items-start justify-between">

              <div>

                <div className="text-3xl">
                  {activityIcon(
                    selectedTrip.activity
                  )}
                </div>

                <h3 className="mt-2 text-2xl font-black">
                  {
                    selectedTrip.activity
                  }
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {formatDate(
                    selectedTrip.date
                  )}
                </p>

              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedTrip(
                    null
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-xl text-slate-300 hover:bg-slate-700"
              >
                ×
              </button>

            </div>

            {/* Score */}

            <div className="mt-5 rounded-3xl bg-emerald-500/10 p-6 text-center ring-1 ring-emerald-500/20">

              <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                Hinga Score
              </div>

              <div className="mt-2 text-6xl font-black">
                {selectedTrip.hingaScore !==
                null
                  ? selectedTrip.hingaScore
                  : "--"}

                {selectedTrip.hingaScore !==
                  null && (
                  <span className="ml-1 text-xl font-normal text-slate-500">
                    /100
                  </span>
                )}
              </div>

              <div className="mt-1 font-bold text-emerald-400">
                {scoreLabel(
                  selectedTrip.hingaScore
                )}
              </div>

            </div>

            {/* Details */}

            <div className="mt-4 grid grid-cols-2 gap-3">

              <div className="rounded-2xl bg-slate-800 p-4 text-center">

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Distance
                </div>

                <div className="mt-2 font-bold">
                  {selectedTrip.distanceKm.toFixed(
                    2
                  )}{" "}
                  km
                </div>

              </div>

              <div className="rounded-2xl bg-slate-800 p-4 text-center">

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Duration
                </div>

                <div className="mt-2 font-bold">
                  {formatDuration(
                    selectedTrip.durationSeconds
                  )}
                </div>

              </div>

              <div className="rounded-2xl bg-slate-800 p-4 text-center">

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Avg PM2.5
                </div>

                <div className="mt-2 font-bold">
                  {selectedTrip.averagePM25 !==
                  null
                    ? `${selectedTrip.averagePM25.toFixed(
                        1
                      )} μg/m³`
                    : "--"}
                </div>

              </div>

              <div className="rounded-2xl bg-slate-800 p-4 text-center">

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Route Points
                </div>

                <div className="mt-2 font-bold">
                  {
                    selectedTrip
                      .route.length
                  }
                </div>

              </div>

            </div>

            {/* Exposure */}

            <div className="mt-4 rounded-2xl bg-slate-800/70 p-4">

              <div className="text-sm font-bold">
                🌫️ Air exposure
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-400">

                {selectedTrip.averagePM25 !==
                null
                  ? selectedTrip.averagePM25 <=
                    10
                    ? "You experienced relatively clean air during this trip."
                    : selectedTrip.averagePM25 <=
                      25
                    ? "You experienced moderate PM2.5 levels during this trip."
                    : "You experienced elevated PM2.5 levels during this trip."
                  : "PM2.5 exposure was unavailable for this trip."}

              </p>

            </div>

            {/* Delete */}

            <button
              type="button"
              onClick={() =>
                handleDelete(
                  selectedTrip.id
                )
              }
              className="mt-4 w-full rounded-2xl bg-red-500/10 px-5 py-4 text-sm font-bold text-red-400 transition hover:bg-red-500/20"
            >
              DELETE THIS TRIP
            </button>

          </div>

        </div>
      )}

    </section>
  );
}
