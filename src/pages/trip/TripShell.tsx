import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeftIcon,
  CalendarDaysIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { MobileNavToggle } from "@astryxdesign/core/MobileNav";
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from "@astryxdesign/core/SideNav";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";

import { AppBrandHeading, BrandMark } from "@/components/Brand";
import { api } from "@/lib/api";
import { formatRange } from "@/lib/format";
import type { TripDetailResponse, TripMember } from "@/lib/types";
import { DocumentsTab } from "./DocumentsTab";
import { ItineraryTab } from "./ItineraryTab";
import { MembersTab } from "./MembersTab";
import { SettingsTab } from "./SettingsTab";

export type TripTabId = "itinerary" | "documents" | "members" | "settings";

interface TripShellProps {
  onTabChange?: (tab: TripTabId) => void;
}

export function TripShell(_props: TripShellProps = {}) {
  const { id } = useParams();
  const tripId = Number(id);
  const navigate = useNavigate();

  const [data, setData] = useState<TripDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<TripTabId>("itinerary");

  const refreshTrip = useCallback(async () => {
    const detail = await api.get<TripDetailResponse>(`/api/trips/${tripId}`);
    setData(detail);
    return detail;
  }, [tripId]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await refreshTrip();
      } catch {
        if (active) navigate("/", { replace: true });
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshTrip, navigate]);

  if (isLoading) {
    return (
      <Center minHeight="100dvh">
        <Spinner label="Caricamento…" />
      </Center>
    );
  }
  if (!data) return null;

  const { trip, role, members } = data;
  const isAdmin = role === "admin";
  const subtitle = `${formatRange(trip.startDate, trip.endDate)} · ${members.length} amici`;

  const tabs: { id: TripTabId; label: string; icon: ReactNode; adminOnly?: boolean }[] = [
    { id: "itinerary", label: "Itinerario", icon: <Icon icon={CalendarDaysIcon} /> },
    { id: "documents", label: "Documenti", icon: <Icon icon={DocumentTextIcon} /> },
    { id: "members", label: "Membri", icon: <Icon icon={UserGroupIcon} /> },
    { id: "settings", label: "Impostazioni", icon: <Icon icon={Cog6ToothIcon} />, adminOnly: true },
  ];
  const visibleTabs = tabs.filter((entry) => !entry.adminOnly || isAdmin);

  const navItems = visibleTabs.map((entry) => (
    <SideNavItem
      key={entry.id}
      label={entry.label}
      icon={entry.icon}
      isSelected={tab === entry.id}
      onClick={() => setTab(entry.id)}
    />
  ));

  return (
    <AppShell
      height="fill"
      contentPadding={0}
      topNav={
        <TopNav
          label="Navigazione del viaggio"
          heading={
            <Stack direction="horizontal" vAlign="center" gap={2}>
              <MobileNavToggle label="Apri navigazione" />
              <Stack gap={0} vAlign="center">
                <Heading level={5}>{trip.name}</Heading>
                <Text type="supporting" color="secondary">
                  {subtitle}
                </Text>
              </Stack>
            </Stack>
          }
          endContent={
            <Stack direction="horizontal" vAlign="center" gap={1}>
              <Button
                label="Torna ai miei viaggi"
                variant="ghost"
                isIconOnly={true}
                icon={<Icon icon={ArrowLeftIcon} />}
                onClick={() => navigate("/")}
              />
              <Badge label={isAdmin ? "Admin" : "Membro"} />
            </Stack>
          }
        />
      }
      sideNav={
        <SideNav
          header={<SideNavHeading heading="viaggi" headingHref="/" icon={<BrandMark />} />}
        >
          <SideNavSection title="Viaggio">{navItems}</SideNavSection>
        </SideNav>
      }
      mobileNav={{ hasToggle: false }}
    >
      {tab === "itinerary" ? (
        <ItineraryTab tripId={tripId} trip={trip} isAdmin={isAdmin} onChanged={() => void refreshTrip()} />
      ) : null}
      {tab === "documents" ? (
        <DocumentsTab tripId={tripId} isAdmin={isAdmin} members={members} onChanged={() => void refreshTrip()} />
      ) : null}
      {tab === "members" ? (
        <MembersTab tripId={tripId} isAdmin={isAdmin} members={members} onChanged={() => void refreshTrip()} />
      ) : null}
      {tab === "settings" && isAdmin ? (
        <SettingsTab trip={trip} members={members} onChanged={() => void refreshTrip()} />
      ) : null}
    </AppShell>
  );
}