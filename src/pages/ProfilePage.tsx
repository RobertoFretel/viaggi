import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CameraIcon } from "@heroicons/react/24/outline";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";

import { AppBrandHeading } from "@/components/Brand";
import { api, uploadApi } from "@/lib/api";
import { useSession } from "@/lib/auth";
import type { MeUser } from "@/lib/types";

export function ProfilePage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const { user, refresh } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.image ?? null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setUsername(user.username ?? "");
      setAvatarUrl(user.image);
    }
  }, [user]);

  const save = async () => {
    setIsSaving(true);
    try {
      await api.patch<MeUser>("/api/me", {
        name: name.trim(),
        username: username.trim().toLowerCase(),
        image: avatarUrl,
      });
      await refresh();
      showToast({ body: "Profilo aggiornato" });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Salvataggio non riuscito", type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const pickAvatar = async (file: File | null) => {
    if (!file) return;
    try {
      const stored = await uploadApi.file(file);
      setAvatarUrl(stored.url);
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Upload non riuscito", type: "error" });
    }
  };

  return (
    <Stack gap={5} paddingInline={4} paddingBlock={4} maxWidth={430} style={{ marginInline: "auto" }}>
      <Stack direction="horizontal" vAlign="center" hAlign="between">
        <AppBrandHeading />
        <Button label="Torna ai viaggi" variant="ghost" size="sm" onClick={() => navigate("/")} />
      </Stack>

      <Heading level={2}>Il tuo profilo</Heading>

      <Card padding={4}>
        <Stack gap={4}>
          <Stack direction="horizontal" vAlign="center" gap={3}>
            <Stack style={{ position: "relative" }}>
              <Avatar
                size="lg"
                name={name || "Tu"}
                src={avatarUrl ?? undefined}
                onClick={() => fileInputRef.current?.click()}
                status={
                  <Stack
                    direction="horizontal"
                    vAlign="center"
                    hAlign="center"
                    width={22}
                    height={22}
                    style={{
                      background: "var(--color-background-card)",
                      borderRadius: "var(--radius-full)",
                      border: "var(--border-width-sm, 1px) solid var(--color-border)",
                      color: "var(--color-primary)",
                    }}
                  >
                    <Icon icon={CameraIcon} size="xsm" />
                  </Stack>
                }
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(event) => void pickAvatar(event.target.files?.[0] ?? null)}
              />
            </Stack>
            <Stack gap={0.5}>
              <Text weight="bold">Foto profilo</Text>
              <Text type="supporting" color="secondary">
                Tocca l&apos;avatar per cambiare foto.
              </Text>
            </Stack>
          </Stack>

          <TextInput label="Nome" value={name} onChange={setName} autoComplete="name" />
          <TextInput
            label="Username"
            value={username}
            onChange={setUsername}
            placeholder="@miousername"
            autoComplete="username"
          />
          <TextInput label="Email" value={user?.email ?? ""} isReadOnly={true} />

          <Button
            label="Salva modifiche"
            variant="primary"
            width="100%"
            isLoading={isSaving}
            onClick={() => void save()}
          />
        </Stack>
      </Card>
    </Stack>
  );
}