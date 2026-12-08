import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";
import { welcomeCopy as copy } from "./copy";
import { Welcome, type WelcomeProfile } from "./Welcome";
import { nextRedirectError, RedirectCatcher } from "../../../tests/helpers/redirect";

const blank: WelcomeProfile = {
  birth_date: null,
  school: null,
  level: null,
  subjects: [],
  heard_from: null,
  marketing_opt_in: false,
};

function fakes() {
  return {
    completeDetails: vi.fn<(form: FormData) => Promise<{ error?: string }>>(async () => ({})),
    saveWelcome: vi.fn<(form: FormData) => Promise<{ error?: string }>>(async () => ({})),
    skipWelcome: vi.fn(async () => {}),
  };
}

const birth = () => screen.getByLabelText(en.birthDateLabel, { selector: "input:not([type=hidden])" });

afterEach(cleanup);

describe("Welcome", () => {
  it("with details missing, asks for them first and offers no skip until they are saved", async () => {
    const actions = fakes();
    render(<Welcome profile={blank} needsDetails actions={actions} />);
    expect(screen.getByRole("heading", { level: 1, name: copy.detailsTitle })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: copy.skip })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(en.nameLabel)).not.toBeInTheDocument();

    await userEvent.type(birth(), "03/04/2001");
    await userEvent.tab();
    await userEvent.click(screen.getByRole("radio", { name: en.roleTeacher }));
    await userEvent.click(screen.getByRole("checkbox", { name: en.termsAgreeLabel }));
    await userEvent.click(screen.getByRole("button", { name: copy.continue }));

    expect(actions.completeDetails).toHaveBeenCalledTimes(1);
    const sent = actions.completeDetails.mock.calls[0][0];
    expect(sent.get("birth_date")).toBe("2001-04-03");
    expect(sent.get("role")).toBe("teacher");
    expect(sent.get("accept_terms")).toBe("on");
    expect(await screen.findByRole("heading", { level: 1, name: copy.welcomeTitle })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.skip })).toBeInTheDocument();
  });

  it("refuses incomplete details on the client and stays on the details part", async () => {
    const actions = fakes();
    render(<Welcome profile={blank} needsDetails actions={actions} />);
    await userEvent.click(screen.getByRole("button", { name: copy.continue }));
    expect(actions.completeDetails).not.toHaveBeenCalled();
    expect((await screen.findAllByText(en.birthDateRequired)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(en.roleRequired).length).toBeGreaterThan(0);
    expect(screen.getAllByText(en.termsRequired).length).toBeGreaterThan(0);
  });

  it("refuses an unreadable typed birth date", async () => {
    const actions = fakes();
    render(<Welcome profile={blank} needsDetails actions={actions} />);
    await userEvent.type(birth(), "15/03/201");
    await userEvent.tab();
    await userEvent.click(screen.getByRole("radio", { name: en.roleStudent }));
    await userEvent.click(screen.getByRole("checkbox", { name: en.termsAgreeLabel }));
    await userEvent.click(screen.getByRole("button", { name: copy.continue }));
    expect(actions.completeDetails).not.toHaveBeenCalled();
    expect((await screen.findAllByText(en.birthDateInvalid)).length).toBeGreaterThan(0);
  });

  it("shows the under-18 notice when the entered birth date is under 18", async () => {
    render(<Welcome profile={blank} needsDetails actions={fakes()} />);
    expect(screen.queryByText(en.underAgeTitle)).not.toBeInTheDocument();
    await userEvent.type(birth(), "15/03/2015");
    await userEvent.tab();
    expect(await screen.findByText(en.underAgeTitle)).toBeInTheDocument();
  });

  it("does not ask again for a stored birth date", () => {
    render(<Welcome profile={{ ...blank, birth_date: "1990-01-02" }} needsDetails actions={fakes()} />);
    expect(screen.queryByLabelText(en.birthDateLabel, { selector: "input:not([type=hidden])" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: en.roleStudent })).toBeInTheDocument();
  });

  it("shows a server error from completeDetails and stays on the details part", async () => {
    const actions = fakes();
    actions.completeDetails.mockResolvedValue({ error: "Something went wrong" });
    render(<Welcome profile={{ ...blank, birth_date: "1990-01-02" }} needsDetails actions={actions} />);
    await userEvent.click(screen.getByRole("radio", { name: en.roleParent }));
    await userEvent.click(screen.getByRole("checkbox", { name: en.termsAgreeLabel }));
    await userEvent.click(screen.getByRole("button", { name: copy.continue }));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: copy.detailsTitle })).toBeInTheDocument();
  });

  it("without missing details, shows the optional part with Skip for now", async () => {
    const actions = fakes();
    render(<Welcome profile={blank} needsDetails={false} actions={actions} />);
    expect(screen.getByRole("heading", { level: 1, name: copy.welcomeTitle })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: copy.skip }));
    expect(actions.skipWelcome).toHaveBeenCalledTimes(1);
    expect(actions.saveWelcome).not.toHaveBeenCalled();
  });

  it("Skip for now leaves the action's redirect to Next.js and shows no error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const onCatch = vi.fn();
    const actions = fakes();
    actions.skipWelcome.mockRejectedValueOnce(nextRedirectError("/app"));
    render(
      <RedirectCatcher onCatch={onCatch}>
        <Welcome profile={blank} needsDetails={false} actions={actions} />
      </RedirectCatcher>,
    );
    await userEvent.click(screen.getByRole("button", { name: copy.skip }));
    await vi.waitFor(() => expect(onCatch).toHaveBeenCalledWith(expect.objectContaining({ digest: "NEXT_REDIRECT;push;/app;307;" })));
    expect(screen.queryByText(copy.saveFailed)).toBeNull();
    consoleError.mockRestore();
  });

  it("Skip for now shows an error when the save fails", async () => {
    const actions = fakes();
    actions.skipWelcome.mockRejectedValueOnce(new Error(copy.saveFailed));
    render(<Welcome profile={blank} needsDetails={false} actions={actions} />);
    await userEvent.click(screen.getByRole("button", { name: copy.skip }));
    expect(await screen.findByText(copy.saveFailed)).toBeInTheDocument();
  });

  it("posts the optional answers, including Other in the person's own words", async () => {
    const actions = fakes();
    render(<Welcome profile={blank} needsDetails={false} actions={actions} />);
    await userEvent.type(screen.getByLabelText(copy.schoolLabel), "SMK Seri");
    await userEvent.type(screen.getByLabelText(copy.levelLabel), "Form 4");
    await userEvent.type(screen.getByLabelText(copy.subjectInputLabel), "Biology{Enter}");
    await userEvent.type(screen.getByLabelText(copy.subjectInputLabel), "Maths");
    await userEvent.click(screen.getByRole("button", { name: copy.addSubject }));
    await userEvent.click(screen.getByRole("radio", { name: "Other" }));
    await userEvent.type(screen.getByLabelText(copy.heardFromOtherLabel), "A poster");
    await userEvent.click(screen.getByRole("checkbox", { name: copy.updatesLabel }));
    await userEvent.click(screen.getByRole("button", { name: copy.save }));

    expect(actions.saveWelcome).toHaveBeenCalledTimes(1);
    const sent = actions.saveWelcome.mock.calls[0][0];
    expect(sent.get("school")).toBe("SMK Seri");
    expect(sent.get("level")).toBe("Form 4");
    expect(sent.getAll("subjects")).toEqual(["Biology", "Maths"]);
    expect(sent.get("heard_from")).toBe("Other");
    expect(sent.get("heard_from_other")).toBe("A poster");
    expect(sent.get("marketing_opt_in")).toBe("on");
  });

  it("removes a subject chip", async () => {
    render(<Welcome profile={{ ...blank, subjects: ["Biology", "Maths"] }} needsDetails={false} actions={fakes()} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Biology" }));
    expect(screen.queryByRole("button", { name: "Remove Biology" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Maths" })).toBeInTheDocument();
  });

  it("stops accepting subjects at 12", async () => {
    const eleven = Array.from({ length: 11 }, (_, i) => `Subject ${i + 1}`);
    render(<Welcome profile={{ ...blank, subjects: eleven }} needsDetails={false} actions={fakes()} />);
    await userEvent.type(screen.getByLabelText(copy.subjectInputLabel), "Subject 12{Enter}");
    expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(12);
    expect(screen.getByText(copy.subjectsFull)).toBeInTheDocument();
    expect(screen.queryByLabelText(copy.subjectInputLabel)).not.toBeInTheDocument();
  });
});
