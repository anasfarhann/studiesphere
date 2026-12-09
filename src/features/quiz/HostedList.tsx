"use client";

import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { Figure } from "@/ui/Figure";
import { EmptyState, Meta } from "@/ui/kit";
import { useRise } from "@/ui/motion";
import { forwardedAttrs } from "@/ui/nativeProps";
import { quizCopy as c } from "./copy";
import type { HostedRoom } from "./types";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The rooms you hosted: a client component so the rows can rise in a stagger on mount (see useRise). */
export function HostedList({ rooms }: { rooms: HostedRoom[] }) {
  const rise = useRise();
  if (rooms.length === 0) {
    return <EmptyState title={c.hostedEmptyTitle} body={c.hostedEmpty} figure={<Figure name="hub" label={c.hostedFigure} />} />;
  }
  return (
    <List hasDividers density="spacious">
      {rooms.map((r, i) => {
        const { className, style } = rise(r.id, i);
        return (
          <ListItem
            key={r.id}
            className={className}
            style={style}
            itemKey={r.id}
            href={`/app/quiz/${r.id}`}
            {...forwardedAttrs({ "aria-label": c.openRoom(r.title, r.code) })}
            label={r.title}
            description={
              <Meta>
                {c.status[r.status] ?? r.status} · <time dateTime={r.createdAt}>{dateFmt.format(new Date(r.createdAt))}</time>
              </Meta>
            }
            endContent={
              <Text weight="medium" hasTabularNumbers>
                {r.code}
              </Text>
            }
          />
        );
      })}
    </List>
  );
}
