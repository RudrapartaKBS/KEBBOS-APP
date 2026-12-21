import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Platform, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { WebView } from "react-native-webview";

const { resolvePosStorefront, isStaffPath } = require("./posConnection");
const PREVIEW = process.env.EXPO_PUBLIC_KEBBOS_APP_URL || "https://kebbos-app-preview.chaudharyraveena578.chatgpt.site/";
const WEBSITE = process.env.EXPO_PUBLIC_KEBBOS_WEBSITE_URL || "https://kebbos-restaurant.chaudharyraveena578.chatgpt.site/";
let storefront = null;
let configError = false;
try {
  storefront = resolvePosStorefront(process.env.EXPO_PUBLIC_KEBBOS_STOREFRONT_URL);
  if (!storefront && process.env.EXPO_PUBLIC_KEBBOS_REQUIRE_POS === "true") configError = true;
} catch {
  configError = true;
}
const SITE = storefront || PREVIEW;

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

  function handleNavigation(request) {
    if (request.url === "about:blank") return true;
    try {
      const destination = new URL(request.url);
      if (destination.protocol !== "https:") return false;
      // Embedded payment and map frames may load HTTPS resources.
      if (request.isTopFrame === false) return true;
      // Keep hosted Stripe test checkout and its return in the same WebView session.
      if (storefront && destination.hostname === "checkout.stripe.com" && !destination.username && !destination.password) return true;
      if (destination.origin === new URL(SITE).origin) {
        if (storefront && isStaffPath(destination.pathname)) return false;
        if (websiteMode) {
          setCanGoBack(false);
          setWebsiteMode(false);
          return false;
        }
        return true;
      }
      if (!storefront && destination.origin === new URL(WEBSITE).origin) {
        if (websiteMode) return true;
        setCanGoBack(false);
        setWebsiteMode(true);
        return false;
      }
      // Leave unrelated links to the device browser.
      Linking.openURL(request.url).catch(() => {});
    } catch {}
    return false;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {websiteMode && (
        <Pressable accessibilityRole="button" style={styles.returnBar}
          onPress={() => { setCanGoBack(false); setFailed(false); setWebsiteMode(false); }}>
          <Text style={styles.returnText}>Back to Kebbo's app</Text>
        </Pressable>
      )}
      <View style={styles.content}>
        {failed || configError ? (
          <View style={styles.error}>
            <Text style={styles.heading}>{configError ? "Storefront configuration needed" : "Unable to connect"}</Text>
            <Text style={styles.message}>{configError ? "Contact the app administrator." : "Check your internet connection and try again."}</Text>
            {!configError && <Pressable style={styles.button} onPress={() => { setFailed(false); setLoading(true); }}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>}
          </View>
        ) : <WebView
          key={websiteMode ? "website" : "app"}
          ref={web}
          source={{ uri: websiteMode ? WEBSITE : SITE }}
          onShouldStartLoadWithRequest={handleNavigation}
          style={styles.webView}
          originWhitelist={["https://*"]}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => { setLoading(false); setFailed(true); }}
          onHttpError={event => {
            if (event.nativeEvent.statusCode === 401) {
              setLoading(false);
              setFailed(true);
            }
          }}
          onNavigationStateChange={state => setCanGoBack(state.canGoBack)}
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
        />}
        {loading && !failed && !configError && <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator size="large" color="#00643b" />
        </View>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  content: { flex: 1 },
  webView: { flex: 1, backgroundColor: "#fff" },
  error: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  heading: { fontSize: 22, fontWeight: "600", color: "#161616" },
  message: { fontSize: 16, marginVertical: 16, color: "#444", textAlign: "center" },
  button: { backgroundColor: "#00643b", borderRadius: 10, paddingHorizontal: 22, paddingVertical: 12 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  returnBar: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#fff" },
  returnText: { color: "#00643b", fontSize: 16, fontWeight: "600" },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.92)" },
});
