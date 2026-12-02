import { Tabs } from 'expo-router';
import React from 'react';
import { FloatingDockTabBar } from '@/components/FloatingDockTabBar';
import { useTranslation } from '@/hooks/useTranslation';

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      tabBar={(props) => <FloatingDockTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tab_counters'),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t('tab_stats'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tab_settings'),
        }}
      />
    </Tabs>
  );
}
