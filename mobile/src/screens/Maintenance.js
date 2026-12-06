// Maintenance screen: ticket queue and one ticket in detail.
// The technician takes the ticket, gives the measure after the work, and closes it.
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { color, font } from '../theme';
import { euro, value } from '../format';
import { data, last, siteInfo, store, toneOf } from '../demo';
import { Button, Card, Chart, Fact, Gauge, LinkButton, Pill, Spark, T, Who } from '../ui';
import { Explanation } from './Network';

function statePill(t) {
  if (t.status === 'done') return <Pill label="Résolu" tone="ok" />;
  if (t.status === 'doing') return <Pill label="En cours" tone={toneOf(t)} />;
  if (t.severity === 'prev') return <Pill label="Préventif" tone="ab" />;
  if (t.severity === 'check') return <Pill label="À vérifier" />;
  return <Pill label="Alarme" tone="alarm" />;
}

// Short line under a ticket of the queue.
function queueNote(x) {
  if (x.status === 'done') return 'Clôturé';
  if (x.lossPerHour) return 'Perte estimée ' + euro(x.lossPerHour) + ' / h';
  return 'Détecté avant la casse';
}

// Closure form. The key of this component is the ticket id, so each ticket has its own draft.
function Closure({ ticket, act, say }) {
  const rules = data.tickets[ticket.asset].measure;
  const [measure, setMeasure] = useState(rules.suggested);
  const [error, setError] = useState('');
  const close = () => {
    const result = store.close(ticket.asset, measure);
    setError(result.ok ? '' : result.error);
    if (result.ok) {
      say(result.antibody ? ticket.id + ' clôturé · anticorps ' + result.antibody + ' créé' : ticket.id + ' clôturé sans anticorps');
      act();
    }
  };
  return (
    <View style={s.stack}>
      <T size={12} tone={color.muted}>{rules.label}</T>
      <View style={s.input}>
        <TextInput
          value={measure}
          onChangeText={setMeasure}
          keyboardType="decimal-pad"
          maxLength={8}
          accessibilityLabel={rules.label}
          selectionColor={color.ab}
          style={s.field}
        />
        <T size={13} tone={color.muted}>{rules.unit}</T>
      </View>
      {error !== '' && <T size={13} tone={color.alarm} accessibilityRole="alert">{error}</T>}
      <Button primary label={ticket.rejected ? 'Clôturer sans anticorps' : 'Clôturer et créer l’anticorps'} onPress={close} />
      {ticket.rejected ? (
        <T size={13} tone={color.muted}>Proposition rejetée par le technicien, la cause reste à trouver</T>
      ) : (
        <LinkButton label="Rejeter la proposition" onPress={() => { say('Proposition rejetée. Aucun anticorps ne sera créé.'); act(() => store.reject(ticket.asset)); }} />
      )}
    </View>
  );
}

export default function Maintenance({ act, go, say, explain, explained, selected, select }) {
  const tickets = store.tickets();
  if (!tickets.length) {
    return (
      <>
        <T size={32}>Tickets</T>
        <Card style={s.empty}>
          <T size={18} medium>Aucun ticket</T>
          <T tone={color.soft} style={s.middle}>Les règles de détection surveillent les signaux. Aucun ticket ouvert.</T>
          <Button primary label="Aller au réseau" onPress={() => go('network')} />
        </Card>
      </>
    );
  }
  const t = tickets.find((x) => x.id === selected) || tickets[0];
  const open = tickets.filter((x) => x.status !== 'done').length;
  const antibody = data.tickets[t.asset].antibody;
  const created = store.antibodies().find((a) => a.id === antibody.id);
  return (
    <>
      <View style={s.head}>
        <T size={32}>Tickets</T>
        <T size={12} tone={color.muted}>{open + (open > 1 ? ' ouverts' : ' ouvert') + ' · par priorité'}</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.queue}>
        {tickets.map((x) => (
          <Card key={x.id} selected={x.id === t.id} onPress={() => select(x.id)} label={x.id + ' ' + x.signal.label} style={s.ticket}>
            <Who letter={x.site} name={x.signal.label} sub={x.id + ' · Site ' + x.site} />
            <View style={s.head}>
              <T size={22} medium>{value(x.signal, last(x.asset))}</T>
              <Spark signal={x.signal} series={store.series(x.asset)} style={s.mini} />
            </View>
            <T size={12} tone={color.muted}>{queueNote(x)}</T>
          </Card>
        ))}
      </ScrollView>
      <Card style={s.detail}>
        <View style={s.head}>
          <View style={s.shrink}>
            <T size={20} medium>{t.signal.label}</T>
            <T size={12} tone={color.muted}>{t.id + ' · ' + siteInfo(t.site).name}</T>
          </View>
          <T size={28} medium style={s.fixed}>{value(t.signal, last(t.asset))}</T>
        </View>
        {statePill(t)}
        <Chart signal={t.signal} series={store.series(t.asset)} />
        {explained[t.id] ? <Explanation id={t.id} /> : <LinkButton label="Expliquer la cause" onPress={() => explain(t.id)} />}
        {t.status === 'new' && <Button primary label="Prendre en charge" onPress={() => { say(t.id + ' pris en charge'); act(() => store.take(t.asset)); }} />}
        {t.status === 'doing' && <Closure key={t.id} ticket={t} act={act} say={say} />}
        {t.status === 'done' && (
          <View style={s.stack}>
            <Fact label="Mesure après intervention">{store.formatMeasure(t.asset, store.ticket(t.asset).measure)}</Fact>
            {!t.rejected && created && !created.shared && (
              <Button primary label={'Partager l’anticorps ' + created.id} onPress={() => { say(created.id + ' partagé avec les autres sites'); act(() => store.share(created.id)); }} />
            )}
            {!t.rejected && <Button label={created && created.shared ? 'Voir le réseau' : 'Voir la vue Manager'} onPress={() => go(created && created.shared ? 'network' : 'manager')} />}
          </View>
        )}
      </Card>
      <Card>
        <Fact label="Cause probable">{t.cause}</Fact>
        <Fact label="Preuve à l’alerte">{t.proof}</Fact>
        <Fact label="Action proposée">{t.action}</Fact>
        <Gauge label="Confiance de la détection · estimation" percent={t.confidence} />
      </Card>
      <T size={13} tone={color.muted}>Synesis n’écrit jamais dans un automate. Un humain valide et intervient</T>
    </>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 },
  shrink: { flexShrink: 1 },
  fixed: { flexShrink: 0 },
  queue: { gap: 12 },
  ticket: { width: 280, padding: 16 },
  mini: { width: 110 },
  detail: { borderRadius: 28, gap: 16 },
  stack: { gap: 12 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingHorizontal: 20, borderRadius: 16, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.bg },
  field: { flex: 1, minWidth: 0, color: color.text, fontFamily: font.medium, fontSize: 18, padding: 0 },
  empty: { alignItems: 'center', paddingVertical: 32 },
  middle: { textAlign: 'center' },
});
