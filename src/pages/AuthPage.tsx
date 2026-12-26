import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CameraIcon } from "@heroicons/react/24/outline";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Link } from "@astryxdesign/core/Link";
import { Stack } from "@astryxdesign/core/Stack";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";

import { AppBrandHeading } from "@/components/Brand";
import { signIn, signUp, useSession } from "@/lib/auth";
import { uploadApi } from "@/lib/api";

interface AuthPageProps {
  mode: "login" | "register";
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate();
  const showToast = useToast();
  const { refresh } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarName, setAvatarName] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegister = mode === "register";

  const submit = async () => {
    setIsSubmitting(true);
    try {
      if (isRegister) {
        if (!name.trim()) throw new Error("Inserisci il tuo nome");
        if (!username.trim()) throw new Error("Inserisci uno username");
        if (password.length < 8) throw new Error("La password deve avere almeno 8 caratteri");
        await signUp({ name: name.trim(), username: username.trim().toLowerCase(), email, password });
      } else {
        await signIn(email, password);
      }
      await refresh();
      navigate("/", { replace: true });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Accesso non riuscito", type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const pickAvatar = async (file: File | null) => {
    if (!file) return;
    try {
      const stored = await uploadApi.file(file);
      setAvatarUrl(stored.url);
      setAvatarName(file.name);
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Upload non riuscito", type: "error" });
    }
  };

  return (
    <Stack gap={6} paddingInline={4} paddingBlock={5} minHeight="100dvh" maxWidth={430}>
      <Stack direction="horizontal" vAlign="center" hAlign="between">
        <AppBrandHeading />
        <Text type="supporting" color="secondary">
          Pianificazione di gruppo
        </Text>
      </Stack>

      <Stack gap={2}>
        <Heading level={2}>Il tuo profilo di viaggio</Heading>
        <Text type="supporting" color="secondary">
          Accedi o crea un account per gestire tappe, inviti e documenti condivisi.
        </Text>
      </Stack>

      <TabList
        layout="fill"
        value={mode}
        onChange={(value) => navigate(value === "register" ? "/register" : "/login", { replace: true })}
      >
        <Tab value="register" label="Registrati" />
        <Tab value="login" label="Accedi" />
      </TabList>

      <Card padding={4}>
        <Stack gap={4}>
          {isRegister ? (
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
                  Aiuta gli amici a riconoscerti nei gruppi.
                </Text>
              </Stack>
            </Stack>
          ) : null}

          {isRegister ? (
            <Stack direction="horizontal" gap={2} wrap="wrap">
              <Stack style={{ flex: 1 }}>
                <TextInput
                  label="Nome"
                  value={name}
                  onChange={setName}
                  placeholder="Giulia Ferretti"
                  autoComplete="name"
                />
              </Stack>
              <Stack style={{ flex: 1 }}>
                <TextInput
                  label="Username"
                  value={username}
                  onChange={setUsername}
                  placeholder="@giulia"
                  autoComplete="username"
                />
              </Stack>
            </Stack>
          ) : null}

          <Stack gap={1}>
            <TextInput
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="giulia@esempio.it"
              inputMode="email"
              autoComplete="email"
            />
          </Stack>

          <Stack gap={1}>
            <TextInput
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete={isRegister ? "new-password" : "current-password"}
              onEnter={() => void submit()}
            />
          </Stack>

          <Button
            label={isRegister ? "Crea account" : "Accedi"}
            variant="primary"
            width="100%"
            isLoading={isSubmitting}
            onClick={() => void submit()}
          />

          <Stack direction="horizontal" vAlign="center" hAlign="center">
            {isRegister ? (
              <Text type="supporting" color="secondary">
                Hai già un account?{" "}
                <Link href="/login" style={{ color: "var(--color-accent)" }}>
                  Accedi
                </Link>
              </Text>
            ) : (
              <Text type="supporting" color="secondary">
                Non hai un account?{" "}
                <Link href="/register" style={{ color: "var(--color-accent)" }}>
                  Registrati
                </Link>
              </Text>
            )}
          </Stack>
        </Stack>
      </Card>

      <Stack style={{ marginTop: "auto" }}>
        <Text type="supporting" color="secondary" justify="center">
          Nessuna chat, nessun feed: solo itinerario e documenti.
        </Text>
      </Stack>
    </Stack>
  );
}