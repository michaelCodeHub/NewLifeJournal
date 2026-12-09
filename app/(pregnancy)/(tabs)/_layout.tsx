import { Tabs } from 'expo-router';
import TabBar from '../../../components/TabBar';
import { tabTransition } from '../../../constants/navigation';
import { useTheme } from '../../../context/ThemeContext';

/**
 * Every tab route is registered here; the bar draws Home · two chosen slots · Tools ·
 * Profile (QA F-05, components/TabBar.tsx). Unpinned tabs and Ask stay reachable
 * (Tools → Views, the ✨ button, links). Never hide a tab with `href: null`.
 */
export default function PregnancyTabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} mode="pregnancy" />}
      // Back (Ask's back button, Android back) returns to the tab you came from.
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        ...tabTransition(),
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="timeline" options={{ title: 'Timeline' }} />
      <Tabs.Screen name="community" options={{ title: 'Community' }} />
      <Tabs.Screen name="tools" options={{ title: 'Tools' }} />
      <Tabs.Screen name="chat" options={{ title: 'Ask' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
