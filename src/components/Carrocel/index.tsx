import React from "react";
import { Dimensions, Image, Modal, Pressable, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import Carousel from "react-native-reanimated-carousel";

const { width } = Dimensions.get("window");
const carouselHeight = 400; // ajuste como preferir

export default function ScreenshotsCarousel({
  screenshots,
}: {
  screenshots: string[];
}) {
  const progress = useSharedValue<number>(0);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [viewerVisible, setViewerVisible] = React.useState(false);
  const [viewerIndex, setViewerIndex] = React.useState(0);

  const openViewer = (index: number) => {
    setViewerIndex(index);
    setViewerVisible(true);
  };

  return (
    <>
      <View style={{ width: "100%", alignItems: "center" }}>
        <Carousel
          data={screenshots}
          width={width}
          height={carouselHeight}
          loop={false}
          pagingEnabled
          snapEnabled
          autoPlay={true} // Play Store é mais manual (arrastar). Deixe true se quiser autoplay
          mode="parallax"
          modeConfig={{
            parallaxScrollingScale: 0.9,
            parallaxScrollingOffset: 50,
          }}
          onProgressChange={progress}
          onSnapToItem={(index) => setActiveIndex(index)}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => openViewer(index)}>
              <Image
                source={{ uri: item }}
                style={{
                  width,
                  height: carouselHeight,
                  resizeMode: "contain",
                  backgroundColor: "#f2f2f2",
                }}
              />
            </Pressable>
          )}
          style={{ width }}
        />

        {/* Indicadores (bolinhas) */}
      </View>

      {/* Viewer fullscreen simples (opcional) */}
      <Modal
        visible={viewerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerVisible(false)}>
        <Pressable
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.9)",
            justifyContent: "center",
            alignItems: "center",
          }}
          onPress={() => setViewerVisible(false)}>
          <Image
            source={{ uri: screenshots[viewerIndex] }}
            style={{
              width,
              height: width * 2, // alto o suficiente para foto vertical/tela cheia
              resizeMode: "contain",
            }}
          />
        </Pressable>
      </Modal>
    </>
  );
}
