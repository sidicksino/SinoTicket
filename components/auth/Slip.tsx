import { Icon } from "@/components/ui/Icon";
import { Press } from "@/components/ui/Press";
import { Txt } from "@/components/ui/Txt";
import { useTheme } from "@/context/ThemeContext";
import { useCompact } from "@/hooks/useCompact";
import { font, radius } from "@/theme/tokens";
import { Children, Fragment, createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TextInput, View, useWindowDimensions, type TextInputProps, type TextInputInstance } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

type Box = { y: number; height: number };
type Ring = { enter: (id: string, box: Box) => void; leave: (id: string) => void };
const RingContext = createContext<Ring>({ enter: () => {}, leave: () => {} });

const GLIDE = { duration: 190, easing: Easing.bezier(0.23, 1, 0.32, 1) };

/** The form of an account page: one card with a line for every answer. A ring shows which line you are on, and glides to the next. */
export function Slip({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const y = useSharedValue(0);
  const height = useSharedValue(0);
  const shown = useSharedValue(0);
  const here = useRef<string | null>(null);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);

  const ring = useMemo<Ring>(
    () => ({
      enter: (id, box) => {
        clearTimeout(leaving.current);
        const move = here.current !== null;
        y.set(move ? withTiming(box.y, GLIDE) : box.y);
        height.set(move ? withTiming(box.height, GLIDE) : box.height);
        shown.set(withTiming(1, { duration: 120 }));
        here.current = id;
      },
      // The next line reports a moment after this one is left. Then the ring stays, and glides.
      leave: (id) => {
        if (here.current !== id) return;
        leaving.current = setTimeout(() => {
          here.current = null;
          shown.set(withTiming(0, { duration: 120 }));
        }, 50);
      },
    }),
    [y, height, shown],
  );
  const around = useAnimatedStyle(() => ({ top: y.value, height: height.value, opacity: shown.value }));

  return (
    <RingContext.Provider value={ring}>
      <View style={[styles.slip, { backgroundColor: c.panel }]}>
        {Children.toArray(children).map((line, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={[styles.rule, { backgroundColor: c.line }]} />}
            {line}
          </Fragment>
        ))}
        <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: c.text }, around]} />
      </View>
    </RingContext.Provider>
  );
}

const SIDE = 18;
const EYE = 54;
/** Size of the label above an answer, compared with its size on an empty line. */
const SMALL = 13 / 17;

type LineProps = TextInputProps & {
  label: string;
  /** Takes the place of the label. */
  error?: string;
  /** What the answer still needs, next to the label: "3 more". */
  missing?: string;
  /** The answer has all it needs. */
  enough?: boolean;
  secret?: boolean;
  ref?: Ref<TextInputInstance>;
};

/** One line of a slip. The label lies on it like a placeholder, and moves up as soon as you write. */
export function SlipLine({ label, error, missing, enough, secret, placeholder, onFocus, onBlur, ref, ...rest }: LineProps) {
  const { c, isDark } = useTheme();
  const { t } = useTranslation();
  const compact = useCompact();
  const scale = Math.min(useWindowDimensions().fontScale, 1.3);
  const id = useId();
  const ring = useContext(RingContext);

  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secret);
  const [words, setWords] = useState(0);
  const box = useRef<Box>({ y: 0, height: 0 });

  const locked = rest.editable === false;
  const above = compact ? 6 : 8;
  const below = compact ? 5 : 8;
  const caption = 18 * scale;
  const answer = 24 * scale;
  const height = above + caption + answer + below;
  const side = secret || locked ? EYE : SIDE;

  const up = focused || !!rest.value || !!error;
  const raised = useSharedValue(up ? 1 : 0);
  useEffect(() => raised.set(withTiming(up ? 1 : 0, { duration: 140, easing: Easing.out(Easing.quad) })), [raised, up]);
  const middle = (height - 23 * scale) / 2;
  const travel = above + (caption - 23 * scale * SMALL) / 2 - middle;
  const label_ = useAnimatedStyle(() => ({ transform: [{ translateY: raised.value * travel }, { scale: 1 - raised.value * (1 - SMALL) }] }));

  return (
    <View
      style={{ minHeight: height }}
      onLayout={(e) => {
        const { y, height: h } = e.nativeEvent.layout;
        box.current = { y, height: h };
        if (focused) ring.enter(id, box.current);
      }}
    >
      <View style={{ marginTop: above, marginLeft: SIDE, marginRight: side, minHeight: caption, marginBottom: answer + below }} onLayout={(e) => setWords(e.nativeEvent.layout.height)}>
        {error ? (
          <Txt size="caption" weight="semi" tone="bad" accessibilityLiveRegion="polite">
            {error}
          </Txt>
        ) : up && enough ? (
          <View style={styles.enough}>
            <Icon name="check" size={16} color={c.ok} weight={2.8} />
          </View>
        ) : up && missing ? (
          <Txt size="caption" weight="medium" tone="soft" align="right" numberOfLines={1}>
            {missing}
          </Txt>
        ) : null}
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error ?? (enough ? undefined : missing)}
        placeholder={error ? label : focused ? placeholder : undefined}
        placeholderTextColor={c.faint}
        selectionColor={c.accent}
        keyboardAppearance={isDark ? "dark" : "light"}
        secureTextEntry={hidden}
        maxFontSizeMultiplier={1.3}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          ring.enter(id, box.current);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          ring.leave(id);
          onBlur?.(e);
        }}
        style={[StyleSheet.absoluteFill, styles.answer, { color: locked ? c.soft : c.text, paddingTop: above + (words || caption), paddingBottom: below, paddingRight: side }]}
      />
      {!error && (
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.label, { top: middle, color: c.soft, maxWidth: "82%" }, label_]}
        >
          {label}
        </Animated.Text>
      )}
      {secret && (
        <Press onPress={() => setHidden((v) => !v)} feel="none" accessibilityLabel={hidden ? t("common.showPassword") : t("common.hidePassword")} style={styles.eye}>
          <Icon name={hidden ? "eye" : "eyeOff"} size={21} color={c.faint} />
        </Press>
      )}
      {locked && (
        <View pointerEvents="none" style={styles.eye}>
          <Icon name="lock" size={19} color={c.faint} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  slip: { borderRadius: radius.control, borderCurve: "continuous" },
  rule: { height: 1, marginLeft: SIDE },
  ring: { position: "absolute", left: 0, right: 0, borderWidth: 2, borderRadius: radius.control, borderCurve: "continuous" },
  answer: { paddingLeft: SIDE, fontFamily: font.medium, fontSize: 17, textAlignVertical: "center", includeFontPadding: false },
  label: { position: "absolute", left: SIDE, fontFamily: font.medium, fontSize: 17, lineHeight: 23, transformOrigin: "left top" },
  enough: { alignItems: "flex-end" },
  eye: { position: "absolute", top: 0, bottom: 0, right: 0, width: EYE, alignItems: "center", justifyContent: "center" },
});
