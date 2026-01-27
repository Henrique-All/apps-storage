import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import HeaderContent from "../../components/Header/index";

interface AppItem {
  id: string;
  name: string;
  version: string;
  installedVersion?: string | null; // Adicione o "| null" aqui
  icon: string;
  apk: string;
  type: string;
  packageName: string;
  scheme?: string; // Aproveite para garantir que o scheme existe no tipo
}

export default function SellHub() {
  const [apps, setApps] = useState<AppItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [progressMap, setProgressMap] = useState<{ [key: string]: number }>({});
  const router = useRouter();

  // Pedir permissão para notificações
  useEffect(() => {
    fetch(
      "https://raw.githubusercontent.com/Henrique-All/my-apks-versions/master/apps.json",
    )
      .then((res) => res.json())
      .then(async (data: AppItem[]) => {
        const updatedApps = await Promise.all(
          data.map(async (app) => {
            // Verificamos se o app está instalado no Android de verdade
            const schemeUrl = `${app.scheme}://`;
            const isInstalled = await Linking.canOpenURL(schemeUrl).catch(
              () => false,
            );

            if (!isInstalled) {
              // Se não tá instalado, limpamos o lixo e retornamos 0.0.0
              await AsyncStorage.removeItem(`installed_${app.packageName}`);
              return { ...app, installedVersion: null };
            }

            // Se tá instalado, pegamos a versão do banco
            const localVersion = await AsyncStorage.getItem(
              `installed_${app.packageName}`,
            );
            return { ...app, installedVersion: localVersion || "0.0.0" };
          }),
        );

        setApps(updatedApps);
        setLoading(false);

        // 2. Só checamos updates para quem ESTÁ instalado
        checkForUpdates(updatedApps);
      })
      .catch((err) => {
        console.error("Erro ao carregar apps:", err);
        setLoading(false);
      });
  }, []);

  // Carregar lista de apps

  // Verificar se há versões novas e enviar notificação
  const checkForUpdates = (appsList: AppItem[]) => {
    appsList.forEach((app) => {
      // TRAVA DE SEGURANÇA: Só notifica se tiver uma versão instalada detectada
      if (
        app.installedVersion &&
        app.installedVersion !== "0.0.0" &&
        app.installedVersion !== app.version
      ) {
        sendNotification(
          app.packageName, // Passamos o ID para evitar duplicados
          `${app.name} tem uma nova versão!`,
          `Versão ${app.version} disponível para download.`,
        );
      }
    });
  };

  const sendNotification = async (id: string, title: string, body: string) => {
    await Notifications.scheduleNotificationAsync({
      identifier: `foreground-${id}`, // Identifier evita que a mesma notificação repita várias vezes
      content: { title, body, sound: true },
      trigger: null,
    });
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#011A47" />
        <Text>Carregando aplicativos...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#011A47" }}>
      <HeaderContent />
      <View style={{ flex: 1, padding: 16 }}>
        <Text
          style={{
            color: "#ffffff",
            fontSize: 22,
            fontWeight: "bold",
            marginBottom: 16,
          }}>
          Aplicativos GSA
        </Text>

        <FlatList
          data={apps}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <>
              {item.type === "sell" && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: "#f9f9f9",
                    borderRadius: 12,
                    padding: 12,
                    marginBottom: 12,
                  }}>
                  <Image
                    source={{ uri: item.icon }}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 12,
                      resizeMode: "contain",
                    }}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ fontSize: 16, fontWeight: "600" }}>
                      {item.name}
                    </Text>
                    <Text style={{ color: "#aaa", fontSize: 12 }}>
                      Versão: {item.version}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => {
                      router.push({
                        pathname: "/Details/AppDetails",
                        params: { app: JSON.stringify(item) },
                      });
                    }}
                    style={{
                      backgroundColor: "#007bff",
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      borderRadius: 8,
                    }}>
                    <Text style={{ color: "#fff", fontWeight: "bold" }}>
                      Detalhes
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        />
      </View>
    </SafeAreaView>
  );
}
