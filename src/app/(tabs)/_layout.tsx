import AntDesign from "@expo/vector-icons/AntDesign";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Tabs } from "expo-router";
import React, { useEffect, useState } from "react";

export default function TabLayout() {
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    const fetchRole = async () => {
      try {
        const tipo = await AsyncStorage.getItem("tipo");
        setUserRole(tipo);
      } catch (e) {
        console.log("Erro ao buscar o tipo de usuário:", e);
        return null;
      }
    };

    fetchRole();
  }, []);

  return (
    <Tabs
      screenOptions={{
        animation: "shift",
        tabBarStyle: {
          backgroundColor: "#011A47",
          borderColor: "transparent",
        },
        tabBarActiveTintColor: "#ffffff",
        tabBarInactiveTintColor: "#838282",
        headerShown: false,
      }}>
      <Tabs.Screen
        name="SellHub"
        options={{
          href:
            userRole === "Admin" || "Gestor" || "Supervisor" || "Vendedor"
              ? "/SellHub"
              : null,
          title: "Apps Vendas",
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="coins" size={24} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="MKThub"
        options={{
          href: userRole === "Admin" || "MKT" ? "/MKThub" : null,
          title: "Apps MKT",
          tabBarIcon: ({ color }) => (
            <AntDesign name="global" size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
