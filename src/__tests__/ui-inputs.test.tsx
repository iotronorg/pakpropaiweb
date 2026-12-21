/**
 * FE-FOUND-009 — input family and form wiring.
 */
import { act, fireEvent, render as rtlRender, screen } from "@testing-library/react";

/** Focus, then set the whole value (fireEvent.change), as a user typing it would end. */
function type(el: HTMLElement, value: string) {
  fireEvent.focus(el);
  fireEvent.change(el, { target: { value } });
}
const select = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
import { axe } from "jest-axe";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { z } from "zod";
import { Checkbox, RadioGroup, Switch } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { AreaInput, MoneyInput, PhoneInput, parseDecimal, type AreaValue } from "@/components/ui/MarketInputs";
import { ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatNational, isPlausiblePhone, splitE164, toE164 } from "@/lib/format/phone";
import { applyServerErrors, FormErrorSummary, useZodForm } from "@/lib/forms";
import { TestProviders } from "@/test/render";

/** Primitives always render inside the app's providers (their default texts come from the `ui` messages). */
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) => rtlRender(ui, { wrapper: TestProviders, ...options });

describe("phone helpers", () => {
  it("builds E.164 from national, trunk-prefixed and international input", () => {
    expect(toE164("PK", "0300 1234567")).toBe("+923001234567");
    expect(toE164("PK", "300-1234567")).toBe("+923001234567");
    expect(toE164("PK", "923001234567")).toBe("+923001234567");
    expect(toE164("PK", "+971 50 123 4567")).toBe("+971501234567");
    expect(toE164("AE", "0092 300 1234567")).toBe("+923001234567");
    expect(toE164("US", "(201) 555-0123")).toBe("+12015550123");
    expect(toE164("PK", "   ")).toBe("");
  });

  it("splits E.164 with longest dial-code match and US/CA preference", () => {
    expect(splitE164("+971501234567")).toEqual({ country: "AE", national: "501234567" });
    expect(splitE164("+14165550123", "CA")).toEqual({ country: "CA", national: "4165550123" });
    expect(splitE164("+14165550123").country).toBe("US");
    expect(splitE164("+33123456789")).toEqual({ country: null, national: "33123456789" });
  });

  it("formats national numbers and checks plausibility", () => {
    expect(formatNational("PK", "3001234567")).toBe("300 1234567");
    expect(formatNational("US", "2015550123")).toBe("201 555 0123");
    expect(formatNational("PK", "300")).toBe("300");
    expect(isPlausiblePhone("+923001234567")).toBe(true);
    expect(isPlausiblePhone("+92300123")).toBe(false);
    expect(isPlausiblePhone("+33123456789")).toBe(true);
    expect(isPlausiblePhone("03001234567")).toBe(false);
  });
});

describe("parseDecimal", () => {
  it("accepts grouped numbers and limits decimals", () => {
    expect(parseDecimal("1,25,00,000", 0)).toEqual({ ok: true, value: 12500000 });
    expect(parseDecimal("12.5", 2)).toEqual({ ok: true, value: 12.5 });
    expect(parseDecimal("12.", 2)).toEqual({ ok: true, value: 12 });
    expect(parseDecimal("", 2)).toEqual({ ok: true, value: null });
    expect(parseDecimal("12.345", 2)).toEqual({ ok: false });
    expect(parseDecimal("1.5", 0)).toEqual({ ok: false });
    expect(parseDecimal("12a", 2)).toEqual({ ok: false });
  });
});

