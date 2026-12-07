import { notFound } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";

/** Dev-only app shell without sign-in, used by e2e tests. 404 in production. */
export default function DevShellPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <ShellFrame rail={<AppRail active="home" />}>
      <main>
        <Heading level={1}>Shell</Heading>
      </main>
    </ShellFrame>
  );
}
