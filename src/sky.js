// Jogja dekat khatulistiwa: terbit sekitar 06.00, terbenam 18.00, hampir tegak lurus saat siang.
export function sunFor(hour) {
  const elevation = 80 * Math.sin((Math.PI * (hour - 6)) / 12);
  return { elevation, intensity: Math.min(1, Math.max(0, elevation / 30)) };
}
