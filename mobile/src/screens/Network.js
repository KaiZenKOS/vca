// Network screen: the 4-step story (nominal, alert, antibody, protected).
import { StyleSheet, View } from 'react-native';
import { color } from '../theme';
import { euro, value } from '../format';
import { data, openTicket, step, store, toneOf } from '../demo';
import { Avatar, Button, Card, Chart, Gauge, LinkButton, Pill, SiteCard, T, Wave } from '../ui';

function Site({ site, asset, note, selected, go }) {
  const t = openTicket(site);
  const id = t ? t.asset : asset;
  return <SiteCard site={site} signal={data.signals[id]} series={store.series(id)} ticket={t} note={note} selected={selected} onPress={() => go('maintenance', t.id)} />;
}

function Nominal({ act, go, width }) {
  const losses = store.losses();
  const others = [['IM-03', 'Gel du silo (site C)'], ['C-12', 'Fuite d’air (site C)'], ['PH-07', 'Électrode pH fissurée (site C)']].filter(([a]) => !store.isDrifting(a));
  return (
    <>
      <View>
        <T size={52} style={s.hero}>Immunité</T>
        <T size={52} tone={color.title} style={s.hero}>industrielle</T>
      </View>
      <T size={20} tone={color.soft}>Une usine apprend. Toutes sont immunisées</T>
      <Wave width={width} />
      <View style={s.list}>
        <Site site="A" asset="P-104" go={go} />
        <Site site="B" asset="P-220" go={go} />
        <Site site="C" asset="C-12" go={go} />
      </View>
      <Button primary label={store.isDrifting('P-104') ? 'Dérive en cours…' : 'Rejouer un incident'} disabled={store.isDrifting('P-104')} onPress={() => act(() => store.inject('P-104'))} />
      <Button label="Voir la maintenance" onPress={() => go('maintenance')} />
      <View>
        <T size={40} medium>{euro(losses.total)}</T>
        <T size={12} tone={color.muted}>{'Pertes sur le réseau · 30 jours' + (losses.rate ? ' · + ' + euro(losses.rate) + ' / h' : '')}</T>
      </View>
      {others.length > 0 && (
        <View style={s.list}>
          <T size={13} tone={color.muted}>Autres incidents</T>
          {others.map(([asset, label]) => <Button key={asset} label={label} onPress={() => act(() => store.inject(asset))} />)}
        </View>
      )}
    </>
  );
}

function Alert({ go, explain, explained }) {
  const t = store.ticket('P-104');
  const series = store.series('P-104');
  return (
    <>
      <Pill label="Alarme · Site A" tone="alarm" />
      <T size={32} style={s.headline}>La pompe P-104 dérive depuis 48 h</T>
      <T size={15} tone={color.soft}>{'Cause probable : ' + t.cause.toLowerCase() + ' · ticket ' + t.id}</T>
      <Card style={s.asset} tone={toneOf(t)}>
        <Avatar letter="A" big />
        <T size={18} medium>{t.signal.label}</T>
        <View style={s.centered}>
          <T size={40} medium>{value(t.signal, series[series.length - 1])}</T>
          <T size={12} tone={color.muted}>{'+' + value(t.signal, series[series.length - 1] - series[0]) + ' sur 48 h'}</T>
        </View>
        <Chart signal={t.signal} series={series} />
        <Gauge label="Confiance de la détection · estimation" percent={t.confidence} />
      </Card>
      <Button primary label="Ouvrir le ticket" onPress={() => go('maintenance', t.id)} />
      {explained[t.id] ? <Explanation id={t.id} /> : <LinkButton label="Expliquer la cause" onPress={() => explain(t.id)} />}
    </>
  );
}

// The app has no server: it shows the pre-written text and says so.
export function Explanation({ id }) {
  return (
    <View style={s.explain}>
      <T size={15}>{data.fallbackExplanations[id] || 'Explication indisponible.'}</T>
      <T size={12} tone={color.muted}>Agent Diagnostic · explication de la règle</T>
    </View>
  );
}

// Title of the antibody step: before the share, site B watching, protected, then failure avoided.
function antibodyTitle(shared, t, done) {
  if (!shared) return 'La solution du site A est prête à partir';
  if (!t) return 'Le site B surveille P-220 avec la règle du site A';
  if (done) return 'Le site B a évité la panne';
  return 'Le site B est protégé avant la panne';
}

function Antibody({ act, go, shared }) {
  const ab = store.antibodies().find((a) => a.id === 'AB-017');
  const t = store.ticket('P-220');
  const done = t && t.status === 'done';
  const title = antibodyTitle(shared, t, done);
  const rule = [['Si', ab.signal], ['Alors', data.tickets['P-104'].cause], ['Action validée', ab.action], ['Résultat mesuré', ab.result]];
  return (
    <>
      <View style={s.centered}>
        <T size={34} tone={color.title} style={s.middle}>Anticorps AB-017</T>
        <T size={20} style={s.middle}>{title}</T>
      </View>
      <Card style={s.rule}>
        {rule.map(([label, text]) => (
          <View key={label}>
            <T size={12} tone={color.muted}>{label}</T>
            <T size={15}>{text}</T>
          </View>
        ))}
      </Card>
      {!shared && <Button primary label="Partager avec les sites B et C" onPress={() => act(() => store.share('AB-017'))} />}
      <Site site="A" asset="P-104" note="Réparée · source de l’anticorps" go={go} />
      <Site site="B" asset="P-220" note={shared ? 'Anticorps reçu' : 'Anticorps pas encore reçu'} selected={shared} go={go} />
      {shared && t && <Button primary label={done ? 'Voir le résultat' : 'Voir le ticket préventif'} onPress={() => (done ? go('manager') : go('maintenance', t.id))} />}
      {shared && <LinkButton label="Recommencer" onPress={() => act(() => store.reset(), true)} />}
      <T size={13} tone={color.muted} style={s.middle}>{(shared ? 'Partagé avec les sites B et C. ' : '') + 'Seule la règle circule, les mesures brutes restent sur chaque site'}</T>
    </>
  );
}

function Rejected({ act }) {
  return (
    <>
      <T size={32} style={s.headline}>Aucun anticorps</T>
      <T size={15} tone={color.soft}>Le technicien a rejeté la proposition. Synesis ne partage pas une règle qu’un humain n’a pas validée.</T>
      <Button primary label="Recommencer" onPress={() => act(() => store.reset(), true)} />
    </>
  );
}

export default function Network(props) {
  const current = step();
  if (current === 'nominal') return <Nominal {...props} />;
  if (current === 'alert') return <Alert {...props} />;
  if (current === 'rejected') return <Rejected {...props} />;
  return <Antibody {...props} shared={current === 'protected'} />;
}

const s = StyleSheet.create({
  hero: { letterSpacing: -1.5, lineHeight: 56 },
  headline: { letterSpacing: -0.5, lineHeight: 38 },
  list: { gap: 8 },
  asset: { alignItems: 'center', borderRadius: 28 },
  centered: { alignItems: 'center', gap: 4 },
  middle: { textAlign: 'center' },
  rule: { backgroundColor: color.solid, gap: 16 },
  explain: { gap: 8 },
});
