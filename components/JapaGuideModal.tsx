import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemePalette } from '@/hooks/useThemePalette';
import { addLocalDays, formatLocalDate, getOfflinePanchangInfo, parseLocalDate } from '@/utils/date';

interface JapaGuideModalProps {
  visible: boolean;
  onClose: () => void;
}

type GuideTab = 'rules' | 'howto' | 'panchang' | 'privacy';

export function JapaGuideModal({ visible, onClose }: JapaGuideModalProps) {
  const palette = useThemePalette();
  const [tab, setTab] = useState<GuideTab>('rules');

  const todayPanchang = useMemo(() => getOfflinePanchangInfo(new Date()), []);

  const upcomingSacredDays = useMemo(() => {
    const todayStr = formatLocalDate();
    const list: { date: string; paksha: string; tithi: string; event: string; emoji: string }[] = [];
    for (let i = 0; i < 32 && list.length < 6; i++) {
      const dStr = addLocalDays(todayStr, i);
      const dt = parseLocalDate(dStr);
      const info = getOfflinePanchangInfo(dt);
      if (info.specialEvent) {
        list.push({
          date: dStr,
          paksha: info.paksha,
          tithi: info.tithiName,
          event: info.specialEvent,
          emoji: info.moonEmoji,
        });
      }
    }
    return list;
  }, []);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: palette.border }]}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Japa Handbook & Panchang</Text>
          <Pressable hitSlop={8} onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={palette.text} />
          </Pressable>
        </View>

        <View
          style={[
            styles.tabTrack,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
          ]}>
          {(
            [
              { id: 'rules', label: 'Mala Rules' },
              { id: 'howto', label: 'How To' },
              { id: 'panchang', label: 'Panchang' },
              { id: 'privacy', label: 'Privacy & Log' },
            ] as { id: GuideTab; label: string }[]
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={[styles.tabBtn, active && { backgroundColor: palette.accent }]}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.tabText, { color: active ? '#FFFFFF' : palette.textSecondary }]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {tab === 'rules' ? (
            <>
              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>108 Beads & The Sumeru Bead</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  Traditional malas contain 108 counting beads plus 1 larger Guru / Sumeru bead at the top (rendered as the glowing bead at 12 o&apos;clock). Never cross over the Sumeru bead: after finishing bead 108, turn the mala around and begin the next round in reverse.
                </Text>
              </View>

              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>Posture, Breath & Finger Guidance</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  • Sit comfortably with a straight spine (Padmasana, Sukhasana, or seated upright).\n• Hold your physical mala with the thumb and middle/ring finger, keeping the index finger gently tucked.\n• Practice during Brahma Muhurta (~4:00 AM–6:00 AM) or Sandhya dusk hours for deep calm.\n• Use Night Dimming + Pocket Lock Mode with gentle haptics when chanting with closed eyes.
                </Text>
              </View>

              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>Types of Japa</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  • Vaikhari: Aloud with clear pronunciation (ideal for beginners or learning shlokas).\n• Upamshu: Soft whisper moving only the lips.\n• Manasika: Silent mental repetition with awareness — considered deeply absorbing.
                </Text>
              </View>
            </>
          ) : null}

          {tab === 'howto' ? (
            <>
              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>Counting & Controls</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  • Tap Pad: Tap anywhere in the lower ring pad to advance beads. Enable Swipe-to-Count or Hold-to-Repeat in Display Settings.\n• Hardware Keys: Android builds support Volume/Bluetooth keys and optional Proximity Wave counting even inside Pocket Lock Mode (hold 1.2s to unlock).\n• Precision Adjust: Use the bottom dock for Undo, Redo, -1, +Step Size, and Reset Mala, or tap the Total KPI to jump to any bead or add offline malas.
                </Text>
              </View>

              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>Sankalpa, Anushthan & Sessions</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  • Create vows (11, 21, 40, 41, or 108 days) inside Create / Edit Mantra and track your day-by-day checklist in Stats.\n• Tap Finish at the top of the counting pad to log session duration, mood, and reflection notes into your local journal.
                </Text>
              </View>

              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>Late-Night Rollover & Permissions</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  • Day Rollover Hour in Settings lets night/early-morning sessions before 3–5 AM count toward your previous sadhana day.\n• Notifications are used strictly for your optional local daily/weekly mantra reminders; Biometrics lock is optional local device auth only.
                </Text>
              </View>
            </>
          ) : null}

          {tab === 'panchang' ? (
            <>
              <View style={[styles.card, { backgroundColor: `${palette.accent}12`, borderColor: `${palette.accent}40` }]}>
                <View style={styles.panchangHeroRow}>
                  <Text style={styles.panchangEmoji}>{todayPanchang.moonEmoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: palette.accent }]}>
                      {todayPanchang.paksha} {todayPanchang.tithiName}
                    </Text>
                    <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                      {todayPanchang.specialEvent
                        ? `Sacred Day: ${todayPanchang.specialEvent} — auspicious for deeper mantra sadhana.`
                        : 'Computed 100% offline from lunar phase ephemeris.'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>Upcoming Sacred Lunar Days</Text>
                {upcomingSacredDays.map((item) => (
                  <View key={item.date} style={[styles.sacredRow, { borderBottomColor: palette.border }]}>
                    <Text style={[styles.sacredDate, { color: palette.text }]}>
                      {item.emoji} {item.date}
                    </Text>
                    <Text style={[styles.sacredEvent, { color: palette.accent }]}>
                      {item.paksha} {item.event}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {tab === 'privacy' ? (
            <>
              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>Zero-Cloud Privacy Policy</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  • 100% Local Storage: All counters, 108 Namavali lines, session notes, streaks, and backups stay strictly on your device.\n• Zero Analytics or Ads: No account login, no cloud servers, no SDK telemetry, and no ad networks.\n• Your Backups: Export JSON, CSV, or PDF Practice Reports anytime to keep or move your practice safely.
                </Text>
              </View>

              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>What&apos;s New (v1.0.0 — Full Suite)</Text>
                <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
                  • Offline Mantra Library with 26 built-in mantras, shlokas & 6 full 108 Ashtottara Namavali sets across 9 Indic scripts.\n• Tanpura & Om drone playback, guided pacing chimes, interval mindfulness bell, silent-mode bypass, and volume controls.\n• Anushthan vows, session mood journal, bar/line analytics, time-of-day rhythm, streak freeze days, and offline Lunar Panchang.
                </Text>
              </View>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  closeBtn: { padding: 4 },
  tabTrack: {
    flexDirection: 'row',
    margin: 14,
    marginBottom: 4,
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabText: { fontSize: 12, fontWeight: '700' },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  cardTitle: { fontSize: 15.5, fontWeight: '700' },
  cardBody: { fontSize: 13.5, lineHeight: 20 },
  panchangHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  panchangEmoji: { fontSize: 32 },
  sacredRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sacredDate: { fontSize: 13.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sacredEvent: { fontSize: 13, fontWeight: '700' },
});
