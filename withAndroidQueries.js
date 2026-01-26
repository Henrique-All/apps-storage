const { withAndroidManifest } = require("@expo/config-plugins");

const withAndroidQueries = (config) => {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;

    // Adiciona a tag <queries> se não existir
    if (!androidManifest.manifest.queries) {
      androidManifest.manifest.queries = [];
    }

    // Lista dos seus apps (schemes) que você quer verificar
    const schemes = ["gmetas", "gvapp", "outroscheme"];

    schemes.forEach((scheme) => {
      const hasItem = androidManifest.manifest.queries.some((item) =>
        item.intent?.some((intent) =>
          intent.data?.some((data) => data.$["android:scheme"] === scheme),
        ),
      );

      if (!hasItem) {
        androidManifest.manifest.queries.push({
          intent: [
            {
              action: [{ $: { "android:name": "android.intent.action.VIEW" } }],
              data: [{ $: { "android:scheme": scheme } }],
            },
          ],
        });
      }
    });

    return config;
  });
};

module.exports = withAndroidQueries;
