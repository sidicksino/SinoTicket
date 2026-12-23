import { INK, papers } from "@/theme/tokens";
import { Image } from "expo-image";
import { useState } from "react";
import { View } from "react-native";
import { Icon } from "./Icon";
import { Txt } from "./Txt";

/** Someone's photo. Without one, or when it does not load, their initials. */
export function Avatar({ uri, name, size = 44 }: { uri?: string | null; name?: string | null; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const initials = (name ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase("fr")).join("");
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: papers.soleil }}>
      {initials ? (
        <Txt weight="bold" color={INK} allowFontScaling={false} style={{ fontSize: size * 0.36, lineHeight: size * 0.46 }}>
          {initials}
        </Txt>
      ) : (
        <Icon name="user" size={size * 0.5} color={INK} />
      )}
      {uri && failed !== uri ? (
        <Image source={uri} contentFit="cover" transition={150} onError={() => setFailed(uri)} style={{ position: "absolute", width: size, height: size }} />
      ) : null}
    </View>
  );
}
