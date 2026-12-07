import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { AppText, Card, EmptyState, PrimaryButton } from "../components";
import { Backdrop } from "../components/Backdrop";
import { BackPill, LargeTitle, useScrollHeader } from "../components/Screen";
import { EventDialog } from "../components/EventDialog";
import { useSettings } from "../context/SettingsContext";
import {
  createEvent,
  deleteEvent,
  getEvent,
  getEvents,
  EventsError,
} from "../services/events";
import type { EventItem } from "../types/event";
import type { RootStackParamList } from "../types/navigation";
import type { TranslationKey } from "../i18n/translations";

type Props = NativeStackScreenProps<RootStackParamList, "Events">;
type Translate = ReturnType<typeof useSettings>["t"];
function errorText(error: unknown, t: Translate) {
  if (!(error instanceof EventsError)) return t("eventsNetwork");
  if (error.status === 404) return t("eventsNotFound");
  if (error.status === 400) return t("eventsInvalidInput");
  const keys = {
    network: "eventsNetwork",
    timeout: "eventsTimeout",
    invalid: "eventsInvalidReply",
    http: "eventsHttpError",
  } as const;
  return t(keys[error.kind], { status: error.status });
}
const EventRow = memo(function EventRow({
  item,
  onDetails,
  onDelete,
  busy,
}: {
  item: EventItem;
  onDetails: (item: EventItem) => void;
  onDelete: (item: EventItem) => void;
  busy: boolean;
}) {
  const { t, colors } = useSettings();
  return (
    <Card style={styles.row}>
      <View style={styles.rowTop}>
        <View style={[styles.icon, { backgroundColor: colors.iconBackground }]}>
          <Ionicons name="calendar-outline" size={25} color={colors.primary} />
        </View>
        <View style={styles.flex}>
          <AppText variant="headline">{item.title}</AppText>
          <AppText variant="footnote" color="muted">
            #{item.id} · {t("eventsSeatCount", { count: item.seats })}
          </AppText>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("eventsDetails")}: ${item.title}`}
          disabled={busy}
          onPress={() => onDetails(item)}
          style={styles.smallButton}
        >
          <AppText color="primary">{t("eventsDetails")} →</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("eventsDelete")}: ${item.title}`}
          disabled={busy}
          onPress={() => onDelete(item)}
          style={styles.smallButton}
        >
          <Ionicons name="trash-outline" size={21} color={colors.danger} />
        </Pressable>
      </View>
    </Card>
  );
});
export function EventsScreen({ navigation }: Props) {
  const { t, colors, scale } = useSettings();
  const header = useScrollHeader({ withBack: true });
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<TranslationKey | null>(null);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<"create" | "details" | "delete" | null>(
    null,
  );
  const [selected, setSelected] = useState<EventItem | null>(null);
  const [title, setTitle] = useState("");
  const [seats, setSeats] = useState("");
  const [validation, setValidation] = useState(false);
  const [operationError, setOperationError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const action = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    try {
      const data = await getEvents(controller.signal);
      if (!controller.signal.aborted) setEvents(data);
    } catch (e) {
      if (!controller.signal.aborted) setError(e);
    } finally {
      if (!controller.signal.aborted && mounted.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
      request.current?.abort();
      action.current?.abort();
    };
  }, [load]);
  const close = () => {
    if (action.current) return;
    setDialog(null);
    setOperationError(null);
    setSelected(null);
  };
  const openDelete = useCallback((item: EventItem) => {
    setSelected(item);
    setOperationError(null);
    setDialog("delete");
  }, []);
  const details = useCallback(async (item: EventItem) => {
    if (action.current) return;
    const controller = new AbortController();
    action.current = controller;
    setSelected(null);
    setDialog("details");
    setBusy(true);
    setOperationError(null);
    try {
      const value = await getEvent(item.id, controller.signal);
      if (mounted.current) setSelected(value);
    } catch (e) {
      if (mounted.current) setOperationError(e);
    } finally {
      action.current = null;
      if (mounted.current) setBusy(false);
    }
  }, []);
  const validTitle = title.trim().length > 0 && title.trim().length <= 120;
  const validSeats =
    /^\d+$/.test(seats.trim()) &&
    Number.isSafeInteger(Number(seats)) &&
    Number(seats) <= 1_000_000;
  async function mutate() {
    if (action.current) return;
    if (dialog === "create") {
      setValidation(true);
      if (!validTitle || !validSeats) return;
    }
    const controller = new AbortController();
    action.current = controller;
    setBusy(true);
    setOperationError(null);
    setNotice(null);
    try {
      if (dialog === "create")
        await createEvent(title.trim(), Number(seats), controller.signal);
      else if (selected) await deleteEvent(selected.id, controller.signal);
      if (!mounted.current) return;
      setNotice(dialog === "create" ? "eventsCreated" : "eventsDeleted");
      setDialog(null);
      setSelected(null);
      setQuery("");
      await load(); // failure here is shown separately; a successful mutation is never retried automatically
    } catch (e) {
      if (mounted.current) setOperationError(e);
    } finally {
      action.current = null;
      if (mounted.current) setBusy(false);
    }
  }
  const visible = useMemo(
    () =>
      events.filter((item) =>
        item.title
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase()),
      ),
    [events, query],
  );
  const renderItem = useCallback(
    ({ item }: { item: EventItem }) => (
      <EventRow
        item={item}
        onDetails={details}
        onDelete={openDelete}
        busy={busy}
      />
    ),
    [details, openDelete, busy],
  );
  const inputStyle = [
    styles.input,
    {
      color: colors.text,
      backgroundColor: colors.input,
      borderColor: colors.separator,
      fontSize: scale(17),
    },
  ];
  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Backdrop />
      <FlatList
        data={error ? [] : visible}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id)}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, header.contentStyle]}
        refreshing={loading}
        onRefresh={() => {
          if (!busy) void load();
        }}
        ListHeaderComponent={
          <View style={styles.heading}>
            <LargeTitle
              title={t("eventsTitle")}
              subtitle={t("eventsSubtitle")}
              scrollY={header.scrollY}
            />
            <PrimaryButton
              title={t("eventsAdd")}
              onPress={() => {
                setTitle("");
                setSeats("");
                setValidation(false);
                setOperationError(null);
                setDialog("create");
              }}
              disabled={busy}
            />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("eventsSearch")}
              accessibilityLabel={t("eventsSearch")}
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void load()}
                disabled={loading || busy}
                style={styles.smallButton}
              >
                <AppText color="primary">{t("eventsRefresh")}</AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.navigate("EventsLab")}
                style={styles.smallButton}
              >
                <AppText variant="footnote" color="muted">
                  {t("eventsTools")}
                </AppText>
              </Pressable>
            </View>
            {notice && (
              <AppText color="success" accessibilityLiveRegion="polite">
                {t(notice)}
              </AppText>
            )}
            {loading && (
              <View style={styles.loading} accessibilityLiveRegion="polite">
                <ActivityIndicator color={colors.primary} />
                <AppText color="muted">{t("eventsLoading")}</AppText>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          loading ? null : error ? (
            <EmptyState
              icon="cloud-offline-outline"
              title={t("eventsLoadError")}
              message={errorText(error, t)}
              actionLabel={t("eventsRetry")}
              onAction={() => void load()}
            />
          ) : (
            <EmptyState
              title={t(query ? "eventsNoMatch" : "eventsEmpty")}
              message={query ? undefined : t("eventsEmptyHint")}
              actionLabel={t("eventsRefresh")}
              onAction={() => {
                setQuery("");
                void load();
              }}
            />
          )
        }
      />
      <BackPill onPress={() => navigation.goBack()} />
      {dialog && (
        <EventDialog
          title={t(
            dialog === "create"
              ? "eventsAdd"
              : dialog === "delete"
                ? "eventsDeleteTitle"
                : "eventsDetails",
          )}
          onClose={close}
          busy={busy}
        >
          {dialog === "create" && (
            <>
              <AppText variant="headline">{t("eventsName")}</AppText>
              <TextInput
                autoFocus
                value={title}
                onChangeText={setTitle}
                editable={!busy}
                maxLength={120}
                accessibilityLabel={t("eventsName")}
                style={inputStyle}
              />
              {validation && !validTitle && (
                <AppText color="danger">{t("eventsNameError")}</AppText>
              )}
              <AppText variant="headline">{t("eventsSeats")}</AppText>
              <TextInput
                value={seats}
                onChangeText={setSeats}
                editable={!busy}
                keyboardType="number-pad"
                maxLength={12}
                accessibilityLabel={t("eventsSeats")}
                style={inputStyle}
              />
              {validation && !validSeats && (
                <AppText color="danger">{t("eventsSeatsError")}</AppText>
              )}
            </>
          )}
          {dialog === "details" &&
            (busy ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              selected && (
                <>
                  <AppText variant="title2">{selected.title}</AppText>
                  <AppText variant="footnote" color="muted">
                    #{selected.id}
                  </AppText>
                  <AppText>
                    {t("eventsSeatCount", { count: selected.seats })}
                  </AppText>
                </>
              )
            ))}
          {dialog === "delete" && selected && (
            <AppText>
              {t("eventsDeleteHint", { title: selected.title })}
            </AppText>
          )}
          {!!operationError && (
            <AppText color="danger" accessibilityLiveRegion="polite">
              {errorText(operationError, t)}
            </AppText>
          )}
          {dialog !== "details" && (
            <PrimaryButton
              title={t(dialog === "create" ? "eventsAdd" : "eventsDelete")}
              variant={dialog === "delete" ? "danger" : "primary"}
              loading={busy}
              onPress={() => void mutate()}
            />
          )}
        </EventDialog>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20 },
  heading: { gap: 14, marginBottom: 18 },
  row: { marginBottom: 14 },
  rowTop: { flexDirection: "row", gap: 14, alignItems: "center" },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  smallButton: {
    minHeight: 44,
    minWidth: 44,
    padding: 8,
    justifyContent: "center",
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 16,
  },
  loading: { flexDirection: "row", gap: 10, alignItems: "center" },
});
