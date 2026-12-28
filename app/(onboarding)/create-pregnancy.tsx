import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { doc, updateDoc } from 'firebase/firestore';
import { usePregnancy } from '../../context/PregnancyContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../config/firebase';
import { SPACE, useTheme } from '../../context/ThemeContext';
import { Button, Card, Calendar, stageTone, Text, TextField, TONES, useToast } from '../../components/ui';
import { SetupScreen } from '../../components/onboarding/SetupScreen';
import { getPregnancyGrowthImage } from '../../constants/pregnancyGrowthImages';
import { calculatePregnancyWeek } from '../../services/firebase/pregnancyService';
import { trimesterLabel } from '../../lib/journal';
import { trackEvent } from '../../services/monitoring/analytics';

const inDays = (n: number) => new Date(Date.now() + n * 86400000);

export default function CreatePregnancyScreen() {
  const router = useRouter();
  const toast = useToast();
  const { createPregnancy } = usePregnancy();
  const { user, userProfile, refreshUserProfile } = useAuth();

  const [motherName, setMotherName] = useState(user?.displayName ?? '');
  const [dueDate, setDueDate] = useState(() => inDays(180));
  const [babyName, setBabyName] = useState('');
  const [hospital, setHospital] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [doctorPhone, setDoctorPhone] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  // Step 1 is "What are you tracking?" (choose-mode).
  const [step, setStep] = useState<2 | 3>(2);
  const { colors } = useTheme();

  const week = calculatePregnancyWeek(dueDate);
  const daysToGo = Math.max(0, Math.ceil((dueDate.getTime() - Date.now()) / 86400000));

  const submit = async () => {
    setSaving(true);
    try {
      await createPregnancy({
        motherName: motherName.trim(),
        dueDate,
        babyName: babyName.trim() || undefined,
        hospital: hospital.trim() || undefined,
        doctorName: doctorName.trim() || undefined,
        doctorPhone: doctorPhone.trim() || undefined,
      });
      if (!userProfile?.currentMode) trackEvent('onboarding_completed', { source: 'pregnancy' });
      if (user) {
        await updateDoc(doc(db, 'users', user.uid), { currentMode: 'pregnancy' });
        await refreshUserProfile();
      }
      router.replace('/(pregnancy)/(tabs)/home');
    } catch (e: any) {
      toast.show(e?.message || 'Could not create your profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const next = () => {
    if (!motherName.trim()) {
      setNameError('Tell us what to call you');
      return;
    }
    setStep(3);
  };

  if (step === 2) {
    return (
      <SetupScreen
        key="due"
        step={2}
        title="When is your baby due?"
        body="We work out your week from this date."
        onBack={router.canGoBack() ? () => router.back() : undefined}
        footer={<Button title="Continue" size="lg" fullWidth onPress={next} />}
      >
        <TextField
          label="Your name"
          placeholder="e.g. Maya"
          autoCapitalize="words"
          value={motherName}
          onChangeText={(t) => {
            setMotherName(t);
            setNameError(undefined);
          }}
          error={nameError}
        />
        <Card>
          <Calendar value={dueDate} onChange={setDueDate} minimumDate={new Date()} maximumDate={inDays(300)} />
        </Card>
        <Card tone="tinted" tint={TONES[stageTone(week)].bg} style={styles.week} accessible accessibilityLiveRegion="polite">
          <Image source={getPregnancyGrowthImage(week)} style={[styles.weekArt, { borderColor: colors.surface }]} accessible={false} />
          <View style={{ flex: 1 }}>
            <Text variant="title2">{`That's week ${week}`}</Text>
            <Text variant="footnote" color="textSecondary">
              {`${trimesterLabel(week)}, ${daysToGo} ${daysToGo === 1 ? 'day' : 'days'} to go`}
            </Text>
          </View>
        </Card>
      </SetupScreen>
    );
  }

  return (
    <SetupScreen
      key="details"
      step={3}
      title="A little more, if you like"
      body="This fills in your reports and call buttons. You can add it later."
      onBack={() => setStep(2)}
      footer={<Button title="Start my journal" size="lg" fullWidth loading={saving} onPress={submit} />}
    >
      <TextField label="Baby's name" optional placeholder="If you've picked one" value={babyName} onChangeText={setBabyName} />
      <TextField label="Hospital or clinic" optional icon="business-outline" value={hospital} onChangeText={setHospital} />
      <TextField label="Doctor or midwife" optional icon="person-outline" value={doctorName} onChangeText={setDoctorName} />
      <TextField
        label="Their phone"
        optional
        icon="call-outline"
        keyboardType="phone-pad"
        value={doctorPhone}
        onChangeText={setDoctorPhone}
      />
    </SetupScreen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, padding: SPACE.md },
  weekArt: { width: 72, height: 72, borderRadius: 36, borderWidth: 3 },
});