describe("Field wiring", () => {
  it("labels the control and links helper text", () => {
    render(
      <Field name="title" label="Title" helper="Shown to clients" required>
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText(/Title/);
    expect(input).toHaveAttribute("id", "title");
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toHaveAccessibleDescription("Shown to clients");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("replaces helper with the error and marks the control invalid", () => {
    render(
      <Field name="notes" label="Notes" helper="Optional" error="Too long">
        <Textarea />
      </Field>,
    );
    const area = screen.getByLabelText("Notes");
    expect(area).toHaveAttribute("aria-invalid", "true");
    expect(area).toHaveAccessibleDescription("Too long");
    expect(screen.queryByText("Optional")).not.toBeInTheDocument();
  });

  it("renders groups as fieldset + legend with the error described", () => {
    render(
      <Field group label="Purpose" error="Choose one">
        <RadioGroup name="purpose" options={[{ value: "sale", label: "For sale" }, { value: "rent", label: "For rent" }]} />
      </Field>,
    );
    const group = screen.getByRole("group", { name: "Purpose" });
    expect(group).toHaveAccessibleDescription("Choose one");
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });
});

describe("Checkbox, RadioGroup, Switch", () => {
  it("checkbox supports description and indeterminate", () => {
    render(<Checkbox label="Verified only" description="Hide unverified listings" indeterminate />);
    const box = screen.getByRole("checkbox", { name: "Verified only" }) as HTMLInputElement;
    expect(box.indeterminate).toBe(true);
    expect(box).toHaveAccessibleDescription("Hide unverified listings");
  });

  it("descriptions describe radios and switches but are not part of their names", () => {
    render(
      <>
        <RadioGroup name="r" options={[{ value: "rent", label: "For rent", description: "Monthly" }]} />
        <Switch label="Auto-assign" description="New leads go to the next agent" />
      </>,
    );
    expect(screen.getByRole("radio", { name: "For rent" })).toHaveAccessibleDescription("Monthly");
    expect(screen.getByRole("switch", { name: "Auto-assign" })).toHaveAccessibleDescription("New leads go to the next agent");
  });

  it("radio group reports the chosen value", async () => {
    const onValueChange = jest.fn();
    render(<RadioGroup name="p" value="sale" onValueChange={onValueChange} options={[{ value: "sale", label: "For sale" }, { value: "rent", label: "For rent" }]} />);
    expect(screen.getByRole("radio", { name: "For sale" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "For rent" }));
    expect(onValueChange).toHaveBeenCalledWith("rent");
  });

  it("switch toggles from the button and from its label", async () => {
    const onCheckedChange = jest.fn();
    render(<Switch label="Auto-assign leads" onCheckedChange={onCheckedChange} />);
    const sw = screen.getByRole("switch", { name: "Auto-assign leads" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByText("Auto-assign leads"));
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(onCheckedChange).toHaveBeenNthCalledWith(1, true);
    expect(onCheckedChange).toHaveBeenNthCalledWith(2, false);
  });
});

function PhoneHarness({ initial = "", onValue }: { initial?: string; onValue?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <Field name="phone" label="Phone">
        <PhoneInput
          value={value}
          defaultCountry="PK"
          onChange={(v) => {
            setValue(v);
            onValue?.(v);
          }}
        />
      </Field>
      <button onClick={() => setValue("+14165550123")}>Load</button>
      <output data-testid="phone-value">{value}</output>
    </>
  );
}

describe("PhoneInput", () => {
  it("emits E.164 and formats on blur", async () => {
    render(<PhoneHarness />);
    const input = screen.getByLabelText("Phone");
    type(input, "03001234567");
    expect(screen.getByTestId("phone-value")).toHaveTextContent("+923001234567");
    fireEvent.blur(input);
    expect(input).toHaveValue("300 1234567");
  });

  it("switches country when an international number is pasted", async () => {
    render(<PhoneHarness />);
    const input = screen.getByLabelText("Phone");
    type(input, "+971 50 123 4567");
    expect(screen.getByRole("combobox", { name: "Country code" })).toHaveValue("AE");
    expect(screen.getByTestId("phone-value")).toHaveTextContent("+971501234567");
  });

  it("adopts external value changes and changing country re-emits", async () => {
    render(<PhoneHarness initial="+923001234567" />);
    expect(screen.getByLabelText("Phone")).toHaveValue("300 1234567");
    fireEvent.click(screen.getByRole("button", { name: "Load" }));
    expect(screen.getByLabelText("Phone")).toHaveValue("416 555 0123");
    select(screen.getByRole("combobox", { name: "Country code" }), "GB");
    expect(screen.getByTestId("phone-value")).toHaveTextContent("+444165550123");
  });
});

describe("MoneyInput and AreaInput", () => {
  function MoneyHarness({ currency }: { currency: string }) {
    const [value, setValue] = useState<number | null>(null);
    return (
      <>
        <Field name="price" label="Price">
          <MoneyInput currency={currency} value={value} onChange={setValue} />
        </Field>
        <output data-testid="money-value">{String(value)}</output>
      </>
    );
  }

  it("PKR: whole rupees, lakh/crore grouping on blur, amount in words", async () => {
    render(<MoneyHarness currency="PKR" />);
    const input = screen.getByLabelText("Price");
    type(input, "12500000");
    fireEvent.change(input, { target: { value: "12500000x" } }); // rejected
    fireEvent.change(input, { target: { value: "12500000.5" } }); // PKR: no decimals → rejected
    expect(screen.getByTestId("money-value")).toHaveTextContent("12500000");
    fireEvent.blur(input);
    expect(input).toHaveValue("1,25,00,000");
    expect(screen.getByText("1.25 crore")).toBeInTheDocument();
    expect(screen.getByText("PKR")).toBeInTheDocument();
  });

  it("UX-J9: focusing keeps the selection, so typing over a selected price replaces it", () => {
    function Filled() {
      const [value, setValue] = useState<number | null>(5_000_000);
      return (
        <Field name="price" label="Price">
          <MoneyInput currency="PKR" value={value} onChange={setValue} />
        </Field>
      );
    }
    render(<Filled />);
    const input = screen.getByLabelText("Price") as HTMLInputElement;
    expect(input).toHaveValue("50,00,000");
    // Tabbing in selects the whole field; the raw text replaces the grouped one and stays selected.
    input.setSelectionRange(0, input.value.length);
    act(() => input.focus());
    expect(input).toHaveValue("5000000");
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 7]);
    act(() => input.blur());
    // A caret after "50,00" (4 digits) lands after "5000".
    input.setSelectionRange(5, 5);
    act(() => input.focus());
    expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4]);
  });

  it("AED: decimals allowed, standard grouping", async () => {
    render(<MoneyHarness currency="AED" />);
    const input = screen.getByLabelText("Price");
    type(input, "1250000.50");
    expect(screen.getByTestId("money-value")).toHaveTextContent("1250000.5");
    fireEvent.blur(input);
    expect(input).toHaveValue("1,250,000.5");
  });

  it("area input changes value and unit", async () => {
    const onChange = jest.fn();
    function AreaHarness() {
      const [v, setV] = useState<AreaValue>({ value: 10, unit: "marla" });
      return (
        <Field name="size" label="Size">
          <AreaInput
            value={v}
            onChange={(next) => {
              setV(next);
              onChange(next);
            }}
          />
        </Field>
      );
    }
    render(<AreaHarness />);
    expect(screen.getByLabelText("Size")).toHaveValue("10");
    select(screen.getByRole("combobox", { name: "Unit" }), "kanal");
    expect(onChange).toHaveBeenLastCalledWith({ value: 10, unit: "kanal" });
  });
});

