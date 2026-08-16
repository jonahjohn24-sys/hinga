"use client";

import { useEffect, useRef, useState } from "react";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";

import L from "leaflet";

import {
  saveTrip,
  type Activity,
  type RoutePoint,
} from "./trips";

type TripState =
  | "ready"
  | "tracking"
  | "complete";

type Location = {
  latitude: number;
  longitude: number;
  accuracy: number;
  pm25: number | null;
  timestamp: number;
};

const icon = new L.Icon({
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",

  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",

  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",

  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function FollowLocation({
  location,
}: {
  location: Location | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!location) {
      return;
    }

    map.setView(
      [
        location.latitude,
        location.longitude,
      ],
      16,
      {
        animate: true,
      }
    );
  }, [location, map]);

  return null;
}

function distanceMeters(
  a: Location,
  b: Location
) {
  const earthRadius = 6371000;

  const lat1 =
    (a.latitude * Math.PI) / 180;

  const deltaLat =
    ((b.latitude - a.latitude) *
      Math.PI) /
    180;

  const deltaLon =
    ((b.longitude - a.longitude) *
      Math.PI) /
    180;

  const x =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(
        (b.latitude * Math.PI) / 180
      ) *
      Math.sin(deltaLon / 2) ** 2;

  const c =
    2 *
    Math.atan2(
      Math.sqrt(x),
      Math.sqrt(1 - x)
    );

  return earthRadius * c;
}

