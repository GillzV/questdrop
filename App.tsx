import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { StoreProvider, useStore } from './src/store';
import { MapScreen } from './src/MapScreen';
import { ProfileDialog, StartDialog } from './src/Dialogs';
import { Toast } from './src/ui';
import { AlertOverlay } from './src/AlertOverlay';
import { C, F } from './src/theme';
import { isConfigured } from './src/firebaseConfig';
import { useShareIntent } from 'expo-share-intent';
import { setPendingShare } from './src/shareState';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const st = useStore();
  // Capture a link shared into Quest Drop (e.g. a TikTok recipe) → open the importer.
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent({ debug: false, resetOnBackground: true });
  useEffect(() => {
    if (!hasShareIntent) return;
    const url = shareIntent.webUrl || shareIntent.text?.match(/https?:\/\/\S+/)?.[0] || null;
    if (url) setPendingShare(url);
    resetShareIntent();
  }, [hasShareIntent]);

  if (!isConfigured) {
    return <Message title="Almost there" text="Paste your Firebase config into src/firebaseConfig.ts (see README step 2), then rebuild." />;
  }
  if (!st.ready) return <View style={styles.center}><ActivityIndicator color={C.pink} size="large" /></View>;
  if (st.error) return <Message title="Can’t connect" text={st.error} />;
  if (!st.profile?.name) return <Backdrop><ProfileDialog visible first onClose={() => {}} /></Backdrop>;
  if (!st.code) return <Backdrop><StartDialog visible locked onClose={() => {}} /><Toast /></Backdrop>;
  return <><MapScreen /><AlertOverlay /></>;
}

const Backdrop = ({ children }: { children: React.ReactNode }) => (
  <View style={styles.center}>
    <Text style={styles.logo}>QUEST DROP</Text>
    <Text style={styles.sub}>Chores, workouts and favors — as missions.</Text>
    {children}
  </View>
);

const Message = ({ title, text }: { title: string; text: string }) => (
  <View style={[styles.center, { padding: 28 }]}>
    <Text style={styles.logo}>{title.toUpperCase()}</Text>
    <Text style={[styles.sub, { textAlign: 'center' }]}>{text}</Text>
  </View>
);

export default function App() {
  const [loaded] = useFonts({ BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold, Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold });
  useEffect(() => { if (loaded) SplashScreen.hideAsync().catch(() => {}); }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <StoreProvider>
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  logo: { fontFamily: F.cond, fontSize: 44, color: C.pink, letterSpacing: 1 },
  sub: { fontFamily: F.body, fontSize: 16, color: C.mut, marginTop: 6 },
});
