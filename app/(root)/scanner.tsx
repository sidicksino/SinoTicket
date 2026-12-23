import { Button, RoundButton } from "@/components/ui/Button";
import { Holes } from "@/components/ui/Holes";
import { Icon } from "@/components/ui/Icon";
import { PosterText, PosterTitle } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Screen, TopBar } from "@/components/ui/Screen";
import { Txt } from "@/components/ui/Txt";
import { OnPaper } from "@/context/ThemeContext";
import { useOnline } from "@/context/OnlineContext";
import { api, useApiMutation } from "@/lib/convex";
import { good, wrong } from "@/lib/haptics";
import { GUTTER, INK, papers, type Paper } from "@/theme/tokens";
import { Canvas, Path } from "@shopify/react-native-skia";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useKeepAwake } from "expo-keep-awake";
import * as Linking from "expo-linking";
import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Kind = "ok" | "used" | "refunded" | "unknown" | "failed" | "forbidden" | "offline";
type Verdict = { kind: Kind; event?: string; seat?: number };

const PAPER: Record<Kind, Paper> = { ok: "pelouse", used: "tomate", refunded: "tomate", unknown: "tomate", failed: "soleil", forbidden: "soleil", offline: "soleil" };
const ANSWERS: Record<string, Kind> = { "Already used": "used", "Ticket was refunded": "refunded", "Invalid ticket": "unknown" };

/** The green sheet leaves by itself, so that the queue keeps moving. A refusal stays until you have seen it. */
const WELCOME = 2000;
/** The ticket that was just checked is still in front of the camera. It counts again once it has been away this long. */
const AWAY = 2500;

export default function Scanner() {
  const { t } = useTranslation();
  const [permission, ask, check] = useCameraPermissions();
  useEffect(() => {
    const app = AppState.addEventListener("change", (state) => state === "active" && void check());
    return () => app.remove();
  }, [check]);

  const frame = useFrame();
  if (!permission) return <Screen house>{null}</Screen>;
  if (permission.granted) return <Scan frame={frame} />;
  const { left, top, size } = frame;
  return (
    <Screen house>
      <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Corners frame={frame} />
      </Canvas>
      <TopBar cross title={t("scanner.title")} />
      <View style={[styles.wait, { left, top, width: size, height: size }]}>
        <PosterTitle width={size - 64} maxHeight={150} maxLines={3}>
          {t("scanner.permissionTitle")}
        </PosterTitle>
      </View>
      <View style={[styles.words, { top: top + size + 24, gap: 20 }]}>
        <Txt align="center">{t("scanner.permissionText")}</Txt>
        {permission.canAskAgain ? <Button label={t("scanner.permissionAction")} icon="camera" onPress={ask} /> : <Button label={t("scanner.settings")} onPress={() => void Linking.openSettings()} />}
      </View>
    </Screen>
  );
}

type Frame = { left: number; top: number; size: number; width: number; height: number };

/** Where the code has to be. The same place before and after the camera is allowed. */
function useFrame(): Frame {
  const { width, height } = useWindowDimensions();
  const size = Math.round(Math.min(width - 88, height * 0.42, 320));
  return { left: (width - size) / 2, top: Math.round((height - size) * 0.4), size, width, height };
}

const Corners = ({ frame }: { frame: Frame }) => <Path path={corners(frame.left, frame.top, frame.size)} style="stroke" strokeWidth={5} strokeCap="round" color="#FFFFFF" />;

function Scan({ frame }: { frame: Frame }) {
  useKeepAwake();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { left, top, size, width, height } = frame;
  const focused = useIsFocused();
  const online = useOnline();
  const verify = useApiMutation(api.tickets.verify);
  const [torch, setTorch] = useState(false);
  const [checking, setChecking] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [welcomed, setWelcomed] = useState(0);
  const last = useRef({ code: "", at: 0 });
  const busy = useRef(false);

  const say = (next: Verdict) => {
    if (next.kind === "ok") {
      good();
      setWelcomed((n) => n + 1);
    } else wrong();
    setVerdict(next);
  };

  const onScan = async ({ data }: Pick<BarcodeScanningResult, "data">) => {
    const now = Date.now();
    // Tickets of the first version carried the address of a page, with the code at its end.
    const code = data.split("/verify/").pop()!.trim();
    if (code === last.current.code) {
      const away = now - last.current.at > AWAY;
      last.current.at = now;
      if (!away) return;
    }
    if (busy.current || verdict || !code) return;
    last.current = { code, at: now };
    // Offline, the answer would come much later, when nobody is waiting for it, and the ticket would count as used.
    if (!online) return say({ kind: "offline" });
    busy.current = true;
    setChecking(true);
    try {
      const answer = await verify({ qr: code });
      say(answer.valid ? { kind: "ok", event: answer.ticket?.event_id?.title, seat: answer.ticket?.seat_id?.number } : { kind: ANSWERS[answer.message] ?? "unknown" });
    } catch (error) {
      say({ kind: /forbidden|unauthorized/i.test(String(error)) ? "forbidden" : "failed" });
    }
    busy.current = false;
    setChecking(false);
  };

  const next = () => setVerdict(null);
  const welcome = verdict?.kind === "ok";
  useEffect(() => {
    if (!welcome) return;
    const go = setTimeout(() => setVerdict(null), WELCOME);
    return () => clearTimeout(go);
  }, [welcome]);

  return (
    <Screen house>
      {focused && <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={onScan} />}
      <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Path path={`M0 0H${width}V${height + 60}H0Z${hole(left, top, size)}`} fillType="evenOdd" color="rgba(17,16,20,0.66)" />
        <Corners frame={frame} />
      </Canvas>

      <TopBar cross title={t("scanner.title")} right={<RoundButton icon={torch ? "torchOff" : "torch"} label={torch ? t("scanner.torchOff") : t("scanner.torchOn")} onPress={() => setTorch((on) => !on)} />} />

      <View pointerEvents="none" style={[styles.wait, { left, top, width: size, height: size }]}>
        {checking && <Holes color="#FFFFFF" size={18} label={t("scanner.checking")} />}
      </View>
      <View pointerEvents="none" style={[styles.words, { top: top + size + 24 }]}>
        <Txt weight="semi" align="center" accessibilityLiveRegion="polite">
          {online ? (checking ? t("scanner.checking") : t("scanner.aim")) : t("scanner.offlineText")}
        </Txt>
        {welcomed > 0 && (
          <Txt size="small" tone="soft" align="center">
            {t("scanner.count", { count: welcomed })}
          </Txt>
        )}
      </View>

      {verdict && <Answer verdict={verdict} width={width} bottom={insets.bottom} top={insets.top} onNext={next} />}
    </Screen>
  );
}

