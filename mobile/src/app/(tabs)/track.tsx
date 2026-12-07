import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Button, colors, Field, money } from "../../components/ShopUI";
import { useShop } from "../../context/ShopContext";
import { getSupabase } from "../../lib/supabase";
import type { TrackedOrder } from "../../lib/types";

export default function TrackScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { text } = useShop();
  const [orderId, setOrderId] = useState(params.id ?? "");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  async function trackOrder() {
    setErrorMessage("");
    setOrder(null);
    if (
      !orderId.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      phone.trim().replace(/\D/g, "").length < 10
    ) {
      setErrorMessage("Enter the order ID, a valid email address, and phone number.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await getSupabase().rpc("track_order", {
        p_order_id: orderId.trim(),
        p_email: email.trim(),
        p_phone: phone.trim(),
      });
      if (error) throw new Error(error.message);
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        setErrorMessage("No matching order was found. Check the ID, email, and phone number.");
        return;
      }
      setOrder(data as TrackedOrder);
    } catch (error) {
      console.error("Order tracking failed.", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Order tracking failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>{text.trackOrder}</Text>
      <Text style={styles.mutedText}>{text.trackIntro}</Text>
      <Field
        label={text.orderId}
        value={orderId}
        onChangeText={setOrderId}
        maxLength={64}
      />
      <Field
        label={text.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        maxLength={254}
      />
      <Field
        label={text.phone}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        maxLength={18}
      />
      {!!errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}
      <Button
        title={busy ? "Checking…" : text.trackOrder}
        disabled={busy}
        onPress={() => void trackOrder()}
      />
      {order && (
        <View style={styles.orderCard}>
          <Text style={styles.fieldLabel}>{text.orderStatus}</Text>
          <Text style={styles.statusText}>{order.status.replaceAll("_", " ")}</Text>
          <Text style={styles.bodyText}>{money.format(order.total)}</Text>
          {order.items.map((item, index) => (
            <Text style={styles.mutedText} key={`${item.name}-${index}`}>
              {item.quantity} × {item.name} {item.variant}
            </Text>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 18, gap: 12 },
  title: { color: colors.ink, fontSize: 23, fontWeight: "800" },
  mutedText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  errorText: { color: colors.red, fontSize: 13, lineHeight: 19 },
  orderCard: {
    backgroundColor: colors.paper,
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 6,
  },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  statusText: {
    textTransform: "capitalize",
    color: colors.green,
    fontWeight: "800",
    fontSize: 17,
  },
  bodyText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
});
