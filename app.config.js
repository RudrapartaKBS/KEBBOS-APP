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
      bundleIdentifier: "com.kebbos.customer",
      buildNumber: "1"
    },
    android: {
      package: "com.kebbos.customer",
      versionCode: 1
    },
    ...(projectId ? { extra: { eas: { projectId } } } : {})
  }
};