/** One colour, one word. It has to be understood from two metres away, by someone who is talking to the next guest. */
function Answer({ verdict, width, top, bottom, onNext }: { verdict: Verdict; width: number; top: number; bottom: number; onNext: () => void }) {
  const { t } = useTranslation();
  const { kind, event, seat } = verdict;
  const paper = PAPER[kind];
  const block = width - GUTTER * 2;
  const words: Record<Kind, [title: string, text: string]> = {
    ok: [t("scanner.ok"), t("scanner.okText")],
    used: [t("scanner.used"), t("scanner.usedText")],
    refunded: [t("scanner.refunded"), t("scanner.refundedText")],
    unknown: [t("scanner.unknown"), t("scanner.unknownText")],
    failed: [t("scanner.failed"), t("scanner.failedText")],
    forbidden: [t("scanner.failed"), t("scanner.forbiddenText")],
    offline: [t("scanner.failed"), t("scanner.offlineText")],
  };
  const [title, text] = words[kind];
  const sign = kind === "ok" ? "check" : paper === "tomate" ? "close" : "alert";
  return (
    <Animated.View entering={FadeIn.duration(90)} exiting={FadeOut.duration(140)} accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <StatusBar style="dark" />
      <OnPaper paper={paper}>
        <Press give={1} feel="none" onPress={onNext} accessible={false} style={[styles.answer, { backgroundColor: papers[paper], paddingTop: top + 24, paddingBottom: bottom + 16 }]}>
          <View style={styles.message} accessibilityLiveRegion="assertive">
            {/* Also for those who cannot tell the green from the red. The sign starts where the words start. */}
            <View style={{ marginLeft: sign === "close" ? -21 : sign === "check" ? -11 : -2 }}>
              <Icon name={sign} size={116} color={INK} weight={3.2} />
            </View>
            <PosterTitle width={block} maxLines={2} maxHeight={230}>
              {title}
            </PosterTitle>
            <Txt size="title" weight="semi">
              {text}
            </Txt>
            {event && (
              <View style={styles.guest}>
                <Txt size="lead" weight="bold" numberOfLines={3} style={{ flex: 1 }}>
                  {event}
                </Txt>
                {seat !== undefined && (
                  <View style={{ alignItems: "flex-end", gap: 7 }}>
                    <Txt size="caption" weight="semi">
                      {t("wallet.seat", { count: 1 })}
                    </Txt>
                    <PosterText cap={38} cut={105}>
                      {String(seat)}
                    </PosterText>
                  </View>
                )}
              </View>
            )}
          </View>
          <Button label={t("scanner.next")} onPress={onNext} />
        </Press>
      </OnPaper>
    </Animated.View>
  );
}

const R = 26;
const hole = (x: number, y: number, s: number) =>
  `M${x + R} ${y}H${x + s - R}A${R} ${R} 0 0 1 ${x + s} ${y + R}V${y + s - R}A${R} ${R} 0 0 1 ${x + s - R} ${y + s}H${x + R}A${R} ${R} 0 0 1 ${x} ${y + s - R}V${y + R}A${R} ${R} 0 0 1 ${x + R} ${y}Z`;

const corners = (x: number, y: number, s: number) => {
  const arm = 20;
  const [r, b] = [x + s, y + s];
  return [
    `M${x} ${y + R + arm}V${y + R}A${R} ${R} 0 0 1 ${x + R} ${y}H${x + R + arm}`,
    `M${r - R - arm} ${y}H${r - R}A${R} ${R} 0 0 1 ${r} ${y + R}V${y + R + arm}`,
    `M${r} ${b - R - arm}V${b - R}A${R} ${R} 0 0 1 ${r - R} ${b}H${r - R - arm}`,
    `M${x + R + arm} ${b}H${x + R}A${R} ${R} 0 0 1 ${x} ${b - R}V${b - R - arm}`,
  ].join("");
};

const styles = StyleSheet.create({
  wait: { position: "absolute", alignItems: "center", justifyContent: "center" },
  words: { position: "absolute", left: 32, right: 32, gap: 4 },
  answer: { flex: 1, paddingHorizontal: GUTTER },
  message: { flex: 1, justifyContent: "center", gap: 18 },
  guest: { flexDirection: "row", alignItems: "flex-end", gap: 16, borderTopWidth: 2, borderTopColor: INK, paddingTop: 14, marginTop: 4 },
});
