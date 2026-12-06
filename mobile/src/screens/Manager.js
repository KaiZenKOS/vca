// Manager screen: losses, sites, antibodies received and sent, search and detail.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { color, font } from '../theme';
import { euro } from '../format';
import { data, openTicket, store, toneOf } from '../demo';
import { Button, Card, Fact, LinkButton, Pill, T, Track, Who } from '../ui';

// Remove accents and case, so "capteur" finds "Capteur".
const norm = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const siteList = (ids) => (ids.length ? (ids.length > 1 ? 'Sites ' : 'Site ') + ids.join(' et ') : 'pas encore partagé');

export default function Manager({ act, say }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const losses = store.losses();
  const antibodies = store.antibodies();
  const words = norm(query).split(/\s+/).filter(Boolean);
  const found = antibodies.filter((a) => {
    const text = norm([a.id, 'site ' + a.origin, a.title, a.signal, a.action, a.result].join(' '));
    return words.every((w) => text.includes(w));
  });
  const current = found.find((a) => a.id === selected) || found[0];
  const types = [['Fuite d’air comprimé', 'air'], ['Vibration anormale', 'vibration'], ['Capteur abîmé', 'sensor'], ['Rebuts qualité', 'quality']];
  const max = Math.max(...types.map(([, k]) => losses.byType[k]));
  return (
    <>
      <View>
        <T size={22} tone={color.soft}>Santé du réseau</T>
        <T size={52} medium style={s.big}>{euro(losses.avoided)}</T>
        <T tone={color.soft}>de pertes évitées en 30 jours · simulé</T>
      </View>
      <Card style={s.gap16}>
        <View>
          <T size={15} medium>Pertes subies par type de dérive · simulé</T>
          <T size={24} medium>{euro(losses.total)}</T>
        </View>
        {types.map(([label, key]) => (
          <View key={key} style={s.gap8}>
            <View style={s.spread}>
              <T size={13} tone={color.soft}>{label}</T>
              <T size={14} medium>{euro(losses.byType[key])}</T>
            </View>
            <Track percent={(losses.byType[key] / max) * 100} />
          </View>
        ))}
      </Card>
      {data.sites.map((site) => {
        const t = openTicket(site.id);
        const tone = toneOf(t);
        const label = !t ? 'Normal' : tone === 'alarm' ? 'Alarme ' + t.signal.label.split(' ').pop() : tone === 'ab' ? 'Préventif ' + t.signal.label.split(' ').pop() : 'À vérifier';
        const counts = [
          ['Tickets', store.tickets().filter((x) => x.site === site.id && x.status !== 'done').length],
          ['Reçus', antibodies.filter((a) => a.sharedTo.includes(site.id)).length],
          ['Envoyés', antibodies.filter((a) => a.origin === site.id && a.shared).length],
        ];
        return (
          <Card key={site.id} tone={tone}>
            <Who letter={site.id} name={site.short} sub={site.name.split(' · ')[1]} />
            <Pill label={label} tone={tone} />
            <View style={s.spread}>
              {counts.map(([name, n]) => (
                <View key={name} style={s.count}>
                  <T size={12} tone={color.muted}>{name}</T>
                  <T size={20} medium>{n}</T>
                </View>
              ))}
            </View>
          </Card>
        );
      })}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Trouver : pompe, fuite, site B…"
        placeholderTextColor={color.muted}
        accessibilityLabel="Rechercher dans les anticorps"
        autoCorrect={false}
        selectionColor={color.ab}
        style={s.search}
      />
      {found.map((a) => (
        <Card key={a.id} selected={current && a.id === current.id} onPress={() => setSelected(a.id)} label={a.id + ' ' + a.title} style={s.item}>
          <Who letter={a.id.slice(-2)} name={a.title} sub={a.id + ' · site ' + a.origin + (a.isNew ? ' · nouveau' : '') + (a.shared ? '' : ' · à partager')} style={s.shrink} />
        </Card>
      ))}
      {!found.length && <T tone={color.soft}>Aucun anticorps ne correspond. Essayez « vibration » ou « pH ».</T>}
      {current && (
        <Card style={s.gap16}>
          <T size={12} tone={color.muted}>{current.id + ' · origine site ' + current.origin + ' · validé par ' + current.validatedBy}</T>
          <T size={18} medium>{current.title}</T>
          <Fact label="Signal">{current.signal}</Fact>
          <Fact label="Action validée">{current.action}</Fact>
          <Fact label="Résultat mesuré · simulé">{current.result}</Fact>
          <Fact label="Diffusé à">{siteList(current.sharedTo)}</Fact>
          {!current.shared && <Button primary label="Partager l’anticorps" onPress={() => { say(current.id + ' partagé avec les autres sites'); act(() => store.share(current.id)); }} />}
          <T size={12} tone={color.muted}>Seule la règle quitte le site d’origine, les mesures brutes restent sur place</T>
        </Card>
      )}
      <LinkButton label="Réinitialiser la démo" onPress={() => { setQuery(''); setSelected(''); act(() => store.reset(), true); }} />
    </>
  );
}

const s = StyleSheet.create({
  big: { letterSpacing: -1.5, lineHeight: 62 },
  gap16: { gap: 16 },
  gap8: { gap: 8 },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  count: { flex: 1 },
  search: { height: 52, paddingHorizontal: 20, borderRadius: 16, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.glass, color: color.text, fontFamily: font.regular, fontSize: 14 },
  item: { padding: 16 },
  shrink: { flexShrink: 1 },
});