const schema = z.object({
  title: z.string().min(5, "Use at least 5 characters"),
  price: z.number({ error: "Enter a price" }).positive("Enter a price"),
  phone: z.string().refine((v) => isPlausiblePhone(v), "Enter a valid phone number"),
  terms: z.boolean().refine((v) => v, "Accept the terms"),
});

function DemoForm({ onSubmit }: { onSubmit: (values: z.output<typeof schema>) => Promise<void> }) {
  const errorMessage = useErrorMessage();
  const form = useZodForm(schema, { defaultValues: { title: "", price: null as unknown as number, phone: "", terms: false } });
  const { register, control, handleSubmit, formState } = form;
  const e = formState.errors;
  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (values) => {
        try {
          await onSubmit(values);
        } catch (err) {
          applyServerErrors(form, err, ["title", "price", "phone", "terms"], errorMessage);
        }
      })}
    >
      <FormErrorSummary errors={e} labels={{ title: "Title", price: "Price", phone: "Phone", terms: "Terms" }} />
      <Field name="title" label="Title" error={e.title?.message}>
        <Input {...register("title")} />
      </Field>
      <Field name="price" label="Price" error={e.price?.message}>
        <Controller control={control} name="price" render={({ field }) => <MoneyInput currency="PKR" value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />} />
      </Field>
      <Field name="phone" label="Phone" error={e.phone?.message}>
        <Controller control={control} name="phone" render={({ field }) => <PhoneInput defaultCountry="PK" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />} />
      </Field>
      <Field group label="Terms" error={e.terms?.message}>
        <Checkbox id="terms" label="I accept the terms" {...register("terms")} />
      </Field>
      <button type="submit">Save</button>
    </form>
  );
}

