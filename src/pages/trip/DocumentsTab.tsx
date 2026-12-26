import { useCallback, useEffect, useState } from "react";
import {
  ArrowTopRightOnSquareIcon,
  ArrowUpTrayIcon,
  DocumentTextIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Stack } from "@astryxdesign/core/Stack";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";

import { api } from "@/lib/api";
import { formatDayTime } from "@/lib/format";
import type { TravelDocument, TripMember } from "@/lib/types";
import { DocumentFormSheet } from "./DocumentFormSheet";

interface DocumentsTabProps {
  tripId: number;
  isAdmin: boolean;
  members: TripMember[];
  onChanged: () => void;
}

type Scope = "mine" | "all";

export function DocumentsTab({ tripId, isAdmin, members, onChanged }: DocumentsTabProps) {
  const showToast = useToast();
  const [scope, setScope] = useState<Scope>("mine");
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [isLoading, isLoadingFlag] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await api.get<TravelDocument[]>(`/api/trips/${tripId}/documents?scope=${scope}`);
      setDocuments(list);
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Caricamento non riuscito", type: "error" });
    } finally {
      isLoadingFlag(false);
    }
  }, [tripId, scope, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const upcoming = documents.filter((document) => !document.past);
  const past = documents.filter((document) => document.past);

  const remove = async (document: TravelDocument) => {
    try {
      await api.delete(`/api/trips/${tripId}/documents/${document.id}`);
      await load();
      onChanged();
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Eliminazione non riuscita", type: "error" });
    }
  };

  const renderDocument = (document: TravelDocument) => (
    <ListItem
      key={document.id}
      startContent={
        <Stack
          direction="horizontal"
          vAlign="center"
          hAlign="center"
          width={40}
          height={40}
          style={{
            background: "var(--color-background-muted)",
            borderRadius: "var(--radius-md)",
          }}
        >
          <Icon icon={DocumentTextIcon} size="sm" color="secondary" />
        </Stack>
      }
      label={
        <Text hasStrikethrough={document.past} color={document.past ? "secondary" : "primary"}>
          {document.title}
        </Text>
      }
      description={
        <Stack direction="horizontal" vAlign="center" gap={1} wrap="wrap">
          <Text type="supporting" color="secondary" hasStrikethrough={document.past}>
            {formatDayTime(document.date, document.time)}
          </Text>
          {scope === "all" ? (
            <Text type="supporting" color="secondary" hasStrikethrough={document.past}>
              · {document.ownerName} (@{document.ownerUsername ?? document.ownerName})
            </Text>
          ) : null}
          {document.stageTitle ? <Badge label={`Tappa: ${document.stageTitle}`} /> : null}
        </Stack>
      }
      endContent={
        <Stack direction="horizontal" vAlign="center" gap={1}>
          <Button
            label="Apri"
            variant="ghost"
            isIconOnly={true}
            icon={<Icon icon={ArrowTopRightOnSquareIcon} />}
            href={document.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
          />
          {isAdmin ? (
            <Button
              label="Elimina"
              variant="ghost"
              isIconOnly={true}
              icon={<Icon icon={TrashIcon} color="error" />}
              onClick={() => void remove(document)}
            />
          ) : null}
        </Stack>
      }
    />
  );

  return (
    <Stack gap={4} padding={4}>
      <Stack direction="horizontal" vAlign="center" hAlign="between" gap={2}>
        <Stack gap={0.5}>
          <Heading level={3}>Documenti</Heading>
          <Text type="supporting" color="secondary">
            Ordinati dai prossimi ai passati
          </Text>
        </Stack>
        {isAdmin ? (
          <Button
            label="Carica"
            variant="primary"
            size="sm"
            icon={<Icon icon={ArrowUpTrayIcon} />}
            onClick={() => setIsFormOpen(true)}
          />
        ) : null}
      </Stack>

      <TabList
        layout="fill"
        value={scope}
        onChange={(value) => {
          isLoadingFlag(true);
          setScope(value as Scope);
        }}
      >
        <Tab value="mine" label="Miei documenti" />
        <Tab value="all" label="Tutti i documenti" />
      </TabList>

      {upcoming.length === 0 && past.length === 0 ? (
        <EmptyState
          isCompact={true}
          title="Nessun documento"
          description={
            isAdmin
              ? "Carica prenotazioni, voucher e altri documenti di viaggio."
              : "I documenti caricati dall'amministratore appariranno qui."
          }
        />
      ) : null}

      {upcoming.length > 0 ? (
        <Stack gap={2}>
          <Heading level={5}>Prossimi</Heading>
          <List hasDividers={false} edge="flush">
            {upcoming.map(renderDocument)}
          </List>
        </Stack>
      ) : null}

      {past.length > 0 ? (
        <Stack gap={2}>
          <Heading level={5}>Passati</Heading>
          <List hasDividers={false} edge="flush">
            {past.map(renderDocument)}
          </List>
        </Stack>
      ) : null}

      {isFormOpen ? (
        <DocumentFormSheet
          tripId={tripId}
          members={members}
          onClose={() => setIsFormOpen(false)}
          onSaved={() => {
            void load();
            onChanged();
          }}
        />
      ) : null}
    </Stack>
  );
}