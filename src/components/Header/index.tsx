import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { stylesHeader } from "./styles";

function HeaderContent() {
  const router = useRouter();
  const name = AsyncStorage.getItem("nome");

  const handleLogout = async () => {
    await AsyncStorage.clear();
    router.replace("/");
  };

  return (
    <>
      <View style={stylesHeader.container}>
        <View>
          <Image
            source={require("@/src/assets/images/adaptive-icon.png")}
            style={{
              width: 100,
              height: 100,
              borderRadius: 20,
              position: "absolute",
              top: -40,
              left: -20,
            }}
          />
          <Text style={stylesHeader.title}>GSA HUB</Text>
          <Text style={stylesHeader.title}>Bem vindo {name}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout}>
          <MaterialIcons name="exit-to-app" size={24} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </>
  );
}

export default HeaderContent;
