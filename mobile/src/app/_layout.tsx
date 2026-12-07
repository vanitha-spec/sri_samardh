import { Stack } from "expo-router";
import { ShopProvider } from "../context/ShopContext";
import { colors } from "../components/ShopUI";

export default function RootLayout() {
  return (
    <ShopProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.cream },
        }}
      >
        <Stack.Screen name="(tabs)" />
      </Stack>
    </ShopProvider>
  );
}
