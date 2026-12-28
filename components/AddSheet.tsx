import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import type { TabBarMode } from '../constants/tabBar';
import { usePregnancy } from '../context/PregnancyContext';
import { ENTRY_TONE } from '../lib/homeFeed';
import { BABY_LOOK } from '../lib/baby';
import { useLogSheets } from './baby/useLogSheets';
import { MilestoneSheet } from './MilestoneSheet';
import { PastelTile, Sheet, SHEET_CLOSE_MS, Text, TileGrid, type Tone } from './ui';
import type { IconName } from './ui/Icon';

interface AddItem {
  label: string;
  icon: IconName;
  tone: Tone;
  open: () => void;
}

interface AddSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Pregnancy weeks from which the kick counter and contraction timer are offered. */
export const KICKS_FROM_WEEK = 20;
export const CONTRACTIONS_FROM_WEEK = 28;

/** "Add to your journal": everything you can log in this mode, one tap from any tab. */
export function AddSheet({ mode, ...props }: AddSheetProps & { mode: TabBarMode }) {
  return mode === 'baby' ? <BabyAddSheet {...props} /> : <PregnancyAddSheet {...props} />;
}

function PregnancyAddSheet(props: AddSheetProps) {
  const router = useRouter();
  const { isCompleted, getCurrentWeek } = usePregnancy();
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const add = (path: '/(pregnancy)/symptoms' | '/(pregnancy)/visits') => () => router.push({ pathname: path, params: { add: '1' } });
  const ask: AddItem = { label: 'Question', icon: 'sparkles-outline', tone: 'rose', open: () => router.navigate('/(pregnancy)/(tabs)/chat') };
  // Pregnancy logging ends at the birth (Priya, v1); the baby's journal takes over.
  const week = getCurrentWeek();
  // Stage-aware, like Home's old shortcuts: kicks from week 20 (PRD F13), contractions from week 28.
  const items: AddItem[] = isCompleted
    ? [ask]
    : [
        { label: 'Symptom', icon: 'thermometer-outline', tone: ENTRY_TONE.symptom, open: add('/(pregnancy)/symptoms') },
        { label: 'Visit', icon: 'medkit-outline', tone: ENTRY_TONE.visit, open: add('/(pregnancy)/visits') },
        ...(week >= KICKS_FROM_WEEK
          ? [{ label: 'Kicks', icon: 'footsteps-outline', tone: 'rose', open: () => router.push('/(pregnancy)/kickcounter') } as AddItem]
          : []),
        ...(week >= CONTRACTIONS_FROM_WEEK
          ? [{ label: 'Contraction', icon: 'timer-outline', tone: 'plum', open: () => router.push('/(pregnancy)/contractiontimer') } as AddItem]
          : []),
        { label: 'Milestone', icon: 'star-outline', tone: ENTRY_TONE.milestone, open: () => setMilestoneOpen(true) },
        { ...ask, tone: 'green' },
      ];
  return (
    <>
      <AddTiles
        {...props}
        subtitle={isCompleted ? 'Your pregnancy journal is complete. New entries go in the baby journal.' : `Week ${week}`}
        items={items}
      />
      <MilestoneSheet visible={milestoneOpen} onClose={() => setMilestoneOpen(false)} />
    </>
  );
}

function BabyAddSheet(props: AddSheetProps) {
  const router = useRouter();
  const { open, sheets } = useLogSheets();
  const items: AddItem[] = [
    { label: 'Feed', ...BABY_LOOK.feeding, open: () => open({ kind: 'feeding' }) },
    { label: 'Diaper', ...BABY_LOOK.diaper, open: () => open({ kind: 'diaper' }) },
    { label: 'Sleep', ...BABY_LOOK.sleep, open: () => open({ kind: 'sleep' }) },
    { label: 'Growth', ...BABY_LOOK.growth, open: () => open({ kind: 'growth' }) },
    { label: 'Health', ...BABY_LOOK.health, open: () => open({ kind: 'health' }) },
    { label: 'Question', icon: 'sparkles-outline', tone: 'gold', open: () => router.navigate('/baby/(tabs)/chat') },
  ];
  return (
    <>
      <AddTiles {...props} items={items} />
      {sheets}
    </>
  );
}

function AddTiles({ visible, onClose, subtitle, items }: AddSheetProps & { subtitle?: string; items: AddItem[] }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Add to your journal">
      {subtitle ? (
        <Text variant="callout" color="textSecondary">
          {subtitle}
        </Text>
      ) : null}
      <TileGrid>
        {items.map((i) => (
          <PastelTile
            key={i.label}
            icon={i.icon}
            tone={i.tone}
            label={i.label}
            onPress={() => {
              onClose();
              // The next screen or sheet opens once this one has closed.
              setTimeout(i.open, SHEET_CLOSE_MS);
            }}
          />
        ))}
      </TileGrid>
    </Sheet>
  );
}
