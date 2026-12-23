import { AccountPage, type Stage } from "@/components/auth/AccountPage";
import { HangingPass } from "@/components/auth/HangingPass";
import { Slip, SlipLine } from "@/components/auth/Slip";
import { Button, TextLink } from "@/components/ui/Button";
import { Note } from "@/components/ui/States";
import { inTime } from "@/lib/clerkError";
import { api, useApiMutation, useLiveQuery } from "@/lib/convex";
import { good, wrong } from "@/lib/haptics";
import { useUser } from "@clerk/expo";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TextInputInstance } from "react-native";

export default function PersonalInfo() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useUser();
  const me = useLiveQuery(api.users.me, {}, { authenticated: true }).data?.user;
  const saveUser = useApiMutation(api.users.update);

  // Until you type, a field shows what is stored.
  const [typed, setTyped] = useState<{ name?: string; phone?: string }>({});
  const stored = { name: me?.name || user?.fullName || "", phone: me?.phone_number ?? "" };
  const name = typed.name ?? stored.name;
  const phone = typed.phone ?? stored.phone;
  const email = user?.primaryEmailAddress?.emailAddress ?? me?.email ?? "";
  /** A new one: where it lies on the phone, and what is sent. */
  const [photo, setPhoto] = useState<{ uri: string; file: string } | null>(null);
  const phoneField = useRef<TextInputInstance>(null);
  const [problem, setProblem] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const changed = !!photo || name.trim() !== stored.name || phone.trim() !== stored.phone;

  const choose = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true });
    const image = picked.assets?.[0];
    if (image?.base64) setPhoto({ uri: image.uri, file: `data:${image.mimeType ?? "image/jpeg"};base64,${image.base64}` });
  };

  /** Name and photo belong to the account; our own copy follows. */
  const store = async (full: string) => {
    if (user && full !== user.fullName) {
      const [firstName, ...rest] = full.split(" ");
      await user.update({ firstName, lastName: rest.join(" ") });
    }
    if (user && photo) {
      await user.setProfileImage({ file: photo.file });
      await user.reload();
    }
    await saveUser({ name: full, phone_number: phone.trim(), ...(user && photo ? { profile_photo: user.imageUrl } : {}) });
  };

  const save = async () => {
    const full = name.trim().replace(/\s+/g, " ");
    if (!full) {
      wrong();
      return setProblem(t("auth.error.name"));
    }
    setFailed(false);
    setSaving(true);
    try {
      await inTime(store(full), 30000);
      good();
      router.back();
    } catch (error) {
      console.warn("Saving the profile failed:", error);
      wrong();
      setFailed(true);
      setSaving(false);
    }
  };

  const scene = (stage: Stage) => <HangingPass there stage={stage} name={name} email={email} photo={photo?.uri ?? (user?.hasImage ? user.imageUrl : null)} />;

  return (
    <AccountPage title={t("details.title")} scene={scene}>
      <Slip>
        <SlipLine
          label={t("details.name")}
          value={name}
          onChangeText={(value) => {
            setTyped({ ...typed, name: value });
            setProblem(undefined);
          }}
          error={problem}
          autoCapitalize="words"
          autoCorrect={false}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => phoneField.current?.focus()}
        />
        <SlipLine
          ref={phoneField}
          label={t("details.phone")}
          value={phone}
          onChangeText={(value) => setTyped({ ...typed, phone: value })}
          placeholder={t("details.phonePlaceholder")}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
        <SlipLine label={t("details.email")} value={email} editable={false} accessibilityHint={t("details.emailHint")} />
      </Slip>
      <TextLink label={t("details.photo")} onPress={choose} style={{ alignSelf: "flex-end" }} />
      {failed && (
        <Note icon="alert" tone="bad">
          {t("details.failedText")}
        </Note>
      )}
      <Button label={t("details.save")} onPress={save} loading={saving} disabled={!changed} />
    </AccountPage>
  );
}
