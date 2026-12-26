import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowTopRightOnSquareIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MapPinIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import type { ISODateString } from "@astryxdesign/core/utils";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Carousel, type CarouselHandle } from "@astryxdesign/core/Carousel";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";

import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { addDays, formatDayLabel, formatDayTime, formatRange, isPastDay, todayIso } from "@/lib/format";
import type { Stage, TravelDocument } from "@/lib/types";
import { StageFormSheet } from "./StageFormSheet";

interface ItineraryTabProps {
  tripId: number;
  trip: { startDate: ISODateString | null; endDate: ISODateString | null };
  isAdmin: boolean;
  onChanged: () => void;
}

export function ItineraryTab({ tripId, trip, isAdmin, onChanged }: ItineraryTabProps) {
  const showToast = useToast();
  const { user } = useSession();
  const meId = user?.id ?? "";
  const [stages, setStages] = useState<Stage[]>([]);
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<ISODateString>(todayIso());
  const [detailStage, setDetailStage] = useState<Stage | null>(null);
  const [formStage, setFormStage] = useState<Stage | null | "new" | null>(null);
  const carouselHandle = useRef<CarouselHandle>(null);
  const carouselRootRef = useRef<HTMLDivElement>(null);
  const suppressScrollSyncUntil = useRef(0);
  const stagesRef = useRef<Stage[]>([]);
  stagesRef.current = stages;

  useEffect(() => {
    const root = carouselRootRef.current;
    if (!root || stages.length === 0) return;
    const cards = Array.from(root.querySelectorAll<HTMLElement>(".stage-card"));
    if (cards.length === 0) return;
    let candidate: HTMLElement | null = cards[0] ?? null;
    while (candidate && !(candidate.scrollWidth > candidate.clientWidth + 1)) {
      candidate = candidate.parentElement;
    }
    if (!candidate) return;
    const scroller = candidate;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (Date.now() < suppressScrollSyncUntil.current) return;
        const scrollerRect = scroller.getBoundingClientRect();
        let bestIndex = -1;
        let bestFraction = 0;
        cards.forEach((card, index) => {
          const rect = card.getBoundingClientRect();
          const visible =
            Math.min(rect.right, scrollerRect.right) - Math.max(rect.left, scrollerRect.left);
          const fraction = rect.width > 0 ? visible / rect.width : 0;
          if (fraction > bestFraction) {
            bestFraction = fraction;
            bestIndex = index;
          }
        });
        const stage = bestIndex >= 0 ? stagesRef.current[bestIndex] : undefined;
        if (stage) {
          setSelectedDate((current) => (current === stage.date ? current : stage.date));
        }
      });
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", onScroll);
    };
  }, [stages.length]);

  const load = useCallback(async () => {
    try {
      const [stageList, documentList] = await Promise.all([
        api.get<Stage[]>(`/api/trips/${tripId}/stages`),
        api.get<TravelDocument[]>(`/api/trips/${tripId}/documents?scope=all`),
      ]);
      setStages(stageList);
      setDocuments(documentList);
    } catch (error) {
      showToast({ body: error instanceof Error ? error.message : "Caricamento non riuscito", type: "error" });
    } finally {
      setIsLoading(false);
    }
  }, [tripId, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const days = useMemo<ISODateString[]>(() => {
    if (trip.startDate && trip.endDate) {
      const list: ISODateString[] = [];
      let cursor = trip.startDate;
      while (cursor <= trip.endDate && list.length < 366) {
        list.push(cursor);
        cursor = addDays(cursor, 1);
      }
      return list;
    }
    return [...new Set(stages.map((stage) => stage.date))].sort();
  }, [trip.startDate, trip.endDate, stages]);

  useEffect(() => {
    if (days.length === 0) return;
    setSelectedDate((current) => (days.includes(current) ? current : todayIso() >= days[0]! && todayIso() <= (trip.endDate ?? days[0]!) ? todayIso() : days[0]!));
  }, [days, trip.endDate]);

  const dayIndex = days.indexOf(selectedDate);
  const today = todayIso();

  const stepDay = (delta: number) => {
    if (days.length === 0) return;
    const nextIndex = Math.min(Math.max((dayIndex < 0 ? 0 : dayIndex) + delta, 0), days.length - 1);
    const nextDay = days[nextIndex];
    if (!nextDay) return;
    setSelectedDate(nextDay);
    const firstStageIndex = stages.findIndex((stage) => stage.date === nextDay);
    if (firstStageIndex >= 0) {
      suppressScrollSyncUntil.current = Date.now() + 700;
      carouselHandle.current?.scrollTo(firstStageIndex);
    }
  };

  if (isLoading) {
    return (
      <Center padding={4}>
        <Spinner label="Caricamento…" />
      </Center>
    );
  }

  const stageDocuments = (stage: Stage) => {
    const all = documents.filter((document) => document.stageId === stage.id);
    const mine = all.filter((document) => document.ownerId === meId);
    return mine.length > 0 ? mine : all;
  };

  return (
    <Stack gap={4} padding={4}>
      <Stack direction="horizontal" vAlign="center" hAlign="between" gap={2}>
        <Stack gap={0.5}>
          <Heading level={3}>Itinerario</Heading>
          <Text type="supporting" color="secondary">
            {stages.length === 1 ? "1 tappa prevista" : `${stages.length} tappe previste`} ·{" "}
            {formatRange(trip.startDate, trip.endDate)}
          </Text>
        </Stack>
        {isAdmin ? (
          <Button
            label="Nuova tappa"
            variant="primary"
            size="sm"
            icon={<Icon icon={PlusIcon} />}
            onClick={() => setFormStage("new")}
          />
        ) : null}
      </Stack>

      {stages.length === 0 ? (
        <EmptyState
          isCompact={true}
          title="Itinerario vuoto"
          description={
            isAdmin
              ? "Aggiungi la prima tappa del viaggio con il pulsante Nuova tappa."
              : "L'amministratore del gruppo aggiungerà le tappe del viaggio."
          }
        />
      ) : (
        <Carousel
          ref={carouselRootRef}
          handleRef={carouselHandle}
          gap={2}
          hasSnap={true}
          padding={1}
          label="Tappe del viaggio"
          hasButtons={false}
        >
          {stages.map((stage) => {
            const past = isPastDay(stage.date, stage.time);
            const myTickets = documents.filter(
              (document) => document.stageId === stage.id && document.ownerId === meId,
            );
            const quickTicket = myTickets[0] ?? null;
            return (
              <Stack key={stage.id} className="stage-card">
                <Card key={stage.id} width={280} padding={0} height={380}>
                <Stack
                  as="button"
                  gap={0}
                  height="100%"
                  onClick={() => setDetailStage(stage)}
                  style={{
                    border: "none",
                    background: "transparent",
                    padding: 0,
                    textAlign: "left",
                    width: "100%",
                    cursor: "pointer",
                  }}
                >
                  <Stack width="100%" height={140} style={{ overflow: "hidden" }}>
                    {stage.imageUrl ? (
                      <img
                        src={stage.imageUrl}
                        alt=""
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <Stack
                        direction="horizontal"
                        vAlign="center"
                        hAlign="center"
                        height="100%"
                        style={{ background: "var(--color-background-muted)" }}
                      >
                        <Icon icon={CalendarDaysIcon} size="lg" color="secondary" />
                      </Stack>
                    )}
                  </Stack>
                  <Stack gap={2} padding={3} style={{ flex: 1 }}>
                    <Stack direction="horizontal" vAlign="center" hAlign="between" gap={2}>
                      <Text type="supporting" color="secondary" hasStrikethrough={past}>
                        {formatDayTime(stage.date, stage.time)}
                      </Text>
                      {past ? (
                        <Text type="supporting" color="secondary">
                          Completata
                        </Text>
                      ) : null}
                    </Stack>
                    <Heading level={5} hasStrikethrough={past} maxLines={2}>
                      {stage.title}
                    </Heading>
                    {stage.location ? (
                      <Stack direction="horizontal" vAlign="center" gap={1}>
                        <Icon icon={MapPinIcon} size="sm" color="secondary" />
                        <Text type="supporting" color="secondary" maxLines={1}>
                          {stage.location}
                        </Text>
                      </Stack>
                    ) : null}
                    {stage.description ? (
                      <Text type="supporting" color="secondary" maxLines={3}>
                        {stage.description}
                      </Text>
                    ) : null}
                    <Stack direction="horizontal" vAlign="center" hAlign="between" gap={2} style={{ marginTop: "auto" }}>
                      <Text type="supporting" color="secondary">
                        Tocca per i dettagli
                      </Text>
                      <Stack direction="horizontal" vAlign="center" gap={1}>
                        {quickTicket ? (
                          <Button
                            label="Apri biglietto"
                            variant="ghost"
                            isIconOnly={true}
                            size="sm"
                            icon={<Icon icon={ArrowTopRightOnSquareIcon} />}
                            href={quickTicket.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(event) => event.stopPropagation()}
                          />
                        ) : null}
                        {isAdmin ? <Icon icon={PencilSquareIcon} size="sm" color="secondary" /> : null}
                      </Stack>
                    </Stack>
                  </Stack>
                </Stack>
                </Card>
              </Stack>
            );
          })}
        </Carousel>
      )}

      <Stack height={84} />

      <Stack
        direction="horizontal"
        vAlign="center"
        gap={2}
        paddingInline={4}
        paddingBlock={2}
        style={{
          position: "fixed",
          insetInline: 0,
          bottom: 0,
          background: "var(--color-background-surface)",
          borderTop: "var(--border-width-sm, 1px) solid var(--color-border)",
        }}
      >
        <Button
          label="Giorno precedente"
          variant="secondary"
          isIconOnly={true}
          icon={<Icon icon={ChevronLeftIcon} />}
          isDisabled={days.length === 0 || (dayIndex >= 0 && dayIndex <= 0)}
          onClick={() => stepDay(-1)}
        />
        <Stack gap={0} hAlign="center" style={{ flex: 1 }}>
          <Text weight="bold" justify="center">
            {formatDayLabel(selectedDate)}
          </Text>
          <Text type="supporting" color="secondary" justify="center">
            {days.length > 0 && dayIndex >= 0 ? `Giorno ${dayIndex + 1} di ${days.length}` : "Giorno"}
            {selectedDate === today ? " · Oggi" : ""}
          </Text>
        </Stack>
        <Button
          label="Giorno successivo"
          variant="secondary"
          isIconOnly={true}
          icon={<Icon icon={ChevronRightIcon} />}
          isDisabled={days.length === 0 || (dayIndex >= 0 && dayIndex >= days.length - 1)}
          onClick={() => stepDay(1)}
        />
      </Stack>

      {detailStage ? (
        <BottomSheet
          isOpen={true}
          onOpenChange={(open) => {
            if (!open) setDetailStage(null);
          }}
          label={`Dettagli: ${detailStage.title}`}
          height="tall"
          padding={4}
        >
          <Stack gap={3}>
            {detailStage.imageUrl ? (
              <img
                src={detailStage.imageUrl}
                alt=""
                style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: "var(--radius-md)" }}
              />
            ) : null}
            <Stack gap={1}>
              <Heading level={4}>{detailStage.title}</Heading>
              <Text type="supporting" color="secondary">
                {formatDayTime(detailStage.date, detailStage.time)}
              </Text>
            </Stack>
            {detailStage.location ? (
              <Stack direction="horizontal" vAlign="center" gap={1}>
                <Icon icon={MapPinIcon} size="sm" color="secondary" />
                <Text type="supporting" color="secondary">
                  {detailStage.location}
                </Text>
              </Stack>
            ) : null}
            {detailStage.description ? <Text>{detailStage.description}</Text> : null}

            <Stack gap={2}>
              <Text type="label">Documenti della tappa</Text>
              {stageDocuments(detailStage).length === 0 ? (
                <Text type="supporting" color="secondary">
                  Nessun documento collegato.
                </Text>
              ) : (
                <List hasDividers={true} edge="flush">
                  {stageDocuments(detailStage).map((document) => (
                    <ListItem
                      key={document.id}
                      label={document.title}
                      description={
                        <Text type="supporting" color="secondary">
                          {document.ownerName} · {formatDayTime(document.date, document.time)}
                        </Text>
                      }
                      endContent={
                        <Button
                          label="Apri biglietto"
                          variant="ghost"
                          isIconOnly={true}
                          icon={<Icon icon={ArrowTopRightOnSquareIcon} />}
                          href={document.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    />
                  ))}
                </List>
              )}
            </Stack>

            {isAdmin ? (
              <Stack direction="horizontal" gap={2}>
                <Button
                  label="Modifica"
                  variant="secondary"
                  width="100%"
                  onClick={() => {
                    setFormStage(detailStage);
                    setDetailStage(null);
                  }}
                />
              </Stack>
            ) : null}
          </Stack>
        </BottomSheet>
      ) : null}

      {formStage !== null ? (
        <StageFormSheet
          tripId={tripId}
          stage={formStage === "new" ? null : formStage}
          defaultDate={selectedDate}
          onClose={() => setFormStage(null)}
          onSaved={() => {
            void load();
            onChanged();
          }}
        />
      ) : null}
    </Stack>
  );
}