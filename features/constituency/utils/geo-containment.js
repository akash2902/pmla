/**
 * Simple bounding box containment check for user coordinates.
 * Extremely lightweight and runs in 0ms on any low-end device.
 */
export function isPointInBoundingBox(lat, lng, bounds) {
  if (
    !bounds ||
    typeof bounds.north !== 'number' ||
    typeof bounds.south !== 'number' ||
    typeof bounds.east !== 'number' ||
    typeof bounds.west !== 'number'
  ) {
    return false;
  }
  return (
    lat >= bounds.south &&
    lat <= bounds.north &&
    lng >= bounds.west &&
    lng <= bounds.east
  );
}
