import { NativeTabs } from 'expo-router/native-tabs';

import { useSocial } from '@/lib/social';

// Same five tabs, in the same order, as the web app.
export default function TabLayout() {
  const { pendingCount } = useSocial();

  return (
    <NativeTabs tintColor="#1c1917">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Pantry</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="basket.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="recipes">
        <NativeTabs.Trigger.Label>Cook</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="fork.knife" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="add">
        <NativeTabs.Trigger.Label>Add</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="plus.circle.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="friends">
        <NativeTabs.Trigger.Label>Friends</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2.fill" />
        {/* Invites and item requests waiting on you. A badge with no text isn't shown,
            which hides it reliably at zero (`hidden` alone still showed "0"). */}
        <NativeTabs.Trigger.Badge hidden={pendingCount === 0}>
          {pendingCount > 0 ? String(pendingCount) : undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle.fill" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
