import { useCallback, useEffect, useState } from "react";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Heading } from "@astryxdesign/core/Heading";
import { Selector } from "@astryxdesign/core/Selector";
import { Stack } from "@astryxdesign/core/Stack";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import type { ISODateString } from "@astryxdesign/core/utils";

import { api, MAX_UPLOAD_CLIENT_BYTES, uploadApi } from "@/lib/api";
import type { Stage, TripMember } from "@/lib/types";

interface DocumentFormSheetProps {
  tripId: number;
  members: TripMember[];
  onClose: () => void;
  onSaved: () => void;
}

export function DocumentFormSheet({ tripId, members, onClose, onSaved }: DocumentFormSheetProps) {
  const showToast = useToast();

  const [stages, setStages] = useState<Stage[]>([]);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [stageId, setStageId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState<ISODateString | undefined>(undefined);
  const [time, setTime] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    void api
      .get<Stage[]>(`/api/trips/${tripId}/stages`)
      .then(setStages)
      .catch(() => undefined);
  }, [tripId]);

  const submit = useCallback(async () => {
    if (!ownerId) {
      showToast({ body: "Seleziona il destinatario", type: "error" });
      return;
    }
    if (!title.trim()) {
      showToast({ body: "Inserisci il titolo del documento", type: "error" });
      return;
    }
    if (!date) {
      showToast({ body: "Seleziona una data", type: "error" });
      return;
    }
    if (!file) {
      showToast({ body: "Allega il file del documento", type: "error" });
      return;
    }
    setIsSaving(true);
    try {
      const stored = await uploadApi.file(file);
      await api.post(`/api/trips/${tripId}/documents`, {
        title: title.trim(),
        date,
        time,
        notes: notes.trim() || undefined,
        ownerId,
        stageId: stageId ? Number(stageId) : null,
        fileUrl: stored.url,
        mimeType: stored.mimeType,
      });
      onSaved();
      onClose();
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Salvataggio non riuscito", type: "error" });
    } finally {
      setIsSaving(false);
    }
  }, [ownerId, title, date, time, notes, file, stageId, tripId, onClose, onSaved, showToast]);

  return (
    <BottomSheet isOpen={true} onOpenChange={(open) => !open && onClose()} label="Carica documento" height="tall" padding={4}>
      <Stack gap={4}>
        <Heading level={4}>Carica documento</Heading>

        <Selector
          label="Destinatario"
          value={ownerId ?? undefined}
          onChange={setOwnerId}
          options={members.map((member) => ({
            value: member.userId,
            label: member.name,
            description: member.username ? `@${member.username}` : undefined,
          }))}
          placeholder="Seleziona un membro"
        />

        <Selector
          label="Tappa collegata"
          isOptional={true}
          hasClear={true}
          value={stageId}
          onChange={setStageId}
          options={stages.map((stage) => ({ value: String(stage.id), label: stage.title }))}
          placeholder="Nessuna tappa"
        />

        <TextInput label="Titolo" value={title} onChange={setTitle} placeholder="Volo di ritorno TP 824" />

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
              placeholder="18:15"
              inputMode="numeric"
            />
          </Stack>
        </Stack>

        <TextArea label="Note" isOptional={true} value={notes} onChange={setNotes} rows={2} />

        <FileInput
          label="File"
          isRequired={true}
          value={file}
          onChange={(files) => setFile(files instanceof File ? files : null)}
          accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
          maxSize={MAX_UPLOAD_CLIENT_BYTES}
          placeholder="Scegli file"
        />

        <Stack direction="horizontal" gap={2}>
          <Button label="Annulla" variant="secondary" width="100%" onClick={onClose} />
          <Button
            label="Carica"
            variant="primary"
            width="100%"
            isLoading={isSaving}
            onClick={() => void submit()}
          />
        </Stack>
      </Stack>
    </BottomSheet>
  );
}