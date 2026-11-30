// Display geometry derived from unsigned EXIF; original pixels remain untouched.
const TRANSFORMS = [
  null, "identity", "mirror_horizontal", "rotate_180", "mirror_vertical",
  "transpose", "rotate_90_clockwise", "transverse", "rotate_90_counterclockwise"
];

export function displayGeometry(metadata) {
  const orientation = metadata.exif?.orientation;
  const valid = Number.isInteger(orientation) && orientation >= 1 && orientation <= 8;
  const dimensions = Number.isInteger(metadata.width) && metadata.width > 0 &&
    Number.isInteger(metadata.height) && metadata.height > 0;
  const swap = valid && orientation >= 5;
  metadata.display = {
    width: dimensions ? (swap ? metadata.height : metadata.width) : null,
    height: dimensions ? (swap ? metadata.width : metadata.height) : null,
    transform: valid ? TRANSFORMS[orientation] : "unspecified",
    orientation_state: valid ? "EXIF_DECLARED_ONLY" :
      orientation === undefined ? "ABSENT" : "INVALID",
    basis: "Stored dimensions plus EXIF declaration; not authenticated scene evidence",
    pixels_transformed_for_verification: false
  };
  return metadata;
}