async function fetchPM25(
  latitude: number,
  longitude: number
) {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${latitude}` +
    `&longitude=${longitude}` +
    `&current=pm2_5` +
    `&timezone=auto`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      "PM2.5 request failed"
    );
  }

  const data = await response.json();

  const value =
    data?.current?.pm2_5;

  if (typeof value !== "number") {
    throw new Error(
      "PM2.5 value unavailable"
    );
  }

  return value;
}

function calculateAirScore(
  pm25: number
) {
  if (pm25 <= 5) {
    return 100;
  }

  if (pm25 <= 10) {
    return (
      95 -
      ((pm25 - 5) / 5) * 10
    );
  }

  if (pm25 <= 15) {
    return (
      85 -
      ((pm25 - 10) / 5) * 15
    );
  }

  if (pm25 <= 25) {
    return (
      70 -
      ((pm25 - 15) / 10) * 20
    );
  }

  if (pm25 <= 35) {
    return (
      50 -
      ((pm25 - 25) / 10) * 20
    );
  }

  if (pm25 <= 50) {
    return (
      30 -
      ((pm25 - 35) / 15) * 20
    );
  }

  return 10;
}

function getActivityMultiplier(
  activity: Activity
) {
  switch (activity) {
    case "Walking":
      return 1;

    case "Cycling":
      return 1.5;

    case "Running":
      return 2;

    case "Driving":
      return 0.7;

    default:
      return 1;
  }
}

function calculateHingaScore(
  averagePM25: number | null,
  activity: Activity,
  durationMinutes: number
) {
  if (averagePM25 === null) {
    return null;
  }

  const airScore =
    calculateAirScore(
      averagePM25
    );

  const activityMultiplier =
    getActivityMultiplier(
      activity
    );

  const durationFactor =
    Math.min(
      durationMinutes / 30,
      2
    );

  const exposurePenalty =
    Math.min(
      30,
      Math.max(
        0,
        (100 - airScore) *
          activityMultiplier *
          durationFactor *
          0.15
      )
    );

  const score =
    airScore -
    exposurePenalty;

  return Math.max(
    0,
    Math.min(
      100,
      Math.round(score)
    )
  );
}

function getScoreLabel(
  score: number
) {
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

function getAccuracyInfo(
  accuracy: number
) {
  if (accuracy < 10) {
    return {
      label: "Excellent GPS",
      dot: "bg-emerald-400",
    };
  }

  if (accuracy < 30) {
    return {
      label: "Good GPS",
      dot: "bg-emerald-400",
    };
  }

  if (accuracy < 100) {
    return {
      label: "Fair GPS",
      dot: "bg-yellow-400",
    };
  }

  return {
    label: "Weak GPS",
    dot: "bg-red-400",
  };
}

export default function Map() {
  const [tripState, setTripState] =
    useState<TripState>("ready");

  const [location, setLocation] =
    useState<Location | null>(null);

  const [route, setRoute] =
    useState<Location[]>([]);

  const [status, setStatus] =
    useState("Ready");

  const [error, setError] =
    useState("");

  const [watchId, setWatchId] =
    useState<number | null>(null);

  const [pm25, setPm25] =
    useState<number | null>(null);

  const [pm25Loading, setPm25Loading] =
    useState(false);

  const [pm25Error, setPm25Error] =
    useState("");

  const [activity, setActivity] =
    useState<Activity>("Walking");

  const [tripStartTime, setTripStartTime] =
    useState<number | null>(null);

  const [tripEndTime, setTripEndTime] =
    useState<number | null>(null);

  const [elapsedSeconds, setElapsedSeconds] =
    useState(0);

  const [tripSaved, setTripSaved] =
    useState(false);

  const latestPM25 =
    useRef<number | null>(null);

  const lastAcceptedLocation =
    useRef<Location | null>(null);

  const lastAcceptedTime =
    useRef(0);

  const lastPM25FetchTime =
    useRef(0);

  const PM25_REFRESH_INTERVAL =
    60000;

  const MIN_MOVEMENT_METERS =
    5;

  const MAX_MOVEMENT_METERS =
    150;

  useEffect(() => {
    if (
      tripState !== "tracking" ||
      tripStartTime === null
    ) {
      return;
    }

    const interval =
      window.setInterval(() => {
        setElapsedSeconds(
          Math.floor(
            (Date.now() -
              tripStartTime) /
              1000
          )
        );
      }, 1000);

    return () => {
      window.clearInterval(
        interval
      );
    };
  }, [
    tripState,
    tripStartTime,
  ]);

  function formatDuration(
    seconds: number
  ) {
    const hours =
      Math.floor(
        seconds / 3600
      );

    const minutes =
      Math.floor(
        (seconds % 3600) / 60
      );

    const remainingSeconds =
      seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes
        .toString()
        .padStart(
          2,
          "0"
        )}m`;
    }

    return `${minutes}m ${remainingSeconds
      .toString()
      .padStart(
        2,
        "0"
      )}s`;
  }

  async function updatePM25(
    latitude: number,
    longitude: number,
    force = false
  ) {
    const now = Date.now();

    if (
      !force &&
      now -
        lastPM25FetchTime.current <
        PM25_REFRESH_INTERVAL
    ) {
      return;
    }

    lastPM25FetchTime.current =
      now;

    setPm25Loading(true);
    setPm25Error("");

    try {
      const value =
        await fetchPM25(
          latitude,
          longitude
        );

      latestPM25.current =
        value;

      setPm25(value);

      setRoute(
        (previousRoute) => {
          if (
            previousRoute.length ===
            0
          ) {
            return previousRoute;
          }

          return previousRoute.map(
            (
              point,
              index
            ) => {
              if (
                point.pm25 ===
                  null &&
                index ===
                  previousRoute.length -
                    1
              ) {
                return {
                  ...point,
                  pm25: value,
                };
              }

              return point;
            }
          );
        }
      );
    } catch (err) {
      console.error(
        "PM2.5 ERROR:",
        err
      );

      setPm25Error(
        "Unable to get PM2.5 data."
      );
    } finally {
      setPm25Loading(false);
    }
  }

  function acceptLocation(
    position: GeolocationPosition
  ) {
    const newLocation: Location = {
      latitude:
        position.coords.latitude,

      longitude:
        position.coords.longitude,

      accuracy:
        position.coords.accuracy,

      pm25:
        latestPM25.current,

      timestamp:
        Date.now(),
    };

    const previous =
      lastAcceptedLocation.current;

    if (!previous) {
      lastAcceptedLocation.current =
        newLocation;

      lastAcceptedTime.current =
        Date.now();

      setLocation(
        newLocation
      );

      setRoute([
        newLocation,
      ]);

      setStatus(
        "GPS active"
      );

      setError("");

      updatePM25(
        newLocation.latitude,
        newLocation.longitude,
        true
      );

      return;
    }

    const distance =
      distanceMeters(
        previous,
        newLocation
      );

    if (
      distance <
      MIN_MOVEMENT_METERS
    ) {
      if (
        newLocation.accuracy <
        previous.accuracy
      ) {
        lastAcceptedLocation.current =
          newLocation;

        setLocation(
          newLocation
        );
      }

      return;
    }

    if (
      distance >
      MAX_MOVEMENT_METERS
    ) {
      console.log(
        "Ignoring GPS jump:",
        distance
      );

      return;
    }

    const now =
      Date.now();

    if (
      now -
        lastAcceptedTime.current <
        1000
    ) {
      return;
    }

    const acceptedLocation: Location =
      {
        ...newLocation,
        pm25:
          latestPM25.current,
      };

    lastAcceptedLocation.current =
      acceptedLocation;

    lastAcceptedTime.current =
      now;

    setLocation(
      acceptedLocation
    );

    setRoute(
      (previousRoute) => [
        ...previousRoute,
        acceptedLocation,
      ]
    );

    setStatus(
      "GPS active"
    );

    setError("");

    updatePM25(
      acceptedLocation.latitude,
      acceptedLocation.longitude
    );
  }

  function handleGpsError(
    gpsError: GeolocationPositionError
  ) {
    console.error(
      "GPS ERROR:",
      gpsError.code,
      gpsError.message
    );

    if (
      gpsError.code ===
      gpsError.PERMISSION_DENIED
    ) {
      setStatus(
        "GPS permission denied"
      );

      setError(
        "Please allow location access."
      );
    } else if (
      gpsError.code ===
      gpsError.POSITION_UNAVAILABLE
    ) {
      setStatus(
        "GPS unavailable"
      );

      setError(
        "Your device could not determine your location."
      );
    } else if (
      gpsError.code ===
      gpsError.TIMEOUT
    ) {
      setStatus(
        "GPS timeout"
      );

      setError(
        "GPS is taking too long to respond."
      );
    } else {
      setStatus(
        "GPS error"
      );

      setError(
        "Unable to get your location."
      );
    }
  }

  function startTracking() {
    if (!navigator.geolocation) {
      setStatus(
        "GPS unavailable"
      );

      setError(
        "This browser does not support GPS."
      );

      return;
    }

    setError("");
    setStatus(
      "Finding GPS..."
    );

    setRoute([]);
    setLocation(null);

    setPm25(null);
    setPm25Error("");

    setTripSaved(false);

    latestPM25.current =
      null;

    lastAcceptedLocation.current =
      null;

    lastAcceptedTime.current =
      0;

    lastPM25FetchTime.current =
      0;

    const start =
      Date.now();

    setTripStartTime(
      start
    );

    setTripEndTime(null);

    setElapsedSeconds(
      0
    );

    navigator.geolocation.getCurrentPosition(
      (position) => {
        acceptLocation(
          position
        );

        const id =
          navigator.geolocation.watchPosition(
            acceptLocation,
            handleGpsError,
            {
              enableHighAccuracy:
                true,
              timeout: 60000,
              maximumAge: 0,
            }
          );

        setWatchId(id);

        setTripState(
          "tracking"
        );
      },
      handleGpsError,
      {
        enableHighAccuracy:
          true,
        timeout: 60000,
        maximumAge: 0,
      }
    );
  }

  function stopTracking() {
    const end =
      Date.now();

    if (
      watchId !== null
    ) {
      navigator.geolocation.clearWatch(
        watchId
      );
    }

    setWatchId(null);

    setTripEndTime(
      end
    );

    if (
      tripStartTime !== null
    ) {
      setElapsedSeconds(
        Math.floor(
          (end -
            tripStartTime) /
            1000
        )
      );
    }

    setTripState(
      "complete"
    );

    setStatus(
      "Trip complete"
    );
  }

  /*
   * Calculate final trip values.
   */
  const pm25Values =
    route
      .map(
        (point) =>
          point.pm25
      )
      .filter(
        (
          value
        ): value is number =>
          typeof value ===
          "number"
      );

  const averagePM25 =
    pm25Values.length > 0
      ? pm25Values.reduce(
          (
            total,
            value
          ) =>
            total + value,
          0
        ) /
        pm25Values.length
      : null;

  const totalDistanceMeters =
    route.length >= 2
      ? route
          .slice(1)
          .reduce(
            (
              total,
              point,
              index
            ) => {
              return (
                total +
                distanceMeters(
                  route[index],
                  point
                )
              );
            },
            0
          )
      : 0;

  const distanceKm =
    totalDistanceMeters /
    1000;

  const durationMinutes =
    elapsedSeconds / 60;

  const hingaScore =
    calculateHingaScore(
      averagePM25,
      activity,
      durationMinutes
    );

  const scoreLabel =
    hingaScore !== null
      ? getScoreLabel(
          hingaScore
        )
      : null;

  /*
   * Save the trip exactly once.
   */
  useEffect(() => {
    if (
      tripState !== "complete" ||
      tripSaved ||
      tripStartTime === null
    ) {
      return;
    }

    const finalEndTime =
      tripEndTime ??
      Date.now();

    const pm25Values =
      route
        .map(
          (point) =>
            point.pm25
        )
        .filter(
          (
            value
          ): value is number =>
            typeof value ===
            "number"
        );

    const finalAveragePM25 =
      pm25Values.length > 0
        ? pm25Values.reduce(
            (
              total,
              value
            ) =>
              total + value,
            0
          ) /
          pm25Values.length
        : null;

    const finalDistanceMeters =
      route.length >= 2
        ? route
            .slice(1)
            .reduce(
              (
                total,
                point,
                index
              ) => {
                return (
                  total +
                  distanceMeters(
                    route[index],
                    point
                  )
                );
              },
              0
            )
        : 0;

    const finalDistanceKm =
      finalDistanceMeters /
      1000;

    const finalDurationMinutes =
      elapsedSeconds / 60;

    const finalHingaScore =
      calculateHingaScore(
        finalAveragePM25,
        activity,
        finalDurationMinutes
      );

    const tripRoute: RoutePoint[] =
  route.map(
        (point) => ({
          latitude:
            point.latitude,

          longitude:
            point.longitude,

          accuracy:
            point.accuracy,

          pm25:
            point.pm25,

          timestamp:
            point.timestamp,
        })
      );

    saveTrip({
  id: `${tripStartTime}-${finalEndTime}`,

  activity,

  // Used by Trip History
  date: tripStartTime,

  // Used by the tracking system
  startTime: tripStartTime,

  endTime: finalEndTime,

  durationSeconds: elapsedSeconds,

  distanceKm: finalDistanceKm,

  averagePM25: finalAveragePM25,

  hingaScore: finalHingaScore,

  route: tripRoute,
});

    setTripSaved(true);
  }, [
    tripState,
    tripSaved,
    tripStartTime,
    tripEndTime,
    route,
    elapsedSeconds,
    activity,
  ]);

  function resetTrip() {
    setTripState(
      "ready"
    );

    setStatus(
      "Ready"
    );

    setError("");
  }

  useEffect(() => {
    return () => {
      if (
        watchId !== null
      ) {
        navigator.geolocation.clearWatch(
          watchId
        );
      }
    };
  }, [watchId]);

  const accuracyInfo =
    location
      ? getAccuracyInfo(
          location.accuracy
        )
      : null;

  const defaultPosition: [
    number,
    number
  ] = [
    14.5995,
    120.9842,
  ];

  const mapCenter: [
    number,
    number
  ] = location
    ? [
        location.latitude,
        location.longitude,
      ]
    : defaultPosition;

  const routeCoordinates =
    route.map(
      (point) =>
        [
          point.latitude,
          point.longitude,
        ] as [
          number,
          number
        ]
    );

  function activityIcon(
    item: Activity
  ) {
    switch (item) {
      case "Walking":
        return "🚶";

      case "Running":
        return "🏃";

      case "Cycling":
        return "🚴";

      case "Driving":
        return "🚗";
    }
  }

  function activityDescription() {
    switch (activity) {
      case "Walking":
        return "A low-intensity outdoor activity.";

      case "Running":
        return "Higher breathing rate and air intake.";

      case "Cycling":
        return "Moderate-to-high outdoor exposure.";

      case "Driving":
        return "Lower physical exertion during travel.";
    }
  }

  return (
    <div className="w-full">

      {/* MAP */}

      <div className="overflow-hidden rounded-3xl shadow-2xl">

        <MapContainer
          center={mapCenter}
          zoom={15}
          scrollWheelZoom={true}
          style={{
            height: "500px",
            width: "100%",
          }}
        >

          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FollowLocation
            location={
              location
            }
          />

          {routeCoordinates.length >=
            2 && (
            <Polyline
              positions={
                routeCoordinates
              }
              pathOptions={{
                weight: 5,
              }}
            />
          )}

          {location && (
            <Marker
              position={[
                location.latitude,
                location.longitude,
              ]}
              icon={icon}
            >
              <Popup>

                <strong>
                  Your Location
                </strong>

                <br />

                Latitude:{" "}
                {location.latitude.toFixed(
                  6
                )}

                <br />

                Longitude:{" "}
                {location.longitude.toFixed(
                  6
                )}

                <br />

                Accuracy:{" "}
                {Math.round(
                  location.accuracy
                )}
                m

                <br />

                PM2.5:{" "}
                {location.pm25 !==
                null
                  ? `${location.pm25.toFixed(
                      1
                    )} μg/m³`
                  : "No reading"}

              </Popup>
            </Marker>
          )}

        </MapContainer>

      </div>

      {/* READY */}

      {tripState ===
        "ready" && (
        <div className="mt-5">

          <div className="rounded-3xl bg-slate-900 p-5 text-center ring-1 ring-slate-800 sm:p-6">

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-3xl">
              💨
            </div>

            <h2 className="mt-3 text-2xl font-bold">
              Ready to breathe?
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
              Choose how you're moving.
              Hinga will track your route
              and monitor the air you're
              exposed to.
            </p>

          </div>

          <div className="mt-4 rounded-3xl bg-slate-900 p-5 ring-1 ring-slate-800">

            <div className="mb-4 text-center text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
              How are you moving?
            </div>

            <div className="grid grid-cols-2 gap-3">

              {(
                [
                  "Walking",
                  "Running",
                  "Cycling",
                  "Driving",
                ] as Activity[]
              ).map(
                (item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      setActivity(
                        item
                      )
                    }
                    className={`rounded-2xl px-3 py-4 transition active:scale-[0.98] ${
                      activity ===
                      item
                        ? "bg-emerald-500 text-slate-950 shadow-lg"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >

                    <div className="text-2xl">
                      {activityIcon(
                        item
                      )}
                    </div>

                    <div className="mt-2 font-semibold">
                      {item}
                    </div>

                  </button>
                )
              )}

            </div>

            <div className="mt-4 rounded-2xl bg-slate-800/70 px-4 py-3 text-center text-xs leading-relaxed text-slate-400">
              {activityDescription()}
            </div>

          </div>

          <button
            type="button"
            onClick={
              startTracking
            }
            className="mt-4 w-full rounded-2xl bg-emerald-500 px-5 py-4 text-base font-bold text-slate-950 shadow-lg transition hover:bg-emerald-400 active:scale-[0.99]"
          >
            START TRACKING
          </button>

        </div>
      )}

      {/* TRACKING */}

      {tripState ===
        "tracking" && (
        <div className="mt-5">

          <div className="rounded-3xl bg-slate-900 p-5 ring-1 ring-slate-800">

            <div className="flex items-center justify-between">

              <div>

                <div className="flex items-center gap-2">

                  <span className="h-3 w-3 animate-pulse rounded-full bg-red-500" />

                  <span className="text-sm font-bold uppercase tracking-wider text-red-400">
                    Tracking
                  </span>

                </div>

                <h2 className="mt-2 text-2xl font-bold">
                  {activityIcon(
                    activity
                  )}{" "}
                  {activity}
                </h2>

              </div>

              {accuracyInfo && (
                <div className="text-right">

                  <div className="flex items-center justify-end gap-2">

                    <span
                      className={`h-2 w-2 rounded-full ${accuracyInfo.dot}`}
                    />

                    <span className="text-xs font-semibold text-slate-300">
                      {accuracyInfo.label}
                    </span>

                  </div>

                  <div className="mt-1 text-xs text-slate-500">
                    {Math.round(
                      location?.accuracy ??
                        0
                    )}
                    m accuracy
                  </div>

                </div>
              )}

            </div>

          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Duration
              </div>

              <div className="mt-2 text-3xl font-black">
                {formatDuration(
                  elapsedSeconds
                )}
              </div>

            </div>

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Distance
              </div>

              <div className="mt-2 text-3xl font-black">
                {distanceKm.toFixed(
                  2
                )}

                <span className="ml-1 text-sm font-normal text-slate-500">
                  km
                </span>
              </div>

            </div>

          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Current PM2.5
              </div>

              {pm25Loading ? (
                <div className="mt-2 text-lg font-bold">
                  Loading...
                </div>
              ) : pm25 !==
                null ? (
                <div className="mt-2 text-3xl font-black">

                  {pm25.toFixed(
                    1
                  )}

                  <span className="ml-1 text-sm font-normal text-slate-500">
                    μg/m³
                  </span>

                </div>
              ) : (
                <div className="mt-2 text-sm text-slate-500">
                  Waiting
                </div>
              )}

            </div>

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Trip Average
              </div>

              {averagePM25 !==
              null ? (
                <div className="mt-2 text-3xl font-black">

                  {averagePM25.toFixed(
                    1
                  )}

                  <span className="ml-1 text-sm font-normal text-slate-500">
                    μg/m³
                  </span>

                </div>
              ) : (
                <div className="mt-2 text-sm text-slate-500">
                  Waiting
                </div>
              )}

            </div>

          </div>

          <div className="mt-3 rounded-3xl bg-slate-900 p-6 text-center ring-1 ring-slate-800">

            <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
              Live Hinga Score
            </div>

            {hingaScore !==
            null ? (
              <>
                <div className="mt-2 text-6xl font-black">

                  {hingaScore}

                  <span className="ml-1 text-xl font-normal text-slate-500">
                    /100
                  </span>

                </div>

                <div className="mt-1 font-semibold text-emerald-400">
                  {scoreLabel}
                </div>
              </>
            ) : (
              <div className="mt-4 text-sm text-slate-500">
                Waiting for air-quality
                data...
              </div>
            )}

          </div>

          {pm25Error && (
            <div className="mt-3 rounded-xl bg-red-950/50 px-4 py-3 text-center text-xs text-red-300">
              {pm25Error}
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-xl bg-yellow-950/50 px-4 py-3 text-center text-sm text-yellow-300">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={
              stopTracking
            }
            className="mt-4 w-full rounded-2xl bg-red-500 px-5 py-4 text-base font-bold text-white shadow-lg transition hover:bg-red-400 active:scale-[0.99]"
          >
            STOP TRACKING
          </button>

        </div>
      )}

      {/* COMPLETE */}

      {tripState ===
        "complete" && (
        <div className="mt-5">

          <div className="rounded-3xl bg-slate-900 p-6 text-center ring-1 ring-slate-800">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-3xl">
              ✓
            </div>

            <h2 className="mt-3 text-3xl font-black">
              Trip Complete
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Nice work. Here's how your
              trip went.
            </p>

          </div>

          <div className="mt-3 rounded-3xl bg-slate-900 p-7 text-center ring-1 ring-slate-800">

            <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
              Hinga Score
            </div>

            {hingaScore !==
            null ? (
              <>
                <div className="mt-2 text-7xl font-black">

                  {hingaScore}

                  <span className="ml-1 text-2xl font-normal text-slate-500">
                    /100
                  </span>

                </div>

                <div className="mt-1 text-xl font-bold text-emerald-400">
                  {scoreLabel}
                </div>
              </>
            ) : (
              <div className="mt-4 text-sm text-slate-500">
                Score unavailable
              </div>
            )}

          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Activity
              </div>

              <div className="mt-2 text-lg font-bold">
                {activityIcon(
                  activity
                )}{" "}
                {activity}
              </div>

            </div>

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Duration
              </div>

              <div className="mt-2 text-lg font-bold">
                {formatDuration(
                  elapsedSeconds
                )}
              </div>

            </div>

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Distance
              </div>

              <div className="mt-2 text-lg font-bold">

                {distanceKm.toFixed(
                  2
                )}

                <span className="ml-1 text-sm font-normal text-slate-500">
                  km
                </span>

              </div>

            </div>

            <div className="rounded-2xl bg-slate-900 p-5 text-center ring-1 ring-slate-800">

              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Avg PM2.5
              </div>

              <div className="mt-2 text-lg font-bold">

                {averagePM25 !==
                null
                  ? averagePM25.toFixed(
                      1
                    )
                  : "--"}

                {averagePM25 !==
                  null && (
                  <span className="ml-1 text-sm font-normal text-slate-500">
                    μg/m³
                  </span>
                )}

              </div>

            </div>

          </div>

          <div className="mt-3 rounded-3xl bg-emerald-500/10 p-5 text-center ring-1 ring-emerald-500/20">

            <div className="text-sm font-bold text-emerald-400">
              🌫️ Your air exposure
            </div>

            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">

              {averagePM25 !==
              null
                ? averagePM25 <=
                  10
                  ? "You experienced relatively clean air during this trip."
                  : averagePM25 <=
                    25
                  ? "You experienced moderate PM2.5 levels during this trip."
                  : "You experienced elevated PM2.5 levels during this trip."
                : "PM2.5 exposure could not be calculated for this trip."}

            </p>

          </div>

          {tripSaved && (
            <div className="mt-3 rounded-2xl bg-emerald-500/10 px-4 py-3 text-center text-sm font-semibold text-emerald-400 ring-1 ring-emerald-500/20">
              ✓ Trip saved to Trip History
            </div>
          )}

          <button
            type="button"
            onClick={
              resetTrip
            }
            className="mt-4 w-full rounded-2xl bg-emerald-500 px-5 py-4 text-base font-bold text-slate-950 shadow-lg transition hover:bg-emerald-400 active:scale-[0.99]"
          >
            DONE
          </button>

        </div>
      )}

    </div>
  );
}