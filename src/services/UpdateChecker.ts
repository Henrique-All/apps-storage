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

// 1. Configuração do comportamento da notificação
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
  console.log("🚀 A TASK ACORDOU!");
  try {
    // Busca o JSON matando o cache do GitHub com timestamp
    const response = await fetch(`${JSON_URL}?t=${Date.now()}`);
    const remoteApps = await response.json();

    for (const app of remoteApps) {
      // Verifica se o app está instalado via Módulo Nativo
      const isInstalled = await AppInstalledModule.isAppInstalled(
        app.packageName,
      );

      if (!isInstalled) {
        console.log(
          `❌ ${app.name} não está no sistema. Limpando AsyncStorage.`,
        );
        await AsyncStorage.removeItem(`installed_${app.packageName}`);
        continue;
      }

      // Busca a versão real que o Android informa (Ex: "1.0.0")
      const localVersionRaw = await AppInstalledModule.getInstalledVersion(
        app.packageName,
      );

      const normalize = (v?: string | null) =>
        v ? v.replace(/v/gi, "").trim() : "";

      const localV = normalize(localVersionRaw);
      const remoteV = normalize(app.version);

      // Converte para número para evitar erro de "1.0" vs "1.0.0"
      const versionLocalNum = parseFloat(localV);
      const versionRemoteNum = parseFloat(remoteV);

      console.log(
        `🧐 [${app.name}] Sistema: ${versionLocalNum} | Nuvem: ${versionRemoteNum}`,
      );

      // SÓ NOTIFICA SE: tiver versão no sistema E a da nuvem for MAIOR que a local
      if (!isNaN(versionLocalNum) && versionRemoteNum > versionLocalNum) {
        console.log(
          `📣 Notificando: Nova versão encontrada (${versionRemoteNum})`,
        );

        await Notifications.scheduleNotificationAsync({
          identifier: `update-${app.packageName}`,
          content: {
            title: `Atualização: ${app.name} 🚀`,
            body: `Versão ${app.version} disponível. Toque para baixar.`,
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
        console.log(`✅ ${app.name} está em dia.`);
      }
    }
  } catch (error) {
    console.error("🔴 Erro na Task:", error);
    return 3; // Erro
  }
  return 1; // Sucesso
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

  // 2. Verifica e limpa registros antigos antes de registrar novamente
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(TASK_NAME);
    if (isRegistered) {
      await TaskManager.unregisterTaskAsync(TASK_NAME);
    }
  } catch (err) {
    console.log("Erro ao limpar task anterior:", err);
  }

  // 3. Registro correto (apenas minimumInterval é aceito aqui)
  return BackgroundTask.registerTaskAsync(TASK_NAME, {
    minimumInterval: 60 * 15, // 15 minutos (tempo mínimo do Android)
  });
}
