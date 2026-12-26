import { BriefcaseIcon } from "@heroicons/react/24/outline";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Stack } from "@astryxdesign/core/Stack";

export function BrandMark() {
  return (
    <Stack
      direction="horizontal"
      vAlign="center"
      hAlign="center"
      width={36}
      height={36}
      style={{
        background: "var(--color-accent)",
        borderRadius: "var(--radius-lg)",
        color: "var(--color-background-body)",
      }}
    >
      <Icon icon={BriefcaseIcon} size="sm" />
    </Stack>
  );
}

export function AppBrandHeading() {
  return (
    <Stack direction="horizontal" vAlign="center" gap={2}>
      <BrandMark />
      <Heading level={4}>viaggi</Heading>
    </Stack>
  );
}