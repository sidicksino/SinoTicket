// SENTRY-TEST temporary
import { Button } from "@/components/ui/Button";
import { Print } from "@/components/ui/Print";
import { Txt } from "@/components/ui/Txt";
import { TicketBack } from "@/components/ticket/TicketBack";
import { Image } from "expo-image";
import { useState } from "react";
import { View } from "react-native";

function Bomb(): never {
  throw new Error("Sentry test error 20261224-render");
}
export default function SentryTest() {
  const [bad, setBad] = useState(false);
  return (
    <View style={{ flex: 1, paddingTop: 70, alignItems: "center", gap: 10, backgroundColor: "#FFF" }}>
      <Txt accessibilityLabel="Amina Test">Amina Test, amina@example.com</Txt>
      <TicketBack event={{ title: "Secret concert", date: "2027-01-10T18:00:00Z", category: "Concert" } as any} section="VIP" seat="A12" code="SINO_TK_abcdef0123456789abcdef0123456789" width={250} height={420} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Print uri={undefined as any} category="Concert" seed="a" width={100} height={80} />
        <Image source={{ uri: "https://sino-ticket.vercel.app/apple-touch-icon.png" }} style={{ width: 80, height: 80 }} />
      </View>
      <Button label="Break a press" onPress={() => { console.warn("Test warning for amina@example.com SINO_TK_abc123"); throw new Error("Sentry test error 20261224-app for amina@example.com"); }} />
      <Button label="Break the page" onPress={() => setBad(true)} />
      {bad && <Bomb />}
    </View>
  );
}
