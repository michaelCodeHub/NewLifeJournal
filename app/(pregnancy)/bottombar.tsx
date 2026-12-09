import React, { useState } from 'react';
import { View } from 'react-native';
import { SPACE } from '../../context/ThemeContext';
import PremiumGate from '../../components/PremiumGate';
import { TabBarPreview } from '../../components/profile/TabBarPreview';
import { Card, ConfirmSheet, ListRow, OptionSheet, Screen, SectionHeader, Text, useToast } from '../../components/ui';
import { DEFAULT_SLOTS, SLOT_ITEMS, slotIds, type TabBarMode } from '../../constants/tabBar';
import { useBabyMode } from '../../hooks/useBabyMode';
import { useTabBarConfig } from '../../hooks/useTabBarConfig';

const SLOT_NAMES = ['Second tab', 'Third tab'] as const;

/** The Plus gate's pitch, with examples from the journal you're in (PM-approved). */
export const GATE_COPY: Record<TabBarMode, string> = {
  pregnancy: 'Choose the two tabs between Home and Tools, like Symptoms or the kick counter, for each journal.',
  baby: 'Choose the two tabs between Home and Tools, like Growth or Health & vaccines, for each journal.',
};

/**
 * Profile → Bottom bar (QA F-05 §4). Choose the two tabs between Home and Tools
 * for the current journal. Plus only: free users see the same screen as a faded
 * sample behind "See Plus". Picking the other slot's item swaps the two; changes
 * show on the bar at once.
 */
export default function BottomBarScreen() {
  const mode: TabBarMode = useBabyMode() ? 'baby' : 'pregnancy';
  const { slots, canCustomise, setSlot, reset } = useTabBarConfig(mode);
  const toast = useToast();
  const [picking, setPicking] = useState<0 | 1 | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!canCustomise) {
    return (
      <PremiumGate
        title="Bottom bar"
        description={GATE_COPY[mode]}
        icon="swap-horizontal-outline"
        preview={mode === 'baby' ? 'tabBarBaby' : 'tabBar'}
      >
        {null}
      </PremiumGate>
    );
  }

  const save = (change: Promise<void>) =>
    change.then(
      () => toast.show('Bottom bar updated'),
      () => toast.show("Couldn't save your bottom bar. Try again.", 'error')
    );

  const ids = slotIds(slots);
  const isDefault = ids[0] === DEFAULT_SLOTS[mode][0] && ids[1] === DEFAULT_SLOTS[mode][1];

  return (
    <Screen header={{ variant: 'bar', title: 'Bottom bar' }}>
      <Text variant="callout" color="textSecondary">
        {mode === 'baby' ? 'For your baby journal' : 'For your pregnancy journal'}
      </Text>
      <TabBarPreview slots={slots} />

      <View>
        <SectionHeader title="Tabs" />
        <Card padded={false}>
          {slots.map((s, i) => (
            <ListRow
              key={SLOT_NAMES[i]}
              icon={s.icon}
              title={SLOT_NAMES[i]}
              value={s.title}
              onPress={() => setPicking(i as 0 | 1)}
              last={i === 1}
            />
          ))}
        </Card>
        <Text variant="caption" color="textMuted" style={{ marginTop: SPACE.sm }}>
          Home, Tools and Profile always stay. Anything not on the bar is in Tools.
        </Text>
      </View>

      <Card padded={false}>
        <ListRow
          icon="refresh-outline"
          title="Reset to default"
          subtitle={isDefault ? 'Already the default' : undefined}
          chevron={false}
          last
          // Nothing to reset: say so instead of asking to confirm (QA F-05).
          onPress={() => (isDefault ? toast.show('Your bottom bar is already the default', 'info') : setConfirmReset(true))}
        />
      </Card>

      <OptionSheet<string>
        visible={picking !== null}
        onClose={() => setPicking(null)}
        title={picking === null ? '' : SLOT_NAMES[picking]}
        options={SLOT_ITEMS[mode].map((i) => ({ value: i.id, label: i.title, icon: i.icon }))}
        value={picking === null ? undefined : ids[picking]}
        onSelect={(id) => {
          const slot = picking;
          setPicking(null);
          if (slot === null || id === ids[slot]) return;
          save(setSlot(slot, id));
        }}
      />

      <ConfirmSheet
        visible={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset the bottom bar?"
        body="Timeline and Community go back between Home and Tools."
        confirmLabel="Reset"
        destructive={false}
        icon="refresh-outline"
        onConfirm={async () => {
          setConfirmReset(false);
          await save(reset());
        }}
      />
    </Screen>
  );
}
