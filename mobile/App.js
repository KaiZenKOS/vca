// SYNESIS mobile app: frontend only. No server, synthetic data, state in memory.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Geist_400Regular, Geist_500Medium, useFonts } from '@expo-google-fonts/geist';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { color } from './src/theme';
import { step, store } from './src/demo';
import { Beam, T } from './src/ui';
import Network from './src/screens/Network';
import Maintenance from './src/screens/Maintenance';
import Manager from './src/screens/Manager';

const TABS = [['network', 'Réseau'], ['manager', 'Manager'], ['maintenance', 'Maintenance']];

function Main() {
  const [tab, setTab] = useState('network');
  const [selected, select] = useState('');
  const [explained, setExplained] = useState({});
  const [toast, setToast] = useState('');
  const [, redraw] = useReducer((n) => n + 1, 0);
  const scroll = useRef(null);
  const window = useWindowDimensions();
  const width = Math.min(window.width, 560);
  const current = step();

  // Live feed: new measures arrive and the rules run. Losses grow while a ticket stays open.
  useEffect(() => {
    const timer = setInterval(() => { store.update(); redraw(); }, 500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [tab, current]);

  const go = useCallback((next, ticketId) => {
    if (ticketId) select(ticketId);
    setTab(next);
  }, []);

  // Change the demo state, then draw again. "restart" also clears what the screens remember.
  const act = (change, restart) => {
    if (change) change();
    if (restart) {
      select('');
      setExplained({});
      setToast('');
    }
    redraw();
  };

  const props = { act, go, say: setToast, selected, select, explained, explain: (id) => setExplained((e) => ({ ...e, [id]: true })), width: width - 40 };
  const Screen = tab === 'manager' ? Manager : tab === 'maintenance' ? Maintenance : Network;

  return (
    <View style={s.root}>
      <Beam width={window.width} core={tab === 'network' && current === 'alert'} />
      <SafeAreaView style={s.safe}>
        <View style={s.column}>
          <View style={s.header}>
            <View style={s.brand}>
              <View style={s.logo} />
              <T size={18} medium>Synesis</T>
            </View>
            <View style={s.badge}>
              <T size={11} tone={color.soft}>Données synthétiques</T>
            </View>
          </View>
          <KeyboardAvoidingView style={s.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView ref={scroll} style={s.safe} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
              <Screen {...props} />
            </ScrollView>
          </KeyboardAvoidingView>
          {toast !== '' && (
            <View style={s.toast} accessibilityLiveRegion="polite">
              <T size={13}>{toast}</T>
            </View>
          )}
          <View style={s.tabs} accessibilityRole="tablist">
            {TABS.map(([key, label]) => (
              <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} style={[s.tab, tab === key && s.tabOn]}>
                <T size={13} medium tone={tab === key ? color.bg : color.soft}>{label}</T>
              </Pressable>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

export default function App() {
  const [loaded, failed] = useFonts({ Geist_400Regular, Geist_500Medium });
  if (!loaded && !failed) return <View style={s.root} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Main />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  safe: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: color.text },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: '#0d0c12' },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  toast: { position: 'absolute', left: 20, right: 20, bottom: 84, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: color.abLine, backgroundColor: color.solid, alignItems: 'center' },
  tabs: { flexDirection: 'row', gap: 4, marginHorizontal: 16, marginVertical: 8, padding: 4, borderRadius: 99, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: '#0d0c12' },
  tab: { flex: 1, minHeight: 48, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: color.text },
});
