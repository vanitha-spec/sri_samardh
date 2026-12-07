import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { colors } from "../../components/ShopUI";
import { useShop } from "../../context/ShopContext";

export default function ChatScreen() {
  const router = useRouter();
  const { text, chatMessages, chatBusy, chatError, sendChat } = useShop();
  const [message, setMessage] = useState("");

  function submit(value = message) {
    if (!value.trim() || chatBusy) return;
    setMessage("");
    void sendChat(value);
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={72}
    >
      <View style={styles.content}>
        <Text style={styles.title}>{text.chat}</Text>
        <Text style={styles.mutedText}>{text.chatIntro}</Text>
        <Text style={styles.privacyNotice}>{text.chatPrivacy}</Text>
        <View style={styles.quickReplies}>
          {["Show biscuits", "Today's bakery"].map((reply) => (
            <Pressable
              key={reply}
              style={styles.quickReply}
              onPress={() => submit(reply)}
              disabled={chatBusy}
            >
              <Text style={styles.quickReplyText}>{reply}</Text>
            </Pressable>
          ))}
          <Pressable
            style={styles.quickReply}
            onPress={() => router.push("/(tabs)/track")}
          >
            <Text style={styles.quickReplyText}>{text.trackOrder}</Text>
          </Pressable>
        </View>
        <ScrollView
          style={styles.history}
          contentContainerStyle={styles.historyContent}
          keyboardShouldPersistTaps="handled"
        >
          {chatMessages.length === 0 && (
            <View style={styles.assistantBubble}>
              <Text style={styles.chatText}>{text.chatIntro}</Text>
            </View>
          )}
          {chatMessages.map((chatMessage) => (
            <View
              key={chatMessage.id}
              style={[
                styles.bubble,
                chatMessage.role === "user" ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text
                style={[
                  styles.chatText,
                  chatMessage.role === "user" && styles.userChatText,
                ]}
              >
                {chatMessage.text}
              </Text>
            </View>
          ))}
          {chatBusy && <ActivityIndicator color={colors.green} />}
        </ScrollView>
        {!!chatError && <Text style={styles.errorText}>{chatError}</Text>}
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel={text.chatPlaceholder}
            value={message}
            onChangeText={setMessage}
            onSubmitEditing={() => submit()}
            placeholder={text.chatPlaceholder}
            placeholderTextColor={colors.muted}
            returnKeyType="send"
            maxLength={600}
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            disabled={chatBusy || !message.trim()}
            onPress={() => submit()}
            style={[
              styles.sendButton,
              (!message.trim() || chatBusy) && styles.disabledButton,
            ]}
          >
            <Text style={styles.sendText}>{text.send}</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, padding: 18, gap: 12 },
  title: { color: colors.ink, fontSize: 23, fontWeight: "800" },
  mutedText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  privacyNotice: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  quickReplies: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  quickReply: {
    backgroundColor: colors.greenLight,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  quickReplyText: { color: colors.green, fontSize: 11, fontWeight: "700" },
  history: { flex: 1 },
  historyContent: { flexGrow: 1, gap: 9, paddingVertical: 8, justifyContent: "flex-end" },
  bubble: { maxWidth: "88%", borderRadius: 14, padding: 11 },
  assistantBubble: { alignSelf: "flex-start", backgroundColor: colors.paper },
  userBubble: { alignSelf: "flex-end", backgroundColor: colors.green },
  chatText: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  userChatText: { color: colors.paper },
  errorText: { color: colors.red, fontSize: 13, lineHeight: 19 },
  composer: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1,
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
  sendButton: {
    backgroundColor: colors.green,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 11,
  },
  sendText: { color: colors.paper, fontSize: 14, fontWeight: "800" },
  disabledButton: { backgroundColor: "#b9b3a9" },
});
