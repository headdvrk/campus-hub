import React, { memo, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, PrimaryButton } from "../components";
import { useSettings } from "../context/SettingsContext";
import { getEvents } from "../services/events";
import type { RootStackParamList } from "../types/navigation";
import type { EventItem } from "../types/event";

const sample: EventItem[] = Array.from({ length: 500 }, (_, i) => ({
  id: i + 1,
  title: `Event ${i + 1}`,
  seats: 20,
}));
const Row = memo(function Row({ item }: { item: EventItem }) {
  const { colors, t } = useSettings();
  return (
    <View
      testID="benchmark-row"
      style={[
        styles.row,
        { backgroundColor: colors.card, borderColor: colors.separator },
      ]}
    >
      <AppText variant="headline" numberOfLines={1}>
        {item.title}
      </AppText>
      <AppText>{t("eventsSeatCount", { count: item.seats })}</AppText>
    </View>
  );
});
const renderRow = ({ item }: { item: EventItem }) => <Row item={item} />;
const key = (item: EventItem) => String(item.id);
function SampleList({
  mode,
  onMeasured,
}: {
  mode: "ScrollView" | "FlatList";
  onMeasured: (ms: number) => void;
}) {
  const start = useRef(performance.now());
  const measured = useRef(false);
  function onLayout() {
    if (measured.current) return;
    measured.current = true;
    const ms = Math.round((performance.now() - start.current) * 100) / 100;
    console.info(
      "[list-layout]",
      JSON.stringify({ mode, count: 500, durationMs: ms }),
    );
    onMeasured(ms);
  }
  return (
    <View style={styles.flex} onLayout={onLayout} testID="benchmark-list">
      {mode === "ScrollView" ? (
        <ScrollView>
          {sample.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ScrollView>
      ) : (
        <FlatList
          data={sample}
          renderItem={renderRow}
          keyExtractor={key}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          getItemLayout={(_data, index) => ({
            length: 88,
            offset: 88 * index,
            index,
          })}
        />
      )}
    </View>
  );
}
export function EventsLabScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, "EventsLab">) {
  const { colors, t } = useSettings();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<"ScrollView" | "FlatList">("FlatList");
  const [run, setRun] = useState(0);
  const [layoutMs, setLayoutMs] = useState<number | null>(null);
  const [times, setTimes] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function measure() {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setFailed(false);
    setTimes([]);
    const samples: number[] = [];
    try {
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        await getEvents(current.signal);
        samples.push(Math.round((performance.now() - start) * 100) / 100);
        if (!current.signal.aborted) setTimes([...samples]);
      }
    } catch {
      if (!current.signal.aborted) setFailed(true);
    } finally {
      controller.current = null;
      if (!current.signal.aborted) setBusy(false);
    }
  }
  function remount(next = mode) {
    setMode(next);
    setLayoutMs(null);
    setRun((value) => value + 1);
  }
  const median =
    times.length === 5 ? [...times].sort((a, b) => a - b)[2] : null;
  return (
    <View
      style={[
        styles.flex,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <ScrollView style={styles.controls} contentContainerStyle={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.back}
        >
          <AppText color="primary">‹ {t("back")}</AppText>
        </Pressable>
        <AppText variant="title2">{t("perfTitle")}</AppText>
        <AppText variant="caption" color="muted">
          {t("perfHint")}
        </AppText>
        <View style={styles.tabs}>
          {(["ScrollView", "FlatList"] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === value }}
              onPress={() => remount(value)}
              style={[
                styles.tab,
                {
                  backgroundColor:
                    mode === value ? colors.iconBackground : colors.input,
                },
              ]}
            >
              <AppText color="primary">{value}</AppText>
            </Pressable>
          ))}
        </View>
        <PrimaryButton
          title={t("perfRun")}
          variant="tinted"
          onPress={() => remount()}
        />
        <AppText testID="layout-result" variant="caption">
          {layoutMs === null ? "…" : t("perfLayout", { ms: layoutMs })}
        </AppText>
        <AppText variant="caption" color="muted">
          {t("perfListHint")}
        </AppText>
        <PrimaryButton
          title={t("perfMeasure")}
          loading={busy}
          onPress={() => void measure()}
        />
        <AppText testID="api-results" variant="caption">
          {times.join(" / ")}
          {median !== null ? ` · ${t("perfMedian", { ms: median })}` : ""}
        </AppText>
        {failed && <AppText color="danger">{t("eventsLoadError")}</AppText>}
        <AppText variant="caption" color="muted">
          {t("perfApiHint")}
        </AppText>
      </ScrollView>
      <SampleList key={`${mode}-${run}`} mode={mode} onMeasured={setLayoutMs} />
    </View>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: { flexGrow: 0, maxHeight: "58%" },
  header: { gap: 10, paddingHorizontal: 20, paddingBottom: 16 },
  back: { minHeight: 40, justifyContent: "center" },
  tabs: { flexDirection: "row", gap: 10 },
  tab: { flex: 1, padding: 12, borderRadius: 12, alignItems: "center" },
  row: { height: 88, padding: 16, borderBottomWidth: 1, gap: 4 },
});
