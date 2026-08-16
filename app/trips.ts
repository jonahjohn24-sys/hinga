"use client";

export type Activity =
  | "Walking"
  | "Running"
  | "Cycling"
  | "Driving";

export type TripPoint = {
  latitude: number;
  longitude: number;
  accuracy?: number;
  pm25: number | null;
  timestamp: number;
};

// Compatibility alias for Map.tsx
export type RoutePoint = TripPoint;

export type SavedTrip = {
  id: string;

  activity: Activity;

  // Used by Trip History
  date: number;

  // Used by the newer tracking system
  startTime: number;
  endTime: number;

  durationSeconds: number;

  distanceKm: number;

  averagePM25: number | null;

  hingaScore: number | null;

  route: TripPoint[];
};

const STORAGE_KEY = "hinga-trip-history";

export function getTrips(): SavedTrip[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const stored =
      localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return [];
    }

    const trips = JSON.parse(stored);

    if (!Array.isArray(trips)) {
      return [];
    }

    return trips as SavedTrip[];
  } catch (error) {
    console.error(
      "Unable to load Hinga trips:",
      error
    );

    return [];
  }
}

export function saveTrip(
  trip: SavedTrip
): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const existingTrips =
      getTrips();

    const updatedTrips = [
      trip,
      ...existingTrips,
    ];

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(updatedTrips)
    );

    console.log(
      "Hinga trip saved:",
      trip
    );
  } catch (error) {
    console.error(
      "Unable to save Hinga trip:",
      error
    );
  }
}

export function deleteTrip(
  tripId: string
): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const trips =
      getTrips();

    const updatedTrips =
      trips.filter(
        (trip) =>
          trip.id !== tripId
      );

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(updatedTrips)
    );
  } catch (error) {
    console.error(
      "Unable to delete Hinga trip:",
      error
    );
  }
}

export function clearTrips(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    localStorage.removeItem(
      STORAGE_KEY
    );
  } catch (error) {
    console.error(
      "Unable to clear Hinga trip history:",
      error
    );
  }
}