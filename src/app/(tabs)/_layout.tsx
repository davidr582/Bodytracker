import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { colors } from '@/theme/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
const tabs: { name: string; title: string; icon: IconName; activeIcon: IconName }[] = [
  { name: 'index', title: 'Heute', icon: 'home-outline', activeIcon: 'home' },
  { name: 'history', title: 'Verlauf', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
  { name: 'progress', title: 'Progress', icon: 'images-outline', activeIcon: 'images' },
  { name: 'goal', title: 'Ziel', icon: 'flag-outline', activeIcon: 'flag' },
  { name: 'profile', title: 'Profil', icon: 'person-outline', activeIcon: 'person' },
];

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      sceneStyle: { backgroundColor: colors.background },
    }}>
      {tabs.map(({ name, title, icon, activeIcon }) => (
        <Tabs.Screen key={name} name={name} options={{
          title,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? activeIcon : icon} size={size} color={color} />
          ),
        }} />
      ))}
    </Tabs>
  );
}
