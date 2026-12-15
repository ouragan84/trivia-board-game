export type Coordinate = { latitude: number; longitude: number };

export function isCoordinate(value: unknown): value is Coordinate {
  return !!value && typeof value === "object" && "latitude" in value && "longitude" in value &&
    typeof value.latitude === "number" && Math.abs(value.latitude) <= 90 &&
    typeof value.longitude === "number" && Math.abs(value.longitude) <= 180;
}

export function distanceKm(first: Coordinate, second: Coordinate) {
  const radians = Math.PI / 180;
  const latitude = (second.latitude - first.latitude) * radians;
  const longitude = (second.longitude - first.longitude) * radians;
  const arc = Math.sin(latitude / 2) ** 2 + Math.cos(first.latitude * radians) *
    Math.cos(second.latitude * radians) * Math.sin(longitude / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, arc)));
}
