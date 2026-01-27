const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
} = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

module.exports = function withGsaNative(config) {
  // 1. GARANTE VISIBILIDADE (Resolve o Queries vazio)
  config = withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    if (!manifest["uses-permission"]) manifest["uses-permission"] = [];
    if (
      !manifest["uses-permission"].some(
        (p) => p.$["android:name"] === "android.permission.QUERY_ALL_PACKAGES",
      )
    ) {
      manifest["uses-permission"].push({
        $: { "android:name": "android.permission.QUERY_ALL_PACKAGES" },
      });
    }
    return config;
  });

  // 2. CRIA OS ARQUIVOS KOTLIN (Resolve o null)
  config = withDangerousMod(config, [
    "android",
    async (config) => {
      const root = config.modRequest.projectRoot;
      const pPath = path.join(root, "android/app/src/main/java/com/gsa/gsahub");
      if (!fs.existsSync(pPath)) fs.mkdirSync(pPath, { recursive: true });

      const moduleCode = `package com.gsa.gsahub
import android.content.pm.PackageManager
import com.facebook.react.bridge.*
class AppInstalledModule(ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "AppInstalledModule"
    @ReactMethod fun isAppInstalled(pName: String, p: Promise) {
        try { reactApplicationContext.packageManager.getPackageInfo(pName, 0); p.resolve(true) }
        catch (e: Exception) { p.resolve(false) }
    }
}`;
      const packageCode = `package com.gsa.gsahub
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
class AppInstalledPackage : ReactPackage {
    override fun createViewManagers(ctx: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
    override fun createNativeModules(ctx: ReactApplicationContext) = listOf(AppInstalledModule(ctx))
}`;
      fs.writeFileSync(path.join(pPath, "AppInstalledModule.kt"), moduleCode);
      fs.writeFileSync(path.join(pPath, "AppInstalledPackage.kt"), packageCode);
      return config;
    },
  ]);

  // 3. REGISTRO "BLINDADO" NO MAINAPPLICATION
  return withMainApplication(config, (config) => {
    let content = config.modResults.contents;

    // Import
    if (!content.includes("import com.gsa.gsahub.AppInstalledPackage")) {
      content = content.replace(
        /package com\.gsa\.gsahub/,
        "package com.gsa.gsahub\nimport com.gsa.gsahub.AppInstalledPackage",
      );
    }

    // Registro na lista de pacotes (mais flexível para o EAS)
    if (!content.includes("AppInstalledPackage()")) {
      content = content.replace(
        /val packages.*=.*PackageList\(this\)\.packages\.toMutableList\(\)/,
        "$&\n    packages.add(AppInstalledPackage())",
      );
    }
    config.modResults.contents = content;
    return config;
  });
};
