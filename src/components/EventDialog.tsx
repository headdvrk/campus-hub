import React, { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSettings } from "../context/SettingsContext";
import { AppText } from "./AppText";
import { PrimaryButton } from "./PrimaryButton";
export function EventDialog({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const { colors, t } = useSettings();
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.overlay}
      >
        <View
          style={[styles.panel, { backgroundColor: colors.elevated }]}
          accessibilityViewIsModal
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <AppText variant="title2" accessibilityRole="header">
              {title}
            </AppText>
            {children}
            <PrimaryButton
              title={t("eventsClose")}
              variant="tinted"
              onPress={onClose}
              disabled={busy}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  panel: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "90%",
    borderRadius: 24,
    overflow: "hidden",
  },
  content: { padding: 24, gap: 16 },
});
