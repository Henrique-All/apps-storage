// src/hooks/checkApp.ts ATUALIZADO
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { useCallback, useEffect, useState } from "react";

export const useAppInstallation = (packageName: string, scheme?: string) => {
  const [isInstalled, setIsInstalled] = useState(false);
  const [installedVersion, setInstalledVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const checkInstallation = useCallback(async () => {
    setLoading(true);
    try {
      let found = false;

      // 1. Tenta verificar "fisicamente" se o app responde ao Scheme
      if (scheme) {
        // CORREÇÃO AQUI: Use a variável scheme dinamicamente
        // Antes estava: "gvapp://", agora fica genérico para qualquer app
        found = await Linking.canOpenURL(`${scheme}://`);
      }

      // 2. Se não achou pelo scheme, verifica se temos salvo no AsyncStorage
      const savedVersion = await AsyncStorage.getItem(
        `installed_${packageName}`,
      );

      if (found || savedVersion) {
        setIsInstalled(true);
        setInstalledVersion(savedVersion || "Instalado");
      } else {
        setIsInstalled(false);
        setInstalledVersion(null);
      }
    } catch (error) {
      console.error("Erro ao verificar instalação:", error);
      setIsInstalled(false);
    } finally {
      setLoading(false);
    }
  }, [packageName, scheme]);

  const markAsInstalled = async (version: string) => {
    await AsyncStorage.setItem(`installed_${packageName}`, version);
    checkInstallation();
  };

  useEffect(() => {
    checkInstallation();
  }, [checkInstallation]);

  return {
    isInstalled,
    installedVersion,
    markAsInstalled,
    refreshInstallStatus: checkInstallation,
    loading,
  };
};
