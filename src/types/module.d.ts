declare module "react-native-device-info" {
  interface DeviceInfoModule {
    isAppInstalled(packageName: string): Promise<boolean>;
    // coloque outros métodos que você usa se quiser
  }

  const DeviceInfo: DeviceInfoModule & {
    // preserve os métodos já existentes
    [key: string]: any;
  };

  export default DeviceInfo;
}
