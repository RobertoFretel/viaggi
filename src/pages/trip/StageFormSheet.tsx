import { useEffect, useState } from "react";
import { PlusIcon } from "@heroicons/react/24/outline";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";

import { api, MAX_UPLOAD_CLIENT_BYTES, uploadApi } from "@/lib/api";
import type { ISODateString } from "@astryxdesign/core/utils";
import type { Stage } from "@/lib/types";
import { DateInput } from "@astryxdesign/core/DateInput";
import { FileInput } from "@astryxdesign/core/FileInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Dialog } from "@astryxdesign/core/Dialog";
import { DialogHeader } from "@astryxdesign/core/Dialog";

interface StageFormSheetProps {
  tripId: number;
  stage: Stage | null;
  defaultDate: ISODateString;
  onClose: () => void;
  onSaved: () => void;
}

export function StageFormSheet({ tripId, stage, defaultDate, onClose, onSaved }: StageFormSheetProps) {
  const showToast = useToast();
  const isOpen = true;

  const [title, setTitle] = useState(stage?.title ?? "");
  const [location, setLocation] = useState(stage?.location ?? "");
  const [description, setDescription] = useState(stage?.description ?? "");
  const [date, setDate] = useState<ISODateString | undefined>(stage?.date ?? defaultDate);
  const [time, setTime] = useState(stage?.time ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(stage?.imageUrl ?? null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (stage) {
      setTitle(stage.title);
      setLocation(stage.location);
      setDescription(stage.description);
      setDate(stage.date);
      setTime(stage.time);
      setImageUrl(stage.imageUrl);
    }
  }, [stage]);

  const submit = async () => {
    if (!title.trim()) {
      showToast({ body: "Inserisci il titolo della tappa", type: "error" });
      return;
    }
    if (!date) {
      showToast({ body: "Seleziona una data", type: "error" });
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        title: title.trim(),
        location: location.trim(),
        description: description.trim(),
        date,
        time,
        imageUrl,
      };
      if (stage) {
        await api.patch<Stage>(`/api/trips/${tripId}/stages/${stage.id}`, payload);
      } else {
        await api.post<Stage>(`/api/trips/${tripId}/stages`, payload);
      }
      onSaved();
      onClose();
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Salvataggio non riuscito", type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const pickCover = async (file: File | null) => {
    setCoverFile(file);
    if (!file) {
      setImageUrl(null);
      return;
    }
    try {
      const stored = await uploadApi.file(file);
      setImageUrl(stored.url);
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Upload non riuscito", type: "error" });
    }
  };

  const remove = async () => {
    if (!stage) return;
    try {
      await api.delete(`/api/trips/${tripId}/stages/${stage.id}`);
      onSaved();
      onClose();
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Eliminazione non riuscita", type: "error" });
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={stage ? "Modifica tappa" : "Nuova tappa"}
      height="tall"
      padding={4}
    >
      <Stack gap={4}>
        <Heading level={4}>{stage ? "Modifica tappa" : "Nuova tappa"}</Heading>
        <TextInput label="Titolo" value={title} onChange={setTitle} placeholder="Colazione al mercato" />
        <TextInput
          label="Luogo"
          isOptional={true}
          value={location}
          onChange={setLocation}
          placeholder="Mercado da Ribeira"
        />
        <TextArea
          label="Descrizione"
          isOptional={true}
          value={description}
          onChange={setDescription}
          rows={3}
        />
        <Stack direction="horizontal" gap={2} wrap="wrap">
          <Stack style={{ flex: 1 }}>
            <DateInput label="Data" value={date} onChange={setDate} />
          </Stack>
          <Stack style={{ flex: 1 }}>
            <TextInput
              label="Ora"
              isOptional={true}
              value={time}
              onChange={setTime}
              placeholder="09:00"
              inputMode="numeric"
            />
          </Stack>
        </Stack>
        <FileInput
          label="Cover"
          isOptional={true}
          value={coverFile}
          onChange={(files) => void pickCover(files instanceof File ? files : null)}
          accept="image/*"
          maxSize={MAX_UPLOAD_CLIENT_BYTES}
          placeholder="Carica una foto di copertina"
        />
        {imageUrl ? (
          <Stack
            direction="horizontal"
            vAlign="center"
            hAlign="center"
            style={{
              borderRadius: "var(--radius-md)",
              overflow: "hidden",
            }}
          >
            <img src={imageUrl} alt="Copertina tappa" style={{ width: "100%", height: 120, objectFit: "cover" }} />
          </Stack>
        ) : null}
        <Stack direction="horizontal" gap={2}>
          <Button label="Annulla" variant="secondary" width="100%" onClick={onClose} />
          <Button
            label="Salva"
            variant="primary"
            width="100%"
            isLoading={isSaving}
            onClick={() => void submit()}
          />
        </Stack>
        {stage ? (
          <Button
            label="Elimina tappa"
            variant="destructive"
            width="100%"
            onClick={() => setConfirmDelete(true)}
          />
        ) : null}
      </Stack>

      <Dialog isOpen={confirmDelete} onOpenChange={setConfirmDelete} purpose="required">
        <Stack gap={3}>
          <DialogHeader title="Eliminare la tappa?" onOpenChange={() => setConfirmDelete(false)} />
          <Text type="supporting" color="secondary">
            La tappa verrà rimossa dall&apos;itinerario. I documenti collegati resteranno nel viaggio.
          </Text>
          <Stack direction="horizontal" gap={2}>
            <Button label="Annulla" variant="secondary" width="100%" onClick={() => setConfirmDelete(false)} />
            <Button
              label="Elimina"
              variant="destructive"
              width="100%"
              onClick={() => void remove()}
            />
          </Stack>
        </Stack>
      </Dialog>
    </BottomSheet>
  );
}