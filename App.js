import React, { useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Platform, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { useEffect, useRef } from "react";
import { StatusBar } from "expo-status-bar";
import { WebView } from "react-native-webview";

const SITE = process.env.EXPO_PUBLIC_KEBBOS_APP_URL || "https://kebbos-app-preview.chaudharyraveena578.chatgpt.site/";
const WEBSITE = process.env.EXPO_PUBLIC_KEBBOS_WEBSITE_URL || "https://kebbos-restaurant.chaudharyraveena578.chatgpt.site/";

export default function App() {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [websiteMode, setWebsiteMode] = useState(false);
  const web = useRef(null);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack) { web.current?.goBack(); return true; }
      if (websiteMode) { setWebsiteMode(false); setFailed(false); return true; }
      return false;
    });
    return () => handler.remove();
  }, [canGoBack, websiteMode]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#fffaf0" />
      {websiteMode && (
        <Pressable accessibilityRole="button" style={styles.returnBar}
          onPress={() => { setCanGoBack(false); setFailed(false); setWebsiteMode(false); }}>
          <Text style={styles.returnText}><  Back to Kebbo's app</Text>
        </Pressable>
      )}
      <View style={styles.content}>
        {failed ? (
          <View style={styles.error}>
            <Text style={styles.heading}>Unable to connect</Text>
            <Text style={styles.message}>Check your internet connection and try again.</Text>
            <Pressable style={styles.button} onPress={() => { setFailed(false); setLoading(true); }}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          </View>
        ) : <WebView
          key={websiteMode ? "website" : "app"}
          ref={web}
          source={{ uri: websiteMode ? WEBSITE : SITE }}
          onShouldStartLoadWithRequest={(request) => {
            try {
              const destination = new URL(request.url);
              if (request.url === "about:blank") return true;
              if (destination.origin === new URL(WEBSITE).origin) {
                if (websiteMode) return true;
                setCanGoBack(false);
                setWebsiteMode(true);
                return false;
              }
              if (destination.origin === new URL(SITE).origin) {
                if (!websiteMode) return true;
                setCanGoBack(false);
                setWebsiteMode(false);
                return false;
              }
              if (destination.protocol === "https:") {
                Linking.openURL(request.url).catch(() => {});
              }
            } catch {}
            return false;
          }}
          style={styles.webView}
          originWhitelist={["https://*"]}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color="#c91531" />
            </View>
          )}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => { setLoading(false); setFailed(true); }}
          onNavigationStateChange={state => setCanGoBack(state.canGoBack)}
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
          renderToHardwareTextureAndroid
        />}
        {loading && !failed && (
          <View style={styles.loading} pointerEvents="none">
            <ActivityIndicator size="large" color="#c91531" />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fffaf0" },
  content: { flex: 1, backgroundColor: "#fffaf0" },
  webView: { flex: 1, backgroundColor: "#fffaf0" },
  error: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  heading: { fontSize: 22, fontWeight: "600", color: "#161616" },
  message: { fontSize: 16, marginVertical: 16, color: "#444", textAlign: "center" },
  button: { backgroundColor: "#00643b", borderRadius: 10, paddingHorizontal: 22, paddingVertical: 12 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  returnBar: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#fff" },
  returnText: { color: "#00643b", fontSize: 16, fontWeight: "600" },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 250, 240, 0.92)",
  },
});
