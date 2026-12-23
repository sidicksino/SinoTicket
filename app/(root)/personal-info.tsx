import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { FormPage } from "@/components/ui/FormPage";
import { Note } from "@/components/ui/States";
import { inTime } from "@/lib/clerkError";
import { api, useApiMutation, useLiveQuery } from "@/lib/convex";
import { good, wrong } from "@/lib/haptics";
import { useUser } from "@clerk/expo";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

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
  const [photo, setPhoto] = useState<string | null>(null);
  const [problem, setProblem] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const changed = !!photo || name.trim() !== stored.name || phone.trim() !== stored.phone;

  const choose = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true });
    const image = picked.assets?.[0];
    if (image?.base64) setPhoto(`data:${image.mimeType ?? "image/jpeg"};base64,${image.base64}`);
  };

  /** Name and photo belong to the account; our own copy follows. */
  const store = async (full: string) => {
    if (user && full !== user.fullName) {
      const [firstName, ...rest] = full.split(" ");
      await user.update({ firstName, lastName: rest.join(" ") });
    }
    if (user && photo) {
      await user.setProfileImage({ file: photo });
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

  return (
    <FormPage title={t("details.title")} footer={<Button label={t("details.save")} onPress={save} loading={saving} disabled={!changed} />}>
      <View style={styles.photo}>
        <Avatar uri={photo ?? (user?.hasImage ? user.imageUrl : null)} name={name} size={76} />
        <Button label={t("details.photo")} icon="camera" kind="quiet" small onPress={choose} />
      </View>
      <Field
        label={t("details.name")}
        icon="user"
        value={name}
        onChangeText={(value) => {
          setTyped({ ...typed, name: value });
          setProblem(undefined);
        }}
        error={problem}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
      />
      <Field
        label={t("details.phone")}
        icon="phone"
        value={phone}
        onChangeText={(value) => setTyped({ ...typed, phone: value })}
        placeholder={t("details.phonePlaceholder")}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <Field label={t("details.email")} icon="lock" hint={t("details.emailHint")} value={user?.primaryEmailAddress?.emailAddress ?? me?.email ?? ""} editable={false} />
      {failed && (
        <Note icon="alert" tone="bad">
          {t("details.failedText")}
        </Note>
      )}
    </FormPage>
  );
}

const styles = StyleSheet.create({
  photo: { flexDirection: "row", alignItems: "center", gap: 16 },
});
