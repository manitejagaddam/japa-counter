export async function isBiometricOrPinAvailable(): Promise<boolean> {
  return false;
}

export async function promptBiometricUnlock(_promptMessage: string): Promise<boolean> {
  return true;
}
