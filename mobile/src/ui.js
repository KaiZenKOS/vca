// Shared components: text, glass card, buttons, states, charts, light beam.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { color, font } from './theme';
import { value } from './format';
import { data } from './demo';

export function T({ size = 14, tone = color.text, medium, style, children, ...rest }) {
  return (
    <Text
      {...rest}
      style={[{ color: tone, fontSize: size, lineHeight: Math.round(size * 1.4), fontFamily: medium ? font.medium : font.regular, fontVariant: ['tabular-nums'] }, style]}
    >
      {children}
    </Text>
  );
}

// Card border: selected first, then the tone.
function cardBorder(selected, tone) {
  if (selected) return color.select;
  if (tone === 'alarm') return color.alarmLine;
  if (tone === 'ab') return color.abLine;
  return color.line;
}

export function Card({ style, onPress, selected, tone, children, label }) {
  const border = cardBorder(selected, tone);
  const look = [s.card, { borderColor: border }, style];
  if (!onPress) return <View style={look}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [look, pressed && s.pressed]}>
      {children}
    </Pressable>
  );
}

export function Button({ label, onPress, primary, disabled, style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [s.button, primary ? s.primary : s.ghost, (pressed || disabled) && s.pressed, style]}
    >
      <T medium tone={primary ? color.bg : color.text} style={s.center}>{label}</T>
    </Pressable>
  );
}

export function LinkButton({ label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.link, pressed && s.pressed]}>
      <T size={13} tone={color.soft} style={s.underline}>{label}</T>
    </Pressable>
  );
}

function toneColor(tone) {
  if (tone === 'alarm') return color.alarm;
  if (tone === 'ab') return color.ab;
  return color.soft;
}

// Icon line color: like toneColor, but "ok" is white.
function iconStroke(tone) {
  if (tone === 'ok') return color.text;
  return toneColor(tone);
}

// Text color of a state label.
function pillText(tone) {
  if (tone === 'alarm') return '#fda4af';
  if (tone === 'ab') return '#cfc9ee';
  return color.text;
}

// State icons, the same paths as the web demo (ui.js): "!" alarm, antibody, tick, pulse line.
const STATE_ICONS = {
  alarm: 'M12 7v6M12 16.6v.1',
  ab: 'M11 20v-5.6L7.2 10.6M13 20v-5.6l3.8-3.8M3.7 8.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0M16.9 8.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0',
  ok: 'M7.5 12.5l3 3 6-6.5',
  check: 'M3 12.5h3.6l2-4.6 3.2 9 2.2-6.4 1.6 2H21',
};

