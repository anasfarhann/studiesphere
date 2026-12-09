import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const seen: { pages: unknown[] }[] = [];
vi.mock("./FolderPages", () => ({
  FolderPages: (props: { pages: unknown[] }) => {
    seen.push(props);
    return null;
  },
}));

import { FolderView } from "./views";

describe("FolderView", () => {
  it("passes the client list only the id and title of each page", () => {
    const rows = [{ id: "p1", title: "One", content: "secret body", user_id: "u", created_at: "x" }];
    render(
      <FolderView
        folder={{ id: "f1", name: "Bio", color: "#dc2626" }}
        pages={rows}
        audioPageIds={new Set()}
        folders={[]}
      />,
    );
    expect(seen.at(-1)!.pages).toEqual([{ id: "p1", title: "One" }]);
  });
});
