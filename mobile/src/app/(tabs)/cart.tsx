import { useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Button, colors, Field, money } from "../../components/ShopUI";
import { useShop } from "../../context/ShopContext";
import { SHOP_ADDRESS, SHOP_DIRECTIONS_URL } from "../../lib/shop";

type PaymentMethod = "cash_at_pickup" | "upi_at_pickup";

export default function CartScreen() {
  const router = useRouter();
  const {
    text,
    cart,
    cartReady,
    setQuantity,
    total,
    receipt,
    clearReceipt,
    placeOrder,
  } = useShop();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("cash_at_pickup");

  async function submitOrder() {
    setErrorMessage("");
    if (
      !customerName.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      phone.trim().replace(/\D/g, "").length < 10
    ) {
      setErrorMessage("Enter your name, a valid email address, and phone number.");
      return;
    }
    setSubmitting(true);
    try {
      await placeOrder({
        customerName,
        email,
        phone,
        notes,
        paymentMethod,
      });
      setCheckoutOpen(false);
      setCustomerName("");
      setEmail("");
      setPhone("");
      setNotes("");
    } catch (error) {
      console.error("Order submission failed.", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Your order could not be submitted.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function openDirections() {
    try {
      await Linking.openURL(SHOP_DIRECTIONS_URL);
    } catch (error) {
      console.error("Could not open store directions.", error);
      setErrorMessage("Store directions could not be opened on this device.");
    }
  }

  if (!cartReady) {
    return (
      <View style={styles.center}>
        <Text style={styles.mutedText}>{text.loading}</Text>
      </View>
    );
  }

  if (receipt) {
    return (
      <ScrollView contentContainerStyle={styles.section}>
        <View style={styles.successCard}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={styles.sectionTitle}>{text.orderPlaced}</Text>
          <Text style={styles.bodyText}>{text.orderId}: {receipt.id}</Text>
          <Text style={styles.bodyText}>
            {text.estimatedTotal}: {money.format(receipt.total)}
          </Text>
          <Text style={styles.bodyText}>
            {text.payAtStore}: {receipt.paymentMethod === "upi_at_pickup" ? text.upi : text.cash}
          </Text>
          <Text style={styles.notice}>{text.noOnlinePayment}</Text>
          <Text style={styles.bodyText}>{SHOP_ADDRESS}</Text>
          {!!errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}
          <Button title={text.directions} onPress={() => void openDirections()} />
          <Button
            title={text.trackOrder}
            secondary
            onPress={() => {
              clearReceipt();
              router.push({ pathname: "/(tabs)/track", params: { id: receipt.id } });
            }}
          />
          <Button
            title={text.shop}
            secondary
            onPress={() => {
              clearReceipt();
              router.replace("/");
            }}
          />
        </View>
      </ScrollView>
    );
  }

  if (cart.length === 0) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{text.cart}</Text>
        <Text style={styles.mutedText}>{text.emptyCart}</Text>
        <Button title={text.shop} onPress={() => router.replace("/")} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.section} keyboardShouldPersistTaps="handled">
      <Text style={styles.sectionTitle}>{checkoutOpen ? text.checkout : text.cart}</Text>
      {!checkoutOpen ? (
        <>
          {cart.map((line) => (
            <View style={styles.cartLine} key={line.id}>
              <View style={styles.lineInfo}>
                <Text style={styles.productName}>{line.name}</Text>
                {!!line.size_variant && (
                  <Text style={styles.mutedText}>{line.size_variant}</Text>
                )}
                <Text style={styles.priceText}>
                  {money.format(line.price * line.quantity)}
                </Text>
              </View>
              <View style={styles.quantityControl}>
                <Text
                  accessibilityRole="button"
                  accessibilityLabel={`Remove one ${line.name}`}
                  onPress={() => setQuantity(line.id, line.quantity - 1)}
                  style={styles.quantityButton}
                >
                  −
                </Text>
                <Text style={styles.quantityValue}>{line.quantity}</Text>
                <Text
                  accessibilityRole="button"
                  accessibilityLabel={`Add one ${line.name}`}
                  onPress={() => setQuantity(line.id, line.quantity + 1)}
                  style={styles.quantityButton}
                >
                  +
                </Text>
              </View>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={styles.totalText}>{text.estimatedTotal}</Text>
            <Text style={styles.totalText}>{money.format(total)}</Text>
          </View>
          <Text style={styles.notice}>
            Submit your cart before visiting so the shop can prepare your pickup order.
          </Text>
          <Button title={text.checkout} onPress={() => setCheckoutOpen(true)} />
        </>
      ) : (
        <>
          <Field label={text.name} value={customerName} onChangeText={setCustomerName} maxLength={120} />
          <Field label={text.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} />
          <Field label={text.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={18} />
          <Field label={text.notes} value={notes} onChangeText={setNotes} multiline maxLength={1000} />
          <Text style={styles.fieldLabel}>{text.payAtStore}</Text>
          <View style={styles.paymentRow}>
            {([
              ["cash_at_pickup", text.cash],
              ["upi_at_pickup", text.upi],
            ] as const).map(([method, label]) => (
              <Text
                accessibilityRole="button"
                accessibilityState={{ selected: paymentMethod === method }}
                key={method}
                onPress={() => setPaymentMethod(method)}
                style={[
                  styles.paymentOption,
                  paymentMethod === method && styles.paymentSelected,
                  paymentMethod === method && styles.paymentSelectedText,
                ]}
              >
                {label}
              </Text>
            ))}
          </View>
          <Text style={styles.totalText}>
            {text.estimatedTotal}: {money.format(total)}
          </Text>
          <Text style={styles.notice}>
            {text.noOnlinePayment}
          </Text>
          <Text style={styles.notice}>{text.contactPrivacy}</Text>
          {!!errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}
          <Button
            title={submitting ? "Sending…" : text.placeOrder}
            disabled={submitting}
            onPress={() => void submitOrder()}
          />
          <Button title="Back to cart" secondary onPress={() => setCheckoutOpen(false)} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { flexGrow: 1, padding: 18, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  sectionTitle: { color: colors.ink, fontSize: 23, fontWeight: "800" },
  mutedText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  bodyText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  notice: { color: colors.muted, fontSize: 12, lineHeight: 18, marginVertical: 4 },
  errorText: { color: colors.red, fontSize: 13, lineHeight: 19 },
  cartLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  lineInfo: { flex: 1, gap: 3 },
  productName: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  priceText: { color: colors.brown, fontSize: 15, fontWeight: "800" },
  quantityControl: { flexDirection: "row", alignItems: "center", gap: 10 },
  quantityButton: {
    color: colors.green,
    backgroundColor: colors.greenLight,
    borderRadius: 9,
    overflow: "hidden",
    textAlign: "center",
    textAlignVertical: "center",
    width: 32,
    height: 32,
    lineHeight: 32,
    fontSize: 20,
    fontWeight: "700",
  },
  quantityValue: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12 },
  totalText: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  paymentRow: { flexDirection: "row", gap: 8 },
  paymentOption: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    borderRadius: 11,
    paddingVertical: 12,
    paddingHorizontal: 8,
    textAlign: "center",
    color: colors.ink,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "700",
  },
  paymentSelected: { backgroundColor: colors.green, borderColor: colors.green },
  paymentSelectedText: { color: colors.paper },
  successCard: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
    gap: 12,
  },
  successIcon: {
    alignSelf: "center",
    textAlign: "center",
    color: colors.paper,
    backgroundColor: colors.green,
    width: 40,
    height: 40,
    lineHeight: 40,
    borderRadius: 20,
    overflow: "hidden",
    fontSize: 23,
    fontWeight: "800",
  },
});
