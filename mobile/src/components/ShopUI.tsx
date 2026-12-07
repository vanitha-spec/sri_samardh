import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Product } from "../lib/types";

export const colors = {
  brown: "#4b2d1f",
  cream: "#fffaf1",
  paper: "#ffffff",
  green: "#496b42",
  greenLight: "#eaf1e5",
  honey: "#e9b85e",
  ink: "#2c2823",
  muted: "#777168",
  line: "#e8dfd2",
  red: "#a83232",
};

export const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.disabledButton,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  multiline = false,
  keyboardType,
  autoCapitalize,
  autoCorrect,
  maxLength,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  keyboardType?: "default" | "phone-pad" | "email-address";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoCorrect?: boolean;
  maxLength?: number;
  placeholder?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[styles.input, multiline && styles.multilineInput]}
      />
    </View>
  );
}

export function ProductCard({
  product,
  categoryName,
  addLabel,
  unavailableLabel,
  unpricedLabel,
  onAdd,
}: {
  product: Product;
  categoryName: string;
  addLabel: string;
  unavailableLabel: string;
  unpricedLabel: string;
  onAdd: () => void;
}) {
  const canAdd = product.in_stock && product.price !== null;
  return (
    <View style={styles.productCard}>
      {product.image_url ? (
        <Image source={{ uri: product.image_url }} style={styles.productImage} />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Text style={styles.imageEmoji}>
            {/drink|beverage|dairy|tea|coffee/i.test(categoryName) ? "☕" : "🥨"}
          </Text>
        </View>
      )}
      <View style={styles.productInfo}>
        <Text style={styles.productCategory}>{categoryName}</Text>
        <Text style={styles.productName}>{product.name}</Text>
        {!!product.size_variant && (
          <Text style={styles.mutedText}>{product.size_variant}</Text>
        )}
        {!!product.description && (
          <Text style={styles.productDescription} numberOfLines={2}>
            {product.description}
          </Text>
        )}
        <View style={styles.productBottom}>
          <View>
            {product.price !== null ? (
              <Text style={styles.priceText}>{money.format(product.price)}</Text>
            ) : (
              <Text style={styles.unpricedText}>{unpricedLabel}</Text>
            )}
            {!product.in_stock && (
              <Text style={styles.unpricedText}>{unavailableLabel}</Text>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${addLabel} ${product.name}`}
            disabled={!canAdd}
            onPress={onAdd}
            style={[styles.addButton, !canAdd && styles.disabledButton]}
          >
            <Text style={styles.addButtonText}>{addLabel}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonText: { color: colors.paper, fontWeight: "800", fontSize: 14 },
  secondaryButton: { backgroundColor: colors.greenLight },
  secondaryButtonText: { color: colors.green },
  disabledButton: { backgroundColor: "#b9b3a9" },
  field: { gap: 6 },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  input: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 11,
    color: colors.ink,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  multilineInput: { minHeight: 84, textAlignVertical: "top" },
  productCard: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
    flexDirection: "row",
    minHeight: 145,
  },
  productImage: { width: 110, backgroundColor: "#f2eadc" },
  imagePlaceholder: {
    width: 94,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f2eadc",
  },
  imageEmoji: { fontSize: 35 },
  productInfo: { flex: 1, padding: 12, justifyContent: "center", gap: 3 },
  productCategory: { color: colors.green, fontWeight: "700", fontSize: 10 },
  productName: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  productDescription: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  mutedText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  productBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 7,
  },
  priceText: { color: colors.brown, fontSize: 15, fontWeight: "800" },
  unpricedText: { color: colors.muted, fontSize: 10, marginTop: 2 },
  addButton: {
    backgroundColor: colors.green,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addButtonText: { color: colors.paper, fontSize: 12, fontWeight: "800" },
});
