/* eslint-disable @typescript-eslint/no-unused-vars */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as BackgroundTask from "expo-background-task";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

const TASK_NAME = "CHECK_FOR_APP_UPDATES";
const JSON_URL = "SUA_URL_AQUI";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

TaskManager.defineTask(TASK_NAME, async () => {
  console.log("🚀 A TASK ACORDOU!");
  try {
    // Aguarda 1.5s para garantir que o SO liberou a rede para o processo
    await new Promise((resolve) => setTimeout(resolve, 1500));

    const response = await fetch(JSON_URL, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
      },
    });

    if (!response.ok) {
      throw new Error(`Erro HTTP: ${response.status}`);
    }

    const remoteApps = await response.json();
    console.log(`🟢 JSON baixado: ${remoteApps.length} apps.`);
    for (const app of remoteApps) {
      const installedVersion = await AsyncStorage.getItem(
        `installed_${app.packageName}`,
      );
      console.log(
        `🧐 Checando ${app.name}: Local=${installedVersion} | Remoto=${app.version}`,
      );

      if (installedVersion) {
        // Force a comparação ser verdadeira para teste se precisar:
        // if (true) {
        if (app.version.trim() !== installedVersion.trim()) {
          console.log("🚀 Versão nova detectada! Tentando notificar...");
          await Notifications.scheduleNotificationAsync({
            content: {
              title: "Atualização Disponível! 🚀",
              body: `Nova versão ${app.version} do ${app.name} está disponível.`,
              // Se o TS reclamar de 'android', use esta propriedade:
              ...Platform.select({
                android: {
                  channelId: "updates",
                },
                ios: {},
              }),
            } as Notifications.NotificationContentInput, // Força a tipagem se necessário
            trigger: null,
          });
          console.log("✅ Notificação enviada para o sistema");
        }
      }
    }
    return 1; // Success
  } catch (error) {
    console.error("🔴 Erro na Task:", error);
    return 3; // Failed
  }
});

export async function registerBackgroundFetchAsync() {
  // 1. Configura o Canal de Notificação (Obrigatório para Android 8+)
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("updates", {
      name: "Atualizações de Apps",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  // 2. Registra a tarefa de background
  try {
    await TaskManager.unregisterTaskAsync(TASK_NAME);
  } catch (err) {}

  return BackgroundTask.registerTaskAsync(TASK_NAME, {
    minimumInterval: 60 * 15,
  });
}
export async function requestNotificationPermission() {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}
