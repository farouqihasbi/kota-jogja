import { AbsoluteFill, Composition, Sequence, interpolate, registerRoot, useCurrentFrame } from 'remotion';
import { City } from './City.jsx';
import { Peta } from './Peta.jsx';

const FPS = 30;
const at = (seconds) => Math.round(seconds * FPS);
const font = { fontFamily: '"Segoe UI", system-ui, sans-serif', color: '#fff' };

function Teks({ children, duration }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 12, duration - 12, duration], [0, 1, 1, 0], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ ...font, justifyContent: 'flex-end', padding: '0 96px 88px', opacity, background: 'linear-gradient(transparent 68%, rgb(0 0 0 / 0.6))' }}>
      <div style={{ fontSize: 60, fontWeight: 600, textShadow: '0 2px 18px rgb(0 0 0 / 0.75)' }}>{children}</div>
    </AbsoluteFill>
  );
}

const Kredit = () => (
  <div style={{ ...font, position: 'absolute', right: 20, bottom: 14, fontSize: 20, padding: '2px 10px', borderRadius: 6, background: 'rgb(0 0 0 / 0.55)' }}>
    © OpenStreetMap contributors
  </div>
);

function Judul() {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ ...font, opacity, alignItems: 'center', justifyContent: 'center', background: 'rgb(10 8 6 / 0.55)' }}>
      <div style={{ fontSize: 120, fontWeight: 700 }}>Narik Becak Jogja</div>
      <div style={{ fontSize: 44, marginTop: 12 }}>Dari Tugu sampai Keraton</div>
    </AbsoluteFill>
  );
}

const TEKS = [
  [0.4, 3.4, 'Tugu ke Keraton, 2,5 kilometer.'],
  [4.4, 4.2, 'Naik becak, seperti biasa di Jogja.'],
  [9.4, 4.2, 'Menyusuri Malioboro.'],
  [14.4, 3.4, 'Sampai Pagelaran saat senja.'],
];

const Video = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Sequence durationInFrames={at(4)}><Peta duration={at(4)} /></Sequence>
    <Sequence from={at(4)}><City /></Sequence>
    {TEKS.map(([start, length, text]) => (
      <Sequence key={text} from={at(start)} durationInFrames={at(length)}><Teks duration={at(length)}>{text}</Teks></Sequence>
    ))}
    <Sequence from={at(18)}><Judul /></Sequence>
    <Kredit />
  </AbsoluteFill>
);

registerRoot(() => <Composition id="Becak" component={Video} durationInFrames={at(21)} fps={FPS} width={1920} height={1080} />);
