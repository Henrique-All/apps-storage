import { NativeModules } from "react-native";

interface AppInstalledModuleType {
  isAppInstalled(packageName: string): Promise<boolean>;
  getInstalledVersion(packageName: string): Promise<string | null>;
}

const { AppInstalledModule } = NativeModules;

export default AppInstalledModule as AppInstalledModuleType;
