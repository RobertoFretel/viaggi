import { useCallback, useEffect, useState } from "react";
import { UserPlusIcon } from "@heroicons/react/24/outline";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";

import { api } from "@/lib/api";
import type { SentInvitation, TripMember } from "@/lib/types";

interface MembersTabProps {
  tripId: number;
  isAdmin: boolean;
  members: TripMember[];
  onChanged: () => void;
}

export function MembersTab({ tripId, isAdmin, members, onChanged }: MembersTabProps) {
  const showToast = useToast();
  const [invitations, setInvitations] = useState<SentInvitation[]>([]);
  const [username, setUsername] = useState("");
  const [isInviting, setIsInviting] = useState(false);

  const loadInvitations = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setInvitations(await api.get<SentInvitation[]>(`/api/trips/${tripId}/invitations`));
    } catch {
      // invitations are secondary; ignore failures here
    }
  }, [tripId, isAdmin]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const invite = async () => {
    const candidate = username.trim().toLowerCase().replace(/^@/, "");
    if (!candidate) return;
    setIsInviting(true);
    try {
      await api.post(`/api/trips/${tripId}/invitations`, { username: candidate });
      setUsername("");
      await loadInvitations();
      onChanged();
      showToast({ body: `Invito inviato a @${candidate}` });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Invito non riuscito", type: "error" });
    } finally {
      setIsInviting(false);
    }
  };

  return (
    <Stack gap={4} padding={4}>
      {isAdmin ? (
        <Card padding={4}>
          <Stack gap={3}>
            <Stack gap={1}>
              <Heading level={4}>Invita un amico</Heading>
              <Text type="supporting" color="secondary">
                Cerca per username per inviare un invito al viaggio.
              </Text>
            </Stack>
            <Stack direction="horizontal" vAlign="center" gap={2}>
              <Stack style={{ flex: 1 }}>
                <TextInput
                  label="Username"
                  isLabelHidden={true}
                  value={username}
                  onChange={setUsername}
                  placeholder="@chiara"
                  startIcon={<Icon icon={UserPlusIcon} />}
                  onEnter={() => void invite()}
                />
              </Stack>
              <Button
                label="Invita"
                variant="primary"
                isLoading={isInviting}
                isDisabled={!username.trim()}
                onClick={() => void invite()}
              />
            </Stack>
            {invitations.length > 0 ? (
              <List hasDividers={true} edge="flush">
                {invitations.map((invitation) => (
                  <ListItem
                    key={invitation.id}
                    label={`${invitation.invitedName} (@${invitation.invitedUsername ?? invitation.invitedUserId})`}
                    endContent={
                      <Text type="supporting" color="secondary">
                        Invito in attesa
                      </Text>
                    }
                  />
                ))}
              </List>
            ) : null}
          </Stack>
        </Card>
      ) : null}

      <Stack gap={2}>
        <Stack direction="horizontal" vAlign="center" hAlign="between">
          <Heading level={4}>Partecipanti</Heading>
          <Text type="supporting" color="secondary">
            {members.length} {members.length === 1 ? "membro" : "membri"}
          </Text>
        </Stack>
        <List hasDividers={true} edge="flush">
          {members.map((member) => (
            <ListItem
              key={member.userId}
              startContent={
                <Avatar name={member.name} src={member.image ?? undefined} size="md" tooltip={false} />
              }
              label={member.name}
              description={
                <Text type="supporting" color="secondary">
                  @{member.username ?? member.userId}
                </Text>
              }
              endContent={<Badge label={member.role === "admin" ? "Admin" : "Membro"} />}
            />
          ))}
        </List>
      </Stack>
    </Stack>
  );
}