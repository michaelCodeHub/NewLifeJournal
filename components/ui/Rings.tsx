import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../../context/ThemeContext';
import { TOTAL_WEEKS } from '../../lib/journal';
import { TONES, type Tone } from './Surfaces';

/** The drawing grid every ring uses; `size` scales it. */
const BOX = 320;
const MID = BOX / 2;

const at = (r: number, deg: number) => {
  const t = ((deg - 90) * Math.PI) / 180;
  return { x: MID + r * Math.cos(t), y: MID + r * Math.sin(t) };
};
const arc = (r: number, from: number, to: number) => {
  const a = at(r, from);
  const b = at(r, to);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
};

function RingBox({ size, children, center }: { size: number; children: React.ReactNode; center?: React.ReactNode }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`}>
        {children}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="box-none">
        {center}
      </View>
    </View>
  );
}

/** The colour of a week's trimester. */
export const stageTone = (week: number): Tone => (week <= 13 ? 'green' : week <= 27 ? 'rose' : 'orange');

const TRIMESTERS: { tone: Tone; from: number; to: number }[] = [
  { tone: 'green', from: 0, to: 13 },
  { tone: 'rose', from: 13, to: 27 },
  { tone: 'orange', from: 27, to: TOTAL_WEEKS },
];

/** The 40 weeks as three trimester arcs, filled up to `week`, with a rose marker on it. */
export function WeekRing({ week, size, track, children }: { week: number; size: number; /** Unfilled part; pass a grey on a white card. */ track?: string; children?: React.ReactNode }) {
  const { colors } = useTheme();
  const w = Math.min(TOTAL_WEEKS, Math.max(1, week));
  const now = w * 9 - 4.5;
  const mark = at(146, now);
  return (
    <RingBox size={size} center={children}>
      {TRIMESTERS.map((t) => {
        const from = t.from * 9 + 3.2;
        const to = t.to * 9 - 3.2;
        return (
          <React.Fragment key={t.tone}>
            <Path d={arc(146, from, to)} stroke={track ?? colors.ringTrack} strokeWidth={9} strokeLinecap="round" fill="none" />
            {now > from ? (
              <Path d={arc(146, from, Math.min(to, now))} stroke={colors[TONES[t.tone].mid]} strokeWidth={9} strokeLinecap="round" fill="none" />
            ) : null}
          </React.Fragment>
        );
      })}
      <Circle cx={mark.x} cy={mark.y} r={13} fill={colors.primary} stroke={colors.surface} strokeWidth={5} />
    </RingBox>
  );
}

/** A ring of equal dashes, one per item, each with its own tone (null = not filled). */
export function DashRing({ tones, size, width = 14, track, children }: { tones: (Tone | null)[]; size: number; width?: number; track?: string; children?: React.ReactNode }) {
  const { colors } = useTheme();
  const step = 360 / tones.length;
  // Round ends stick out half the line width on both sides; keep a clear gap between dashes.
  const gap = Math.min(step * 0.36, ((width / 2 + 4) / 144) * (180 / Math.PI));
  return (
    <RingBox size={size} center={children}>
      {tones.map((t, i) => (
        <Path
          key={i}
          d={arc(144, i * step + gap, (i + 1) * step - gap)}
          stroke={t ? colors[TONES[t].mid] : (track ?? colors.ringTrack)}
          strokeWidth={width}
          strokeLinecap="round"
          fill="none"
        />
      ))}
    </RingBox>
  );
}

/** A plain progress ring, 0 to 1. */
export function ProgressRing({ value, tone, size, width = 24, track, children }: { value: number; tone: Tone; size: number; width?: number; track?: string; children?: React.ReactNode }) {
  const { colors } = useTheme();
  const v = Math.max(0, Math.min(1, value));
  return (
    <RingBox size={size} center={children}>
      <Circle cx={MID} cy={MID} r={140} stroke={track ?? colors.ringTrack} strokeWidth={width} fill="none" />
      {v > 0 ? (
        <Path d={arc(140, 0, Math.min(359.9, v * 360))} stroke={colors[TONES[tone].mid]} strokeWidth={width} strokeLinecap="round" fill="none" />
      ) : null}
    </RingBox>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
