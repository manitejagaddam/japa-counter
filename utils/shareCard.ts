import * as Sharing from 'expo-sharing';
import React from 'react';
import { Platform, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export async function shareSnapshotCard(
  viewRef: React.RefObject<any>,
  fallbackTitle: string,
  fallbackMessage: string
): Promise<boolean> {
  if (Platform.OS !== 'web' && viewRef.current) {
    try {
      const uri = await captureRef(viewRef, {
        format: 'png',
        quality: 0.95,
        result: 'tmpfile',
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: fallbackTitle,
          UTI: 'public.png',
        });
        return true;
      }
    } catch {
      // Fall back to plain text Share
    }
  }
  try {
    await Share.share({
      title: fallbackTitle,
      message: fallbackMessage,
    });
    return true;
  } catch {
    return false;
  }
}
