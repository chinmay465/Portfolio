import { StyleSheet } from 'react-native';

export const colors = {
  bg: '#F7F4EE',
  card: '#FFFFFF',
  ink: '#1D1B18',
  muted: '#5C5750',
  line: '#E3DDD2',
  accent: '#8A3B12',
  accentSoft: '#F6E6DA',
  good: '#1F6B45',
  warn: '#8A5A00',
  warnSoft: '#FBF0D9',
};

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: 16 },
  h2: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 18, marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 23, color: colors.ink },
  muted: { fontSize: 13, lineHeight: 19, color: colors.muted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 13, color: colors.ink },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  button: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
  buttonGhost: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.accent, alignItems: 'center' },
  buttonGhostText: { color: colors.accent, fontWeight: '600', fontSize: 15 },
  input: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.ink },
  empty: { padding: 24, alignItems: 'center', gap: 12 },
});
