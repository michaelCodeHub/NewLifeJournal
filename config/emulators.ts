/**
 * Local emulator ports for EXPO_PUBLIC_USE_EMULATOR=1 (QA F-18). The defaults
 * match firebase.json. Override one with EXPO_PUBLIC_EMULATOR_<NAME>_PORT to run
 * a second set of emulators next to another person's (e.g. QA's) on the same machine.
 */
export const EMULATOR_DEFAULT_PORTS = { auth: 9099, firestore: 8080, storage: 9199, functions: 5001 } as const;
export type EmulatorName = keyof typeof EMULATOR_DEFAULT_PORTS;

const asPort = (raw: string | undefined) => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : undefined;
};

/** Each port from its override when that's a valid port, else the default. */
export function emulatorPorts(overrides: Partial<Record<EmulatorName, string | undefined>>): Record<EmulatorName, number> {
  const out = { ...EMULATOR_DEFAULT_PORTS } as Record<EmulatorName, number>;
  for (const name of Object.keys(out) as EmulatorName[]) out[name] = asPort(overrides[name]) ?? out[name];
  return out;
}
