import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRightIcon, PlusIcon } from "@heroicons/react/24/outline";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";

import { AppBrandHeading } from "@/components/Brand";
import { api } from "@/lib/api";
import { signOut, useSession } from "@/lib/auth";
import { formatRange, isTripInProgress } from "@/lib/format";
import type { Invitation, TripSummary } from "@/lib/types";

export function HomePage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const { user, refresh } = useSession();
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [tripList, invitationList] = await Promise.all([
        api.get<TripSummary[]>("/api/trips"),
        api.get<Invitation[]>("/api/invitations"),
      ]);
      setTrips(tripList);
      setInvitations(invitationList);
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Caricamento non riuscito", type: "error" });
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const respondInvitation = async (invitation: Invitation, action: "accept" | "decline") => {
    try {
      await api.post(`/api/invitations/${invitation.id}/${action}`);
      await load();
      if (action === "accept") {
        showToast({ body: `Sei entrato in ${invitation.tripName}` });
      }
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Azione non riuscita", type: "error" });
    }
  };

  const leave = async () => {
    await signOut();
    await refresh();
    navigate("/login", { replace: true });
  };

  if (isLoading) {
    return (
      <Center minHeight="100dvh">
        <Spinner label="Caricamento…" />
      </Center>
    );
  }

  return (
    <Stack gap={5} paddingInline={4} paddingBlock={4} maxWidth={480} style={{ marginInline: "auto" }}>
      <Stack direction="horizontal" vAlign="center" hAlign="between">
        <AppBrandHeading />
        {user ? (
          <Button
            label={user.username ? `@${user.username}` : user.name}
            variant="secondary"
            size="sm"
            icon={<Avatar name={user.name} src={user.image ?? undefined} size="xsm" tooltip={false} />}
            onClick={() => navigate("/profile")}
          />
        ) : null}
      </Stack>

      {invitations.length > 0 ? (
        <Stack gap={2}>
          <Stack direction="horizontal" vAlign="center" gap={2}>
            <Heading level={4}>Inviti ricevuti</Heading>
            <Badge label={String(invitations.length)} />
          </Stack>
          {invitations.map((invitation) => (
            <Card key={invitation.id} padding={4}>
              <Stack gap={3}>
                <Stack gap={1}>
                  <Heading level={4}>{invitation.tripName}</Heading>
                  <Text type="supporting" color="secondary">
                    {formatRange(invitation.startDate, invitation.endDate)} · Invito da @
                    {invitation.invitedByUsername ?? invitation.invitedByName}
                  </Text>
                  {invitation.tripDescription ? (
                    <Text type="supporting" color="secondary" maxLines={2}>
                      {invitation.tripDescription}
                    </Text>
                  ) : null}
                </Stack>
                <Stack direction="horizontal" gap={2}>
                  <Button
                    label="Accetta"
                    variant="primary"
                    width="100%"
                    onClick={() => void respondInvitation(invitation, "accept")}
                  />
                  <Button
                    label="Rifiuta"
                    variant="secondary"
                    width="100%"
                    onClick={() => void respondInvitation(invitation, "decline")}
                  />
                </Stack>
              </Stack>
            </Card>
          ))}
        </Stack>
      ) : null}

      <Stack gap={2}>
        <Stack direction="horizontal" vAlign="center" hAlign="between">
          <Heading level={4}>I tuoi viaggi</Heading>
          <Text type="supporting" color="secondary">
            {trips.length} {trips.length === 1 ? "viaggio" : "viaggi"}
          </Text>
        </Stack>

        {trips.length === 0 ? (
          <EmptyState
            isCompact={true}
            title="Nessun viaggio"
            description="Crea il tuo primo viaggio di gruppo e invita gli amici."
            actions={
              <Button
                label="Nuovo viaggio"
                variant="primary"
                icon={<Icon icon={PlusIcon} />}
                onClick={() => navigate("/trips/new")}
              />
            }
          />
        ) : (
          trips.map((trip) => (
            <Card key={trip.id} padding={4}>
              <Stack gap={2}>
                <Stack direction="horizontal" vAlign="center" hAlign="between" gap={2}>
                  <Stack direction="horizontal" vAlign="center" gap={2} wrap="wrap">
                    <Heading level={4}>{trip.name}</Heading>
                    {isTripInProgress(trip.startDate, trip.endDate) ? (
                      <Badge label="In corso" variant="neutral" />
                    ) : null}
                  </Stack>
                  <Button
                    label="Apri viaggio"
                    variant="ghost"
                    isIconOnly={true}
                    icon={<Icon icon={ChevronRightIcon} />}
                    onClick={() => navigate(`/trips/${trip.id}`)}
                  />
                </Stack>
                <Text type="supporting" color="secondary">
                  {formatRange(trip.startDate, trip.endDate)} · {trip.destination}
                </Text>
                {trip.description ? (
                  <Text type="supporting" maxLines={2}>
                    {trip.description}
                  </Text>
                ) : null}
                <Stack direction="horizontal" vAlign="center" hAlign="between">
                  <Stack direction="horizontal" gap={1}>
                    {trip.members.slice(0, 4).map((member) => (
                      <Avatar
                        key={member.userId}
                        name={member.name}
                        src={member.image ?? undefined}
                        size="sm"
                        tooltip={false}
                      />
                    ))}
                  </Stack>
                  <Text type="supporting" color="secondary">
                    {trip.members.length} {trip.members.length === 1 ? "amico" : "amici"} ·{" "}
                    {trip.myRole === "admin" ? "Admin" : "Membro"}
                  </Text>
                </Stack>
              </Stack>
            </Card>
          ))
        )}
      </Stack>

      <Stack paddingBlock={3} paddingInline={4} style={{ position: "fixed", insetInline: 0, bottom: 0 }}>
        <Button
          label="Nuovo viaggio"
          variant="primary"
          width="100%"
          icon={<Icon icon={PlusIcon} />}
          onClick={() => navigate("/trips/new")}
        />
      </Stack>

      <Stack style={{ height: 72 }} />

      {user ? (
        <Stack direction="horizontal" vAlign="center" hAlign="center">
          <Button label="Esci" variant="ghost" size="sm" onClick={() => void leave()} />
        </Stack>
      ) : null}
    </Stack>
  );
}