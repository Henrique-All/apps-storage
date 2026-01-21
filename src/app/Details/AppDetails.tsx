/* eslint-disable import/namespace */
import ScreenshotsCarousel from "@/src/components/Carrocel";
import { useAppInstallation } from "@/src/hooks/checkApp";
import AntDesign from "@expo/vector-icons/AntDesign";
import Entypo from "@expo/vector-icons/Entypo";
import * as FileSystem from "expo-file-system/legacy";
import * as IntentLauncher from "expo-intent-launcher";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Image,
  Linking,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Progress from "react-native-progress";

interface AppItem {
  id: string;
  name: string;
  version: string;
  description: string;
  icon: string;
  apk: string;
  size: string;
  thumb: string;
  packageName: string;
  developer: string;
  developerWebsite: string;
  privacyPolicy: string;
  screenshots?: string[];
  tags?: string[];
}

type DownloadHandle = {
  resumable: FileSystem.DownloadResumable;
  uri: string;
  totalBytesExpected: number | null;
  paused: boolean;
};

export default function AppDetail() {
  const params = useLocalSearchParams();
  const app: AppItem = JSON.parse(params.app as string);

  const {
    isInstalled,
    installedVersion,
    markAsInstalled,
    refreshInstallStatus,
    loading,
  } = useAppInstallation(app.packageName);

  const [progressMap, setProgressMap] = useState<{ [key: string]: number }>({});
  const [downloadedSizeMap, setDownloadedSizeMap] = useState<{
    [key: string]: number;
  }>({});
  const [isDownloading, setIsDownloading] = useState<{
    [key: string]: boolean;
  }>({});
  const [isPaused, setIsPaused] = useState<{ [key: string]: boolean }>({});
  const downloadersRef = useRef<{ [key: string]: DownloadHandle }>({});

  // Normaliza versões para comparação (remove espaços e sufixos)
  // Normaliza versões (remove espaços, 'v', etc)
  const normalize = (v?: string | null) => {
    if (!v) return "";
    return v.replace(/v/gi, "").trim(); // Remove 'v' ou 'V' se tiver
  };

  const sameVersion =
    isInstalled && normalize(installedVersion) === normalize(app.version);

  // Se está instalado, mas a versão é diferente -> Precisa Atualizar
  const needsUpdate = isInstalled && !sameVersion;

  // Flags de estado
  const canDownload = !isInstalled;

  const formatBytes = (bytes: number) =>
    (bytes / (1024 * 1024)).toFixed(2) + " MB";

  const ensureAppCachePath = async () => {
    const dir = `${FileSystem.cacheDirectory}apk-cache/`;
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
    return dir;
  };

  const openInstaller = async (fileUri: string, version: string) => {
    try {
      // Converte file:// para content:// usando FileProvider
      const contentUri = await FileSystem.getContentUriAsync(fileUri);

      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data: contentUri,
        type: "application/vnd.android.package-archive",
        flags: 1 | 64, // FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK
      });

      // Pergunta ao usuário antes de marcar como instalado
      // Dentro do openInstaller ou após o sucesso do download:

      Alert.alert(
        "Instalação",
        "A instalação foi concluída com sucesso?",
        [
          {
            text: "Não",
            style: "cancel",
            onPress: () => console.log("Usuário disse que não instalou"),
          },
          {
            text: "Sim",
            onPress: async () => {
              // AQUI É O PULO DO GATO:
              // Passamos a versão que acabamos de baixar (app.version)
              await markAsInstalled(app.version);

              // Força a atualização visual do botão
              await refreshInstallStatus();
            },
          },
        ],
        { cancelable: true },
      );
    } catch (error: any) {
      console.error("Erro ao abrir instalador:", error);

      // Se falhar, tenta com ACTION_INSTALL_PACKAGE
      try {
        const contentUri = await FileSystem.getContentUriAsync(fileUri);
        await IntentLauncher.startActivityAsync(
          "android.intent.action.INSTALL_PACKAGE",
          {
            data: contentUri,
            type: "application/vnd.android.package-archive",
            flags: 1 | 64,
          },
        );

        Alert.alert(
          "Instalação",
          "A instalação foi concluída com sucesso?",
          [
            { text: "Não", style: "cancel" },
            {
              text: "Sim",
              onPress: async () => {
                await markAsInstalled(version);
                await refreshInstallStatus();
              },
            },
          ],
          { cancelable: true },
        );
      } catch (fallbackError) {
        Alert.alert(
          "Erro ao instalar",
          "Não foi possível abrir o instalador. Verifique se você permitiu a instalação de apps de fontes desconhecidas.",
          [
            { text: "Cancelar", style: "cancel" },
            {
              text: "Abrir Configurações",
              onPress: async () => {
                try {
                  await IntentLauncher.startActivityAsync(
                    "android.settings.MANAGE_UNKNOWN_APP_SOURCES",
                  );
                } catch (e) {
                  console.log("Erro ao abrir configurações:", e);
                }
              },
            },
          ],
        );
      }
    }
  };

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        // Quando o app volta ao foreground, verifica novamente
        refreshInstallStatus();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [refreshInstallStatus]);

  const downloadApk = async (url: string, id: string, version: string) => {
    if (!url) {
      Alert.alert("Erro", "URL do arquivo não encontrada.");
      return;
    }

    try {
      setIsDownloading((p) => ({ ...p, [id]: true }));
      setIsPaused((p) => ({ ...p, [id]: false }));
      setProgressMap((p) => ({ ...p, [id]: 0 }));
      setDownloadedSizeMap((p) => ({ ...p, [id]: 0 }));

      const dir = await ensureAppCachePath();
      const destUri = `${dir}${id}.apk`;

      // Remove arquivo anterior se existir
      const existsInfo = await FileSystem.getInfoAsync(destUri);
      if (existsInfo.exists) {
        await FileSystem.deleteAsync(destUri, { idempotent: true });
      }

      const onProgress: FileSystem.DownloadProgressCallback = ({
        totalBytesWritten,
        totalBytesExpectedToWrite,
      }) => {
        setDownloadedSizeMap((prev) => ({
          ...prev,
          [id]: totalBytesWritten,
        }));
        if (totalBytesExpectedToWrite && totalBytesExpectedToWrite > 0) {
          setProgressMap((prev) => ({
            ...prev,
            [id]: totalBytesWritten / totalBytesExpectedToWrite,
          }));
        } else {
          setProgressMap((prev) => ({ ...prev, [id]: 0 }));
        }
      };

      const resumable = FileSystem.createDownloadResumable(
        url,
        destUri,
        {},
        onProgress,
      );

      downloadersRef.current[id] = {
        resumable,
        uri: destUri,
        totalBytesExpected: null,
        paused: false,
      };

      const result = await resumable.downloadAsync();
      if (!result || result.status !== 200) {
        throw new Error(`Falha no download: ${result?.status ?? "sem status"}`);
      }

      setProgressMap((p) => ({ ...p, [id]: 1 }));

      Alert.alert("Download concluído", "Instalando o aplicativo...");

      await openInstaller(destUri, version);
    } catch (e: any) {
      if (isPaused[id]) return;
      console.error("Erro ao baixar/instalar APK:", e);
      Alert.alert(
        "Erro",
        `Falha ao baixar/instalar o APK: ${e?.message || "Erro desconhecido"}`,
      );
    } finally {
      setIsDownloading((p) => ({ ...p, [id]: false }));
    }
  };

  const pauseDownload = async (id: string) => {
    const handle = downloadersRef.current[id];
    if (!handle) return;
    try {
      await handle.resumable.pauseAsync();
      handle.paused = true;
      setIsPaused((p) => ({ ...p, [id]: true }));
      setIsDownloading((p) => ({ ...p, [id]: false }));
    } catch (e) {
      console.log("Erro ao pausar:", e);
    }
  };

  const resumeDownload = async (id: string, version: string) => {
    const handle = downloadersRef.current[id];
    if (!handle) return;
    try {
      handle.paused = false;
      setIsPaused((p) => ({ ...p, [id]: false }));
      setIsDownloading((p) => ({ ...p, [id]: true }));

      const result = await handle.resumable.resumeAsync();
      if (!result || result.status !== 200) {
        throw new Error(`Falha ao retomar: ${result?.status ?? "sem status"}`);
      }

      setProgressMap((p) => ({ ...p, [id]: 1 }));

      Alert.alert("Download concluído", "Instalando o aplicativo...");

      await openInstaller(handle.uri, version);
    } catch (e) {
      console.log("Erro ao retomar:", e);
      Alert.alert("Erro", "Não foi possível retomar o download.");
      setIsDownloading((p) => ({ ...p, [id]: false }));
    }
  };

  const cancelDownload = async (id: string) => {
    const handle = downloadersRef.current[id];
    if (!handle) return;

    try {
      await handle.resumable.pauseAsync();
    } catch {}
    try {
      await FileSystem.deleteAsync(handle.uri, { idempotent: true });
    } catch (e) {
      console.log("Erro ao deletar parcial:", e);
    }

    setIsPaused((p) => ({ ...p, [id]: false }));
    setIsDownloading((p) => ({ ...p, [id]: false }));
    setProgressMap((p) => ({ ...p, [id]: 0 }));
    setDownloadedSizeMap((p) => ({ ...p, [id]: 0 }));

    delete downloadersRef.current[id];

    Alert.alert("Cancelado", "O download foi cancelado e o arquivo removido.");
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text>Carregando...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      <ScrollView style={{ marginBottom: 20 }}>
        <Image
          source={{ uri: app.thumb }}
          style={{ width: "100%", height: 200, marginBottom: 16 }}
        />

        <View
          style={{
            flexDirection: "row",
            paddingHorizontal: 16,
            alignItems: "center",
            gap: 12,
          }}>
          <View
            style={{
              backgroundColor: "#011A47",
              alignItems: "center",
              justifyContent: "center",
              height: 80,
              width: 80,
              borderRadius: 200,
            }}>
            <Image
              source={{ uri: app.icon }}
              style={{ width: 80, height: 80, borderRadius: 12 }}
            />
          </View>

          <View style={{ flex: 1, justifyContent: "center" }}>
            <Text style={{ fontSize: 22, fontWeight: "bold" }}>{app.name}</Text>
            <Text style={{ color: "#aaa" }}>Versão: {app.version}</Text>
            <Text style={{ color: "#aaa" }}>Tamanho: {app.size}</Text>

            {isInstalled && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 4,
                  flexWrap: "wrap",
                }}>
                <View
                  style={{
                    backgroundColor: "#E8F5E9",
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    borderRadius: 8,
                  }}>
                  <Text style={{ color: "#2E7D32", fontWeight: "bold" }}>
                    Instalado
                  </Text>
                </View>
                {installedVersion ? (
                  <Text style={{ color: "#777" }}>v{installedVersion}</Text>
                ) : null}
                {needsUpdate ? (
                  <View
                    style={{
                      backgroundColor: "#FFF3E0",
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 8,
                    }}>
                    <Text style={{ color: "#EF6C00", fontWeight: "bold" }}>
                      Atualização
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          {isDownloading[app.id] ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={() => pauseDownload(app.id)}
                style={{
                  backgroundColor: "#FF8C00",
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 200,
                  marginVertical: 12,
                  height: 60,
                  width: 60,
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                <AntDesign name="pause" size={24} color="#ffffff" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => cancelDownload(app.id)}
                style={{
                  backgroundColor: "#B00020",
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 200,
                  marginVertical: 12,
                  height: 60,
                  width: 60,
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                <AntDesign name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>
          ) : isPaused[app.id] ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={() => resumeDownload(app.id, app.version)}
                style={{
                  backgroundColor: "#2E7D32",
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 200,
                  marginVertical: 12,
                  height: 60,
                  width: 60,
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                <Entypo name="controller-play" size={24} color="black" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => cancelDownload(app.id)}
                style={{
                  backgroundColor: "#B00020",
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 200,
                  marginVertical: 12,
                  height: 60,
                  width: 60,
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                <AntDesign name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>
          ) : canDownload ? (
            <TouchableOpacity
              onPress={() => downloadApk(app.apk, app.id, app.version)}
              style={{
                backgroundColor: "#011A47",
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 200,
                marginVertical: 12,
                height: 60,
                width: 60,
                alignItems: "center",
                justifyContent: "center",
              }}>
              <AntDesign name="cloud-download" size={24} color="#ffffff" />
            </TouchableOpacity>
          ) : needsUpdate ? (
            <TouchableOpacity
              onPress={() => downloadApk(app.apk, app.id, app.version)}
              style={{
                backgroundColor: "#FF8C00",
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 8,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
                width: 100,
                marginVertical: 12,
              }}>
              <Text style={{ color: "#fff", fontWeight: "bold" }}>
                Atualizar
              </Text>
            </TouchableOpacity>
          ) : (
            <View
              style={{
                backgroundColor: "#E8F5E9",
                borderRadius: 200,
                height: 60,
                width: 60,
                alignItems: "center",
                justifyContent: "center",
                marginVertical: 12,
              }}>
              <AntDesign name="check" size={24} color="#2E7D32" />
            </View>
          )}
        </View>

        {(isDownloading[app.id] || isPaused[app.id]) &&
          progressMap[app.id] !== undefined && (
            <View style={{ marginTop: 12, paddingHorizontal: 20 }}>
              <Progress.Bar
                progress={progressMap[app.id] || 0}
                indeterminate={(progressMap[app.id] || 0) === 0}
                width={null}
                color="#011A47"
                borderRadius={20}
                height={10}
              />
              <Text
                style={{
                  textAlign: "right",
                  marginTop: 4,
                  fontSize: 12,
                  color: "#000000",
                }}>
                {downloadedSizeMap[app.id]
                  ? `${formatBytes(downloadedSizeMap[app.id])} / ${app.size}${
                      (progressMap[app.id] || 0) > 0
                        ? ` (${((progressMap[app.id] || 0) * 100).toFixed(0)}%)`
                        : ""
                    }`
                  : `Baixando...`}
              </Text>
            </View>
          )}

        {Array.isArray(app.screenshots) && app.screenshots.length > 0 && (
          <View style={{ paddingVertical: 12 }}>
            <ScreenshotsCarousel screenshots={app.screenshots} />
          </View>
        )}

        <View style={{ padding: 16 }}>
          <View
            style={{
              backgroundColor: "#011A47",
              borderRadius: 12,
              padding: 16,
              gap: 8,
            }}>
            <Text
              style={{ fontSize: 16, color: "#ffffff", fontWeight: "bold" }}>
              Descrição do App
            </Text>
            <Text style={{ fontSize: 14, color: "#ffffff" }}>
              {app.description}
            </Text>

            {app.tags && app.tags.length > 0 && (
              <View style={{ paddingVertical: 12 }}>
                <Text
                  style={{
                    fontSize: 16,
                    color: "#ffffff",
                    fontWeight: "bold",
                  }}>
                  Tags:
                </Text>
                {app.tags.map((tag, index) => (
                  <Text
                    key={index}
                    style={{
                      fontSize: 16,
                      color: "#ffffff",
                    }}>
                    - {tag}
                  </Text>
                ))}
              </View>
            )}

            <Text
              style={{ fontSize: 16, color: "#ffffff", fontWeight: "bold" }}>
              Desenvolvido por:{" "}
              <Text style={{ fontWeight: "normal" }}>{app.developer}</Text>
            </Text>

            <Text
              style={{ fontSize: 16, color: "#ffffff", fontWeight: "bold" }}
              onPress={() => Linking.openURL(app.developerWebsite)}>
              Nosso site:{" "}
              <Text
                style={{
                  fontWeight: "normal",
                  textDecorationLine: "underline",
                }}>
                {app.developerWebsite}
              </Text>
            </Text>

            <Text
              style={{ fontSize: 16, color: "#ffffff", fontWeight: "bold" }}
              onPress={() => Linking.openURL(app.privacyPolicy)}>
              Nossa Política de Privacidade:{" "}
              <Text
                style={{
                  fontWeight: "normal",
                  textDecorationLine: "underline",
                }}>
                {app.privacyPolicy}
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
