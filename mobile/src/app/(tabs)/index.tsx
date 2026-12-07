import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button, colors, ProductCard } from "../../components/ShopUI";
import { useShop } from "../../context/ShopContext";

export default function ShopScreen() {
  const {
    text,
    categories,
    products,
    catalogLoading,
    catalogError,
    refreshCatalog,
    addProduct,
  } = useShop();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      const inCategory = categoryId === null || product.category_id === categoryId;
      const searchable = [
        product.name,
        product.size_variant,
        product.description ?? "",
        ...(product.synonyms ?? []),
        categoryNames.get(product.category_id) ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase();
      return inCategory && (!query || searchable.includes(query));
    });
  }, [categoryId, categoryNames, products, search]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>SRI SAMARDH · TEA · BAKERY · SNACKS</Text>
        <Text style={styles.heroTitle}>{text.tagline}</Text>
        <Text style={styles.heroCopy}>
          A comforting cup and your favourite counter treats, made part of your day.
        </Text>
        <View style={styles.signatureCard}>
          <Text style={styles.signatureIcon}>☕</Text>
          <View style={styles.signatureCopy}>
            <Text style={styles.signatureTitle}>Jaggery Tea</Text>
            <Text style={styles.signatureCaption}>{text.signature}</Text>
          </View>
        </View>
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{text.browse}</Text>
        <TextInput
          accessibilityLabel={text.search}
          value={search}
          onChangeText={setSearch}
          placeholder={text.search}
          placeholderTextColor={colors.muted}
          style={styles.search}
        />
        <Text style={styles.sectionLabel}>{text.categories}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <Pressable
            onPress={() => setCategoryId(null)}
            style={[styles.chip, categoryId === null && styles.selectedChip]}
          >
            <Text style={[styles.chipText, categoryId === null && styles.selectedChipText]}>
              {text.all}
            </Text>
          </Pressable>
          {categories.map((category) => (
            <Pressable
              key={category.id}
              onPress={() =>
                setCategoryId(categoryId === category.id ? null : category.id)
              }
              style={[styles.chip, categoryId === category.id && styles.selectedChip]}
            >
              <Text
                style={[
                  styles.chipText,
                  categoryId === category.id && styles.selectedChipText,
                ]}
              >
                {category.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {catalogLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.green} />
            <Text style={styles.mutedText}>{text.loading}</Text>
          </View>
        ) : catalogError ? (
          <View style={styles.noticeCard}>
            <Text style={styles.errorText}>{catalogError}</Text>
            <Button title={text.retry} onPress={() => void refreshCatalog()} />
          </View>
        ) : visibleProducts.length ? (
          visibleProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={categoryNames.get(product.category_id) ?? "Menu"}
              addLabel={text.add}
              unavailableLabel={text.unavailable}
              unpricedLabel={text.unpriced}
              onAdd={() => addProduct(product)}
            />
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🫖</Text>
            <Text style={styles.mutedText}>
              {products.length === 0 ? text.menuEmpty : text.emptySearch}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingBottom: 16 },
  hero: {
    backgroundColor: colors.brown,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 25,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  eyebrow: { color: colors.honey, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  heroTitle: {
    color: colors.cream,
    fontSize: 29,
    fontWeight: "800",
    lineHeight: 36,
    marginTop: 10,
    maxWidth: 340,
  },
  heroCopy: { color: "#e4d8c8", fontSize: 14, lineHeight: 21, marginTop: 8 },
  signatureCard: {
    backgroundColor: "#5b3928",
    borderColor: "#735640",
    borderWidth: 1,
    borderRadius: 15,
    padding: 14,
    marginTop: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  signatureIcon: { fontSize: 31 },
  signatureCopy: { flex: 1 },
  signatureTitle: { color: colors.cream, fontWeight: "800", fontSize: 17 },
  signatureCaption: { color: "#e4d8c8", fontSize: 12, marginTop: 3 },
  section: { padding: 18, gap: 12 },
  sectionTitle: { color: colors.ink, fontSize: 23, fontWeight: "800" },
  sectionLabel: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  search: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 14,
    color: colors.ink,
    fontSize: 15,
  },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 8,
    backgroundColor: colors.paper,
  },
  selectedChip: { backgroundColor: colors.green, borderColor: colors.green },
  chipText: { color: colors.ink, fontSize: 12, fontWeight: "600" },
  selectedChipText: { color: colors.paper },
  centered: { alignItems: "center", gap: 10, paddingVertical: 35 },
  mutedText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  emptyState: { alignItems: "center", paddingVertical: 38, gap: 10 },
  emptyEmoji: { fontSize: 38 },
  noticeCard: { backgroundColor: colors.paper, padding: 15, borderRadius: 14, gap: 12 },
  errorText: { color: colors.red, fontSize: 13, lineHeight: 19 },
});
