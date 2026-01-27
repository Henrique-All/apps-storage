import AsyncStorage from "@react-native-async-storage/async-storage";
import * as BackgroundTask from "expo-background-task";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";
// Verifique se o caminho do seu módulo nativo está correto:
import AppInstalledModule from "../hooks/AppInstalledModule";

const TASK_NAME = "CHECK_FOR_APP_UPDATES";
const JSON_URL =
  "https://raw.githubusercontent.com/Henrique-All/my-apks-versions/master/apps.json";

// 1. Configuração do comportamento da notificação (Foreground)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// 2. Definição da Tarefa de Background
TaskManager.defineTask(TASK_NAME, async () => {
  console.log("🚀 [TASK V3] ACORDOU!");
  try {
    const response = await fetch(`${JSON_URL}?t=${Date.now()}`);
    const remoteApps = await response.json();

    for (const app of remoteApps) {
      const isInstalled = await AppInstalledModule.isAppInstalled(
        app.packageName,
      );

      if (!isInstalled) {
        console.log(`❌ ${app.name} desinstalado.`);
        await AsyncStorage.removeItem(`installed_${app.packageName}`);
        continue;
      }

      const localVersionRaw = await AppInstalledModule.getInstalledVersion(
        app.packageName,
      );

      const clean = (v?: string | null) =>
        v ? v.toLowerCase().replace(/v/gi, "").trim() : "";

      const localV = clean(localVersionRaw);
      const remoteV = clean(app.version);

      // Comparação de segurança identica
      if (localV === remoteV) {
        console.log(
          `✅ [${app.name}] Tudo igual: "${localV}" == "${remoteV}".`,
        );
        continue;
      }

      const nLocal = parseFloat(localV);
      const nRemote = parseFloat(remoteV);

      console.log(
        `🧐 [${app.name}] Analisando -> Sistema: ${nLocal} | Nuvem: ${nRemote}`,
      );

      if (!isNaN(nLocal) && nRemote > nLocal) {
        console.log(`📣 NOTIFICANDO AGORA: ${nRemote} é maior que ${nLocal}`);

        await Notifications.scheduleNotificationAsync({
          identifier: `update-${app.packageName}`,
          content: {
            title: `Atualização: ${app.name} 🚀`,
            body: `Versão ${app.version} disponível.`,
            data: { appData: app },
            ...Platform.select({
              android: {
                channelId: "updates",
                largeIcon: app.icon,
                color: "#011A47",
              },
            }),
          } as Notifications.NotificationContentInput,
          trigger: null,
        });
      } else {
        console.log(`ℹ️ [${app.name}] Versão diferente mas não é maior.`);
      }
    }
  } catch (error) {
    console.error("🔴 Erro na Task:", error);
    return 3;
  }
  return 1;
});

// 3. Função para Pedir Permissão (ESSA ESTAVA FALTANDO!)
export async function requestNotificationPermission() {
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    const { status: newStatus } = await Notifications.requestPermissionsAsync();
    return newStatus === "granted";
  }
  return true;
}

// 4. Função para registrar o serviço
export async function registerBackgroundFetchAsync() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("updates", {
      name: "Atualizações de Apps",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(TASK_NAME);
    if (isRegistered) {
      await TaskManager.unregisterTaskAsync(TASK_NAME);
    }
  } catch (err) {
    console.log("Erro ao limpar task anterior:", err);
  }

  return BackgroundTask.registerTaskAsync(TASK_NAME, {
    minimumInterval: 60 * 15, // 15 minutos
  });
}
