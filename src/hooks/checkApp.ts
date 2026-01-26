import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import AppInstalledModule from "./AppInstalledModule";

export const useAppInstallation = (packageName: string, scheme?: string) => {
  const [isInstalled, setIsInstalled] = useState(false);
  const [installedVersion, setInstalledVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const checkInstallation = useCallback(async () => {
    setLoading(true);
    try {
      // USANDO O MÓDULO NATIVO:
      const installed = await AppInstalledModule.isAppInstalled(packageName);

      if (installed) {
        // Busca a versão real direto do Android (Ex: "1.0")
        const version =
          await AppInstalledModule.getInstalledVersion(packageName);
        setIsInstalled(true);
        setInstalledVersion(version);
      } else {
        setIsInstalled(false);
        setInstalledVersion(null);
      }
    } catch (error) {
      console.error("Erro nativo:", error);
    } finally {
      setLoading(false);
    }
  }, [packageName]);

  const markAsInstalled = async (version: string) => {
    await AsyncStorage.setItem(`installed_${packageName}`, version);
    // Recarrega o status imediatamente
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