describe("form wiring", () => {
  it("validates on blur, then re-validates on change", async () => {
    render(<DemoForm onSubmit={jest.fn()} />);
    const title = screen.getByLabelText("Title");
    await act(async () => type(title, "abc"));
    expect(screen.queryByText("Use at least 5 characters")).not.toBeInTheDocument();
    await act(async () => fireEvent.blur(title));
    expect(await screen.findByText("Use at least 5 characters")).toBeInTheDocument();
    await act(async () => fireEvent.change(title, { target: { value: "abcde" } }));
    expect(screen.queryByText("Use at least 5 characters")).not.toBeInTheDocument();
  });

  it("shows a linked summary when more than 3 fields fail", async () => {
    render(<DemoForm onSubmit={jest.fn()} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Please fix the following (4)");
    fireEvent.click(screen.getByRole("link", { name: "Phone" }));
    expect(screen.getByLabelText("Phone")).toHaveFocus();
  });

  it("maps server field errors to fields and other errors to the summary", async () => {
    const onSubmit = jest.fn().mockRejectedValue(
      new ApiError({ status: 400, code: "validation_error", message: "Invalid input.", fields: { title: ["This title is already used."], listing_ref: ["Reference is locked."] } }),
    );
    const { container } = render(<DemoForm onSubmit={onSubmit} />);
    await act(async () => {
      type(screen.getByLabelText("Title"), "Corner plot DHA");
      type(screen.getByLabelText("Price"), "5000000");
      type(screen.getByLabelText("Phone"), "03001234567");
      fireEvent.click(screen.getByRole("checkbox", { name: "I accept the terms" }));
    });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(onSubmit).toHaveBeenCalledWith({ title: "Corner plot DHA", price: 5000000, phone: "+923001234567", terms: true });
    expect(await screen.findByText("This title is already used.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent("Reference is locked.");
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("accessibility", () => {
  it("input family has no axe violations (default, invalid, disabled)", async () => {
    const { container } = render(
      <form>
        <Field name="a" label="Title" helper="Shown to clients">
          <Input />
        </Field>
        <Field name="b" label="Notes" error="Too long">
          <Textarea />
        </Field>
        <Field name="c" label="Phone">
          <PhoneInput value="" onChange={() => {}} />
        </Field>
        <Field name="d" label="Price">
          <MoneyInput currency="PKR" value={12500000} onChange={() => {}} />
        </Field>
        <Field name="e" label="Size">
          <AreaInput value={{ value: 5, unit: "marla" }} onChange={() => {}} disabled />
        </Field>
        <Field group label="Purpose">
          <RadioGroup name="purpose" options={[{ value: "sale", label: "For sale" }, { value: "rent", label: "For rent", description: "Monthly" }]} />
        </Field>
        <Checkbox label="Verified only" />
        <Switch label="Auto-assign" description="New leads go to the next agent" />
      </form>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