export function StateIcon({ tone }) {
  const stroke = iconStroke(tone);
  return (
    <View style={[s.pillIcon, tone === 'alarm' && s.pillIconAlarm, tone === 'ab' && s.pillIconAb]}>
      <Svg width={14} height={14} viewBox="0 0 24 24">
        <Path d={STATE_ICONS[tone] || STATE_ICONS.check} stroke={stroke} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

// State label: a round icon and colored text, no box.
export function Pill({ label, tone }) {
  return (
    <View style={s.pill}>
      <StateIcon tone={tone} />
      <T size={13} medium tone={pillText(tone)}>{label}</T>
    </View>
  );
}

export function Avatar({ letter, big }) {
  return (
    <View style={[s.avatar, big && s.avatarBig]}>
      <T size={big ? 24 : 16}>{letter}</T>
    </View>
  );
}

export function Who({ letter, name, sub, style }) {
  return (
    <View style={[s.who, style]}>
      <Avatar letter={letter} />
      <View style={s.shrink}>
        <T size={15} medium>{name}</T>
        <T size={12} tone={color.muted}>{sub}</T>
      </View>
    </View>
  );
}

export function Fact({ label, children }) {
  return (
    <View style={s.fact}>
      <T size={12} tone={color.muted}>{label}</T>
      <T size={15}>{children}</T>
    </View>
  );
}

export function Track({ percent }) {
  return (
    <View style={s.track}>
      <View style={{ width: percent + '%', height: '100%' }}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="bar" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#3b2e8c" />
              <Stop offset="0.55" stopColor="#9270d6" />
              <Stop offset="1" stopColor="#ffffff" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" rx="4" fill="url(#bar)" />
        </Svg>
      </View>
    </View>
  );
}

export function Gauge({ label, percent }) {
  return (
    <View style={s.gauge}>
      <View style={s.spread}>
        <T size={12} tone={color.muted} style={s.shrink}>{label}</T>
        <T size={18} medium>{percent + ' %'}</T>
      </View>
      <Track percent={percent} />
    </View>
  );
}

let gradients = 0;
const useGradientId = () => useState(() => 'fill' + ++gradients)[0];

function Fade({ id }) {
  return (
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={color.text} stopOpacity="0.36" />
        <Stop offset="1" stopColor={color.text} stopOpacity="0" />
      </LinearGradient>
    </Defs>
  );
}

// Sensor curve over 48 h, with the threshold line when the signal has one.
export function Chart({ signal, series, height = 150 }) {
  const [width, setWidth] = useState(0);
  const id = useGradientId();
  const pad = 8;
  const inner = Math.max(0, width - pad);
  const x = (i) => (i * inner) / (series.length - 1);
  const y = (v) => height - pad - ((v - signal.min) / (signal.max - signal.min)) * (height - 2 * pad);
  const line = series.map((v, i) => (i ? 'L ' : 'M ') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const threshold = signal.threshold === null ? null : y(signal.threshold);
  return (
    <View style={s.chart} accessible accessibilityLabel={signal.label + ' sur 48 heures, dernière valeur ' + value(signal, series[series.length - 1])}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height}>
            <Fade id={id} />
            <Path d={line + ' L ' + inner + ' ' + height + ' L 0 ' + height + ' Z'} fill={'url(#' + id + ')'} />
            {threshold !== null && <Line x1="0" x2={width} y1={threshold} y2={threshold} stroke="rgba(255,255,255,0.3)" strokeDasharray="4 6" />}
            <Path d={line} stroke={color.text} strokeWidth="1.5" fill="none" strokeLinejoin="round" />
            <Circle cx={inner} cy={y(series[series.length - 1])} r="5" fill={color.abDeep} stroke="#fff" strokeWidth="2" />
          </Svg>
        )}
        {threshold !== null && (
          <T size={11} tone={color.muted} style={[s.thresholdLabel, { top: threshold - 20 }]}>
            {signal.thresholdLabel || 'seuil ' + value(signal, signal.threshold)}
          </T>
        )}
      </View>
      <View style={s.spread}>
        <T size={12} tone={color.muted}>− 48 h</T>
        <T size={12} tone={color.muted}>maintenant</T>
      </View>
    </View>
  );
}

// Small curve without axis. The scale never zooms under 12 % of the sensor range.
export function Spark({ signal, series, height = 36, style }) {
  const [width, setWidth] = useState(0);
  const id = useGradientId();
  let lo = Math.min(...series);
  let hi = Math.max(...series);
  const floor = (signal.max - signal.min) * 0.12;
  if (hi - lo < floor) {
    const mid = (hi + lo) / 2;
    lo = mid - floor / 2;
    hi = mid + floor / 2;
  }
  const line = series
    .map((v, i) => (i ? 'L ' : 'M ') + ((i * width) / (series.length - 1)).toFixed(1) + ' ' + (height - 3 - ((v - lo) / (hi - lo)) * (height - 8)).toFixed(1))
    .join(' ');
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[{ height }, style]}>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Fade id={id} />
          <Path d={line + ' L ' + width + ' ' + height + ' L 0 ' + height + ' Z'} fill={'url(#' + id + ')'} />
          <Path d={line} stroke={color.text} strokeWidth="1.5" fill="none" />
        </Svg>
      )}
    </View>
  );
}

// Soft light from the top. "core" adds the thin line used when a human must decide.
export function Beam({ width, core }) {
  const cx = width * (core ? 0.72 : 0.6);
  return (
    <View style={s.beam} pointerEvents="none">
      <Svg width={width} height={480}>
        <Defs>
          <RadialGradient id="beam" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#e9e4ff" stopOpacity="0.26" />
            <Stop offset="0.5" stopColor="#c9c0f0" stopOpacity="0.09" />
            <Stop offset="1" stopColor="#9270d6" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx={cx} cy="0" rx="130" ry="440" fill="url(#beam)" />
        {core && <Ellipse cx={cx} cy="0" rx="7" ry="330" fill="url(#beam)" />}
        {core && <Ellipse cx={cx} cy="0" rx="3" ry="300" fill="url(#beam)" />}
      </Svg>
    </View>
  );
}

