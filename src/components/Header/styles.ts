import { StyleSheet } from "react-native";

export const stylesHeader = StyleSheet.create({
  container: {
    padding: 16,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    marginBottom: 16,
    position: "relative",
    width: "100%",
    height: 100,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: "#ffffff",
    fontWeight: "bold",
    paddingLeft: 65,
  },
});
