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
    if (!location) return;

    map.setView(
      [location.latitude, location.longitude],
      16,
      { animate: true }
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

  const lat2 =
    (b.latitude * Math.PI) / 180;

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
      Math.cos(lat2) *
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

  if (
    typeof value !== "number"
  ) {
    throw new Error(
      "PM2.5 value unavailable"
    );
  }

  return value;
}

export default function Map() {
  const [location, setLocation] =
    useState<Location | null>(null);

  const [route, setRoute] =
    useState<Location[]>([]);

  const [tracking, setTracking] =
    useState(false);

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

  const latestPM25 =
    useRef<number | null>(null);

  const lastAcceptedLocation =
    useRef<Location | null>(null);

  const lastAcceptedTime =
    useRef<number>(0);

  const lastPM25FetchTime =
    useRef<number>(0);

  const PM25_REFRESH_INTERVAL =
    60000;

  const MIN_MOVEMENT_METERS = 5;

  const MAX_MOVEMENT_METERS = 150;

  /*
   * Update the PM2.5 value.
   */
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

      console.log(
        "PM2.5:",
        value
      );

      latestPM25.current =
        value;

      setPm25(value);

      /*
       * IMPORTANT:
       *
       * If the first GPS point was
       * recorded before PM2.5 arrived,
       * update that point now.
       */
      setRoute(
        (previousRoute) => {
          if (
            previousRoute.length ===
            0
          ) {
            return previousRoute;
          }

          return previousRoute.map(
            (point, index) => {
              /*
               * Only update points that
               * don't have PM2.5 yet.
               */
              if (
                point.pm25 ===
                  null &&
                index ===
                  previousRoute.length - 1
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
    } catch (error) {
      console.error(
        "PM2.5 ERROR:",
        error
      );

      setPm25Error(
        "Unable to get PM2.5 data."
      );
    } finally {
      setPm25Loading(false);
    }
  }

  /*
   * Handle GPS readings.
   */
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

    console.log(
      "GPS:",
      newLocation
    );

    const previous =
      lastAcceptedLocation.current;

    /*
     * First GPS point.
     */
    if (!previous) {
      lastAcceptedLocation.current =
        newLocation;

      lastAcceptedTime.current =
        Date.now();

      setLocation(newLocation);

      setRoute([newLocation]);

      setStatus("GPS active");

      setError("");

      /*
       * Request PM2.5.
       *
       * When the request finishes,
       * updatePM25() will also update
       * this first route point.
       */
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

    /*
     * Ignore tiny GPS jitter.
     */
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

        setLocation(newLocation);
      }

      return;
    }

    /*
     * Ignore very large GPS jumps.
     */
    if (
      distance >
      MAX_MOVEMENT_METERS
    ) {
      console.log(
        "Ignoring GPS jump:",
        distance,
        "meters"
      );

      return;
    }

    const now = Date.now();

    /*
     * Don't record more than
     * one route point per second.
     */
    if (
      now -
        lastAcceptedTime.current <
        1000
    ) {
      return;
    }

    const acceptedLocation: Location = {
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

    setStatus("GPS active");

    setError("");

    /*
     * Refresh PM2.5 only when the
     * refresh interval has passed.
     */
    updatePM25(
      acceptedLocation.latitude,
      acceptedLocation.longitude
    );
  }

  /*
   * GPS error handler.
   */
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

  /*
   * Start tracking.
   */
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

    /*
     * Reset current trip.
     */
    setRoute([]);

    setLocation(null);

    setPm25(null);

    setPm25Error("");

    latestPM25.current =
      null;

    lastAcceptedLocation.current =
      null;

    lastAcceptedTime.current =
      0;

    lastPM25FetchTime.current =
      0;

    /*
     * Get first GPS position.
     */
    navigator.geolocation.getCurrentPosition(
      (position) => {
        acceptLocation(position);

        /*
         * Start continuous GPS.
         */
        const id =
          navigator.geolocation.watchPosition(
            acceptLocation,
            handleGpsError,
            {
              enableHighAccuracy: true,
              timeout: 60000,
              maximumAge: 0,
            }
          );

        setWatchId(id);

        setTracking(true);
      },

      handleGpsError,

      {
        enableHighAccuracy: true,
        timeout: 60000,
        maximumAge: 0,
      }
    );
  }

  /*
   * Stop tracking.
   */
  function stopTracking() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(
        watchId
      );
    }

    setWatchId(null);

    setTracking(false);

    setStatus(
      "Tracking stopped"
    );
  }

  /*
   * Clean up GPS watcher.
   */
  useEffect(() => {
    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(
          watchId
        );
      }
    };
  }, [watchId]);

  /*
   * Calculate average PM2.5.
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
        ] as [number, number]
    );

  return (
    <div className="relative h-full w-full">

      <MapContainer
        center={mapCenter}
        zoom={15}
        scrollWheelZoom={true}
        style={{
          height: "100%",
          width: "100%",
        }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FollowLocation
          location={location}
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

      <div className="absolute left-1/2 top-4 z-[1000] w-[90%] -translate-x-1/2 rounded-2xl bg-slate-900/95 px-4 py-4 text-center text-white shadow-lg">

        <div className="font-semibold">
          {status}
        </div>

        {location && (
          <div className="mt-1 text-xs text-slate-400">
            GPS Accuracy:{" "}
            {Math.round(
              location.accuracy
            )}
            meters
          </div>
        )}

        <div className="mt-1 text-xs text-slate-400">
          Route points:{" "}
          {route.length}
        </div>

        <div className="mt-3 rounded-xl bg-slate-800 px-4 py-3">

          <div className="text-xs uppercase tracking-wide text-slate-400">
            Current PM2.5
          </div>

          {pm25Loading ? (
            <div className="mt-1 text-lg font-bold">
              Loading...
            </div>
          ) : pm25 !== null ? (
            <div className="mt-1 text-2xl font-bold">
              {pm25.toFixed(1)}

              <span className="ml-1 text-sm font-normal text-slate-400">
                μg/m³
              </span>
            </div>
          ) : (
            <div className="mt-1 text-sm text-slate-400">
              Waiting for GPS
            </div>
          )}

          {pm25Error && (
            <div className="mt-1 text-xs text-red-400">
              {pm25Error}
            </div>
          )}

        </div>

        <div className="mt-2 rounded-xl bg-slate-800 px-4 py-3">

          <div className="text-xs uppercase tracking-wide text-slate-400">
            Trip Average PM2.5
          </div>

          {averagePM25 !==
          null ? (
            <div className="mt-1 text-2xl font-bold">
              {averagePM25.toFixed(
                1
              )}

              <span className="ml-1 text-sm font-normal text-slate-400">
                μg/m³
              </span>
            </div>
          ) : (
            <div className="mt-1 text-sm text-slate-400">
              Waiting for readings
            </div>
          )}

        </div>

        {error && (
          <div className="mt-2 text-xs text-yellow-400">
            {error}
          </div>
        )}

        {!tracking ? (
          <button
            type="button"
            onClick={
              startTracking
            }
            className="mt-3 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950"
          >
            START TRACKING
          </button>
        ) : (
          <button
            type="button"
            onClick={
              stopTracking
            }
            className="mt-3 rounded-xl bg-red-500 px-5 py-3 text-sm font-semibold text-white"
          >
            STOP TRACKING
          </button>
        )}
      </div>
    </div>
  );
}