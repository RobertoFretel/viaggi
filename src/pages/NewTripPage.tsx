import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ISODateString } from "@astryxdesign/core/utils";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Heading } from "@astryxdesign/core/Heading";
import { Stack } from "@astryxdesign/core/Stack";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";

import { AppBrandHeading } from "@/components/Brand";
import { api } from "@/lib/api";
import type { Trip } from "@/lib/types";

export function NewTripPage() {
  const navigate = useNavigate();
  const showToast = useToast();

  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState<ISODateString | undefined>(undefined);
  const [endDate, setEndDate] = useState<ISODateString | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async () => {
    setIsSubmitting(true);
    try {
      const trip = await api.post<Trip>("/api/trips", {
        name: name.trim(),
        destination: destination.trim(),
        description: description.trim(),
        startDate: startDate ?? null,
        endDate: endDate ?? null,
      });
      navigate(`/trips/${trip.id}`, { replace: true });
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Creazione non riuscita", type: "error" });
      setIsSubmitting(false);
    }
  };

  return (
    <Stack gap={5} paddingInline={4} paddingBlock={4} maxWidth={430} style={{ marginInline: "auto" }}>
      <Stack direction="horizontal" vAlign="center" hAlign="between">
        <AppBrandHeading />
        <Button label="Annulla" variant="ghost" size="sm" onClick={() => navigate("/")} />
      </Stack>

      <Heading level={2}>Nuovo viaggio</Heading>

      <Card padding={4}>
        <Stack gap={4}>
          <TextInput label="Nome" value={name} onChange={setName} placeholder="Capodanno a Lisbona" />
          <TextInput
            label="Destinazione"
            value={destination}
            onChange={setDestination}
            placeholder="Lisbona, Portogallo"
          />
          <TextArea
            label="Descrizione"
            isOptional={true}
            value={description}
            onChange={setDescription}
            placeholder="Cosa vi aspetta in questo viaggio"
            rows={3}
          />
          <Stack direction="horizontal" gap={2} wrap="wrap">
            <Stack style={{ flex: 1 }}>
              <DateInput label="Inizio" value={startDate} onChange={setStartDate} hasClear={true} />
            </Stack>
            <Stack style={{ flex: 1 }}>
              <DateInput label="Fine" value={endDate} onChange={setEndDate} hasClear={true} />
            </Stack>
          </Stack>
          <Button
            label="Crea viaggio"
            variant="primary"
            width="100%"
            isLoading={isSubmitting}
            isDisabled={!name.trim() || !destination.trim()}
            onClick={() => void submit()}
          />
        </Stack>
      </Card>
    </Stack>
  );
}