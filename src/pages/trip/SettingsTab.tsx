import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserMinusIcon } from "@heroicons/react/24/outline";
import type { ISODateString } from "@astryxdesign/core/utils";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Stack } from "@astryxdesign/core/Stack";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";

import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { durationDays } from "@/lib/format";
import type { Trip, TripMember } from "@/lib/types";

interface SettingsTabProps {
  trip: Trip;
  members: TripMember[];
  onChanged: () => void;
}

export function SettingsTab({ trip, members, onChanged }: SettingsTabProps) {
  const navigate = useNavigate();
  const showToast = useToast();
  const { user } = useSession();

  const [name, setName] = useState(trip.name);
  const [destination, setDestination] = useState(trip.destination);
  const [description, setDescription] = useState(trip.description);
  const [startDate, setStartDate] = useState<ISODateString | undefined>(trip.startDate ?? undefined);
  const [endDate, setEndDate] = useState<ISODateString | undefined>(trip.endDate ?? undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const days = durationDays(startDate ?? null, endDate ?? null);

  const save = async () => {
    setIsSaving(true);
    try {
      await api.patch(`/api/trips/${trip.id}`, {
        name: name.trim(),
        destination: destination.trim(),
        description,
        startDate: startDate ?? null,
        endDate: endDate ?? null,
      });
      onChanged();
      showToast({ body: "Viaggio aggiornato" });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Salvataggio non riuscito", type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const promote = async (member: TripMember) => {
    try {
      await api.patch(`/api/trips/${trip.id}/members/${member.userId}`, { role: "admin" });
      onChanged();
      showToast({ body: `${member.name} ora è amministratore` });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Azione non riuscita", type: "error" });
    }
  };

  const removeMember = async (member: TripMember) => {
    try {
      await api.delete(`/api/trips/${trip.id}/members/${member.userId}`);
      onChanged();
      showToast({ body: `${member.name} rimosso dal viaggio` });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Azione non riuscita", type: "error" });
    }
  };

  const deleteTrip = async () => {
    setIsDeleting(true);
    try {
      await api.delete(`/api/trips/${trip.id}`);
      navigate("/", { replace: true });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Eliminazione non riuscita", type: "error" });
      setIsDeleting(false);
    }
  };

  return (
    <Stack gap={4} padding={4}>
      <Card padding={4}>
        <Stack gap={4}>
          <Stack direction="horizontal" vAlign="center" hAlign="between">
            <Heading level={4}>Date e durata</Heading>
            {days ? (
              <Text type="supporting" color="secondary">
                {days} {days === 1 ? "giorno" : "giorni"}
              </Text>
            ) : null}
          </Stack>
          <Stack direction="horizontal" gap={2} wrap="wrap">
            <Stack style={{ flex: 1 }}>
              <DateInput label="Inizio" value={startDate} onChange={setStartDate} hasClear={true} />
            </Stack>
            <Stack style={{ flex: 1 }}>
              <DateInput label="Fine" value={endDate} onChange={setEndDate} hasClear={true} />
            </Stack>
          </Stack>
          <TextInput label="Nome" value={name} onChange={setName} />
          <TextInput label="Destinazione" value={destination} onChange={setDestination} />
          <TextArea label="Descrizione" isOptional={true} value={description} onChange={setDescription} rows={3} />
          <Button
            label="Salva date"
            variant="primary"
            width="100%"
            isLoading={isSaving}
            onClick={() => void save()}
          />
        </Stack>
      </Card>

      <Stack gap={2}>
        <Heading level={4}>Gestione ruoli</Heading>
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
                  @{member.username ?? member.userId} · {member.role === "admin" ? "Admin" : "Membro"}
                </Text>
              }
              endContent={
                <Stack direction="horizontal" vAlign="center" gap={1}>
                  {member.role === "member" ? (
                    <Button
                      label="Promuovi"
                      variant="secondary"
                      size="sm"
                      onClick={() => void promote(member)}
                    />
                  ) : (
                    <Badge label="Admin" />
                  )}
                  {member.userId !== user?.id ? (
                    <Button
                      label="Rimuovi"
                      variant="ghost"
                      isIconOnly={true}
                      icon={<Icon icon={UserMinusIcon} color="error" />}
                      onClick={() => void removeMember(member)}
                    />
                  ) : null}
                </Stack>
              }
            />
          ))}
        </List>
      </Stack>

      <Card padding={4} variant="red">
        <Stack gap={3}>
          <Heading level={4} style={{ color: "var(--color-error)" }}>
            Zona pericolosa
          </Heading>
          <Text type="supporting" color="secondary">
            L&apos;eliminazione rimuove definitivamente il viaggio, tutte le tappe e i documenti caricati per tutti i
            partecipanti.
          </Text>
          <Button label="Elimina viaggio" variant="destructive" width="100%" onClick={() => setConfirmDelete(true)} />
        </Stack>
      </Card>

      <Dialog isOpen={confirmDelete} onOpenChange={setConfirmDelete} purpose="required">
        <Stack gap={3}>
          <DialogHeader
            title="Eliminare il viaggio?"
            subtitle="Questa azione non può essere annullata."
            onOpenChange={() => setConfirmDelete(false)}
          />
          <Text type="supporting" color="secondary">
            Verranno rimossi itinerario, documenti, membri e inviti collegati.
          </Text>
          <Stack direction="horizontal" gap={2}>
            <Button label="Annulla" variant="secondary" width="100%" onClick={() => setConfirmDelete(false)} />
            <Button
              label="Elimina definitivamente"
              variant="destructive"
              width="100%"
              isLoading={isDeleting}
              onClick={() => void deleteTrip()}
            />
          </Stack>
        </Stack>
      </Dialog>
    </Stack>
  );
}