// Color index of one dot: the 2 top rows of the peak are light, else the color goes by position.
function dotColor(j, env, u) {
  if (j < 2 && env > 0.7) return 4;
  if (u < 0.36) return 0;
  if (u < 0.58) return 1;
  if (u < 0.74) return 2;
  return 3;
}

// Decorative field of dots, the same formula as the web demo.
export function Wave({ width, height = 130 }) {
  const paths = useMemo(() => {
    const colors = ['#5fd0e8', '#9270d6', '#9e97cf', '#5852b2', '#f0edf8'];
    const d = colors.map(() => '');
    const cols = 70;
    const rows = 12;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const env = Math.exp(-Math.pow((u - 0.5) / 0.24, 2));
        if (env < 0.08) continue;
        const x = u * width + Math.sin(j * 0.5) * 6;
        const y = height * 0.8 - env * height * 0.6 - Math.sin(u * 15 + j * 0.34) * height * 0.07 * env + j * height * 0.025 * env;
        const r = (0.4 + env) * (1 - j / (rows * 2));
        const k = dotColor(j, env, u);
        d[k] += `M ${(x - r).toFixed(1)} ${y.toFixed(1)} a ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0 a ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0 Z `;
      }
    }
    return colors.map((fill, k) => ({ fill, d: d[k] }));
  }, [width, height]);
  return (
    <Svg width={width} height={height}>
      {paths.map((p) => <Path key={p.fill} d={p.d || 'M 0 0'} fill={p.fill} />)}
    </Svg>
  );
}

// Card tone of a ticket severity.
function severityTone(severity) {
  if (severity === 'alarm') return 'alarm';
  if (severity === 'prev') return 'ab';
  return '';
}

// State word of a ticket severity.
function severityLabel(severity) {
  if (severity === 'alarm') return 'Alarme';
  if (severity === 'prev') return 'Ticket préventif';
  return 'À vérifier';
}

// One site: sensor, last value, state and curve. An open ticket makes the card a button.
export function SiteCard({ site, signal, series, ticket, note, selected, onPress }) {
  const tone = ticket ? severityTone(ticket.severity) : '';
  const state = ticket ? severityLabel(ticket.severity) + ' · ' + ticket.id : note || 'Normal';
  const shown = value(signal, series[series.length - 1]);
  const name = data.sites.find((x) => x.id === site).short;
  return (
    <Card tone={tone} selected={selected} onPress={ticket ? onPress : undefined} label={name + ', ' + signal.label + ', ' + shown + ', ' + state} style={s.site}>
      <View style={s.spread}>
        <Who letter={site} name={name} sub={signal.label} style={s.shrink} />
        <T size={20} medium>{shown}</T>
      </View>
      <View style={s.state}>
        <View style={[s.dot, { backgroundColor: toneColor(tone) }]} />
        <T size={12} tone={color.soft}>{state}</T>
      </View>
      <Spark signal={signal} series={series} />
    </Card>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 24, backgroundColor: color.glass, padding: 20, gap: 12 },
  pressed: { opacity: 0.65 },
  button: { minHeight: 52, borderRadius: 99, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  primary: { backgroundColor: color.text, borderColor: color.text },
  ghost: { backgroundColor: color.glass, borderColor: color.lineStrong },
  center: { textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 8 },
  underline: { textDecorationLine: 'underline' },
  pill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 },
  pillIcon: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: '#13111c', alignItems: 'center', justifyContent: 'center' },
  pillIconAlarm: { borderColor: color.alarmLine, backgroundColor: '#1c0f14' },
  pillIconAb: { borderColor: color.abLine, backgroundColor: '#15132a' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.glass, alignItems: 'center', justifyContent: 'center' },
  avatarBig: { width: 64, height: 64, borderRadius: 32 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shrink: { flexShrink: 1 },
  fact: { gap: 4 },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  gauge: { gap: 8, alignSelf: 'stretch' },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  chart: { alignSelf: 'stretch', gap: 8 },
  thresholdLabel: { position: 'absolute', left: 0 },
  beam: { position: 'absolute', top: 0, left: 0, right: 0, height: 480, overflow: 'hidden' },
  site: { padding: 16 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
