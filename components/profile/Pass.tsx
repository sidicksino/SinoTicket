import { PassCard, type Fact } from "@/components/PassCard";
import { Press } from "@/components/ui/Press";
import { useTilt } from "@/hooks/useTilt";
import { useTranslation } from "react-i18next";
import Animated, { useAnimatedStyle } from "react-native-reanimated";

/** The strap goes on above the screen; this is how far up it is held. */
const HOOK = -320;

type Props = {
  name: string;
  email?: string | null;
  photo?: string | null;
  facts: Fact[];
  role: string;
  width: number;
  onPress: () => void;
};

/** Your pass, the one you made when you signed up. It hangs from the top of the screen, swings a little when you tilt the phone, and opens your details. */
export function Pass({ name, email, photo, facts, role, width, onPress }: Props) {
  const { t } = useTranslation();
  const tilt = useTilt();
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.x.value * -1.5}deg` }] }));
  const said = facts.map((fact) => `${fact.count} ${fact.label}`);

  return (
    <Animated.View style={[{ width, transformOrigin: [width / 2, HOOK, 0] }, swing]}>
      <Press onPress={onPress} give={0.985} accessibilityLabel={[name, email, role, ...said, t("profile.edit")].filter(Boolean).join(", ")}>
        <PassCard name={name} email={email} photo={photo} facts={facts} role={role} width={width} />
      </Press>
    </Animated.View>
  );
}
