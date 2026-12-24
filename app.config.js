const projectId = process.env.EAS_PROJECT_ID;
module.exports = {
  expo: {
    name: "Kebbo's",
    slug: "kebbos-customer",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "light",
    icon: "./icon.png",
    scheme: "kebbos",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.kebbos.mobile",
      buildNumber: "8"
    },
    android: {
      package: "com.kebbos.mobile",
      versionCode: 8,
      permissions: ["INTERNET"]
    },
    ...(projectId ? { extra: { eas: { projectId } } } : {})
  }
};
