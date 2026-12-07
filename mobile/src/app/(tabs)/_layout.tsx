import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView, StyleSheet, Text, View } from "react-native";
import { useShop } from "../../context/ShopContext";
import { colors } from "../../components/ShopUI";

const icons = {
  index: "⌂",
  cart: "▣",
  chat: "✳",
  track: "↗",
} as const;

export default function TabLayout() {
  const { text, language, setLanguage, itemCount } = useShop();
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>Sri Samardh</Text>
          <Text style={styles.caption}>Tea · Bakery · Confectionery</Text>
        </View>
        <View style={styles.languages}>
          {(["en", "te", "hi"] as const).map((value) => (
            <Text
              accessibilityRole="button"
              accessibilityLabel={`Language ${value}`}
              key={value}
              onPress={() => setLanguage(value)}
              style={[
                styles.language,
                language === value && styles.languageSelected,
              ]}
            >
              {value.toUpperCase()}
            </Text>
          ))}
        </View>
      </View>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.green,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.tabLabel,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: text.shop,
            tabBarIcon: () => <Text style={styles.icon}>{icons.index}</Text>,
          }}
        />
        <Tabs.Screen
          name="cart"
          options={{
            title: itemCount ? `${text.cart} (${itemCount})` : text.cart,
            tabBarIcon: () => <Text style={styles.icon}>{icons.cart}</Text>,
          }}
        />
        <Tabs.Screen
          name="chat"
          options={{
            title: text.chat,
            tabBarIcon: () => <Text style={styles.icon}>{icons.chat}</Text>,
          }}
        />
        <Tabs.Screen
          name="track"
          options={{
            title: text.track,
            tabBarIcon: () => <Text style={styles.icon}>{icons.track}</Text>,
          }}
        />
      </Tabs>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  header: {
    minHeight: 68,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: colors.brown,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { color: colors.cream, fontSize: 22, fontWeight: "800" },
  caption: { color: "#e3d4c2", fontSize: 11, marginTop: 1 },
  languages: { flexDirection: "row", gap: 5 },
  language: {
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 7,
    color: colors.cream,
    fontSize: 11,
    fontWeight: "800",
  },
  languageSelected: { backgroundColor: "#75513c" },
  tabBar: {
    backgroundColor: colors.paper,
    borderTopColor: "#e8dfd2",
    height: 62,
    paddingTop: 4,
  },
  tabLabel: { fontSize: 10, fontWeight: "700" },
  icon: { color: colors.green, fontSize: 18 },
});
