import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Providers } from "@/app/providers";
import { nativeInputProps } from "./nativeProps";

const LightProviders = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

afterEach(cleanup);

describe("nativeInputProps", () => {
  it("lands required, minlength, maxlength and spellcheck on the <input>", () => {
    render(
      <TextInput label="Code" value="" onChange={() => {}} {...nativeInputProps({ required: true, minLength: 3, maxLength: 7, spellCheck: false })} />,
      { wrapper: LightProviders },
    );
    const input = screen.getByLabelText(/Code/) as HTMLInputElement;
    expect(input.tagName).toBe("INPUT");
    expect(input.required).toBe(true);
    expect(input.minLength).toBe(3);
    expect(input.maxLength).toBe(7);
    expect(input.getAttribute("spellcheck")).toBe("false");
  });

  it("lands required, native maxlength and spellcheck on the <textarea>", () => {
    render(
      <TextArea label="Back" value="" onChange={() => {}} {...nativeInputProps({ required: true, maxLength: 40, spellCheck: false }, "textarea")} />,
      { wrapper: LightProviders },
    );
    const area = screen.getByLabelText(/Back/) as HTMLTextAreaElement;
    expect(area.tagName).toBe("TEXTAREA");
    expect(area.required).toBe(true);
    expect(area.maxLength).toBe(40);
    expect(area.getAttribute("spellcheck")).toBe("false");
  });

  it("adds nothing for rules that are not set", () => {
    expect(nativeInputProps({})).toEqual({});
  });
});
