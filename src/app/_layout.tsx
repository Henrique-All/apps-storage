/* eslint-disable import/no-duplicates */
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Alert } from "react-native";
import "react-native-reanimated";

// ADICIONE ESTE IMPORT AQUI (Sem chaves, para carregar o arquivo todo)
import "../services/UpdateChecker";

import {
  registerBackgroundFetchAsync,
  requestNotificationPermission,
} from "../services/UpdateChecker";

export const unstable_settings = {
  anchor: "(tabs)",
};

export default function RootLayout() {
  // 3. Adicione este bloco para iniciar o verificador
  useEffect(() => {
    async function setup() {
      const granted = await requestNotificationPermission();
      if (granted) {
        await registerBackgroundFetchAsync();
        Alert.alert("Sucesso", "Serviço registrado no Android!");
      }
    }
    setup();
  }, []);
  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="Details/AppDetails"
          options={{ title: "Detalhes do App" }}
        />
      </Stack>
      <StatusBar style="light" />
    </>
  );
}
