import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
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
  installedVersion?: string; // versão já instalada (se houver)
  icon: string;
  apk: string;
  type: string;
  packageName: string;
}

export default function SellHub() {
  const [apps, setApps] = useState<AppItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [progressMap, setProgressMap] = useState<{ [key: string]: number }>({});
  const router = useRouter();

  // Pedir permissão para notificações
  useEffect(() => {
    const requestPermissions = async () => {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") {
        alert("Permissão para notificações negada!");
      }
    };
    requestPermissions();
  }, []);

  // Carregar lista de apps
  useEffect(() => {
    fetch(
      "https://raw.githubusercontent.com/Henrique-All/my-apks-versions/master/apps.json",
    )
      .then((res) => res.json())
      .then(async (data: AppItem[]) => {
        setApps(data);
        // PARA TESTE: Salva uma versão falsa '1.0.0' para o primeiro app
        if (data.length > 0) {
          await AsyncStorage.setItem(
            `installed_${data[0].packageName}`,
            "1.0.0",
          );
        }
        setLoading(false);
      });
  }, []);

  // Verificar se há versões novas e enviar notificação
  const checkForUpdates = (appsList: AppItem[]) => {
    appsList.forEach((app) => {
      if (app.installedVersion && app.installedVersion !== app.version) {
        sendNotification(
          `${app.name} tem uma nova versão!`,
          `Versão ${app.version} disponível para download.`,
        );
      }
    });
  };

  // Enviar notificação local
  const sendNotification = async (title: string, body: string) => {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null, // envia imediatamente
    });
  };

  // Download de APK com progresso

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
