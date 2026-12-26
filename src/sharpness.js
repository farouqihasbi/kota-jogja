// Menukar ketajaman dengan kelancaran di laptop yang kewalahan. tick(dt) mengembalikan pixel ratio.
export function createSharpness(max) {
  let ratio = max;
  let limit = max;
  let frames = 0;
  let elapsed = 0;
  let slow = 0; // detik berturut-turut di bawah 28 fps; layar 30 Hz bukan tanda kewalahan
  let smooth = 0;
  let raised = false;
  return (dt) => {
    if (dt > 1) return ratio; // tab baru kembali
    frames += 1;
    elapsed += dt;
    if (elapsed < 0.999) return ratio;
    const fps = frames / elapsed;
    frames = 0;
    elapsed = 0;
    slow = fps < 28 ? slow + 1 : 0;
    smooth = fps > 50 ? smooth + 1 : 0;
    if (slow === 3) {
      ratio = Math.max(Math.min(0.75, max), ratio - 0.25);
      if (raised) limit = ratio; // pernah dinaikkan dan gagal: jangan bolak-balik
      slow = 0;
    } else if (smooth === 10 && ratio < limit) {
      ratio = Math.min(limit, ratio + 0.25);
      raised = true;
      smooth = 0;
    }
    return ratio;
  };
}
