import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useBaby } from '../../context/BabyContext';
import { usePregnancy } from '../../context/PregnancyContext';
import { ConfirmSheet, useToast } from '../ui';
import { linkedBabies, undoArrivalBody } from '../../lib/arrival';
import type { Pregnancy } from '../../types';

/**
 * Confirm "Undo 'Baby has arrived'" (QA F-01), shared by pregnancy-mode and
 * baby-mode You. Reopens the pregnancy and unlinks its babies (kept, never
 * deleted), then shows the pregnancy journal — switching modes when it was
 * opened from baby mode.
 */
export function UndoArrivalSheet({
  pregnancy,
  visible,
  onClose,
  switchToPregnancy = false,
}: {
  pregnancy: Pick<Pregnancy, 'id' | 'transitionedToBabyId'> | null | undefined;
  visible: boolean;
  onClose: () => void;
  /** Opened from baby mode: switch to pregnancy mode and its Home afterwards. */
  switchToPregnancy?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const { setCurrentMode } = useAuth();
  const { babies } = useBaby();
  const { undoBabyArrived } = usePregnancy();
  const linked = pregnancy ? linkedBabies(pregnancy, babies) : [];

  return (
    <ConfirmSheet
      visible={visible && !!pregnancy}
      onClose={onClose}
      title="Undo “Baby has arrived”?"
      body={undoArrivalBody(linked.map((b) => b.name))}
      confirmLabel="Undo"
      icon="arrow-undo-outline"
      onConfirm={async () => {
        if (!pregnancy) return;
        try {
          await undoBabyArrived(
            pregnancy.id,
            linked.map((b) => b.id)
          );
          if (switchToPregnancy) {
            await setCurrentMode('pregnancy');
            router.replace('/(pregnancy)/(tabs)/home');
          }
          toast.show('Pregnancy is active again');
        } catch {
          toast.show("Couldn't undo that. Try again.", 'error');
        }
      }}
    />
  );
}
