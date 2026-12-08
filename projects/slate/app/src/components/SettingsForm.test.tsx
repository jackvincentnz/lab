import {
  describe,
  expect,
  it,
  render,
  screen,
  userEvent,
  vi,
} from "@lab/test-utils";
import { SettingsForm } from "./SettingsForm";

type SettingsFormProps = Parameters<typeof SettingsForm>[0];

function renderForm(props: Partial<SettingsFormProps> = {}) {
  const handlers = {
    onSave: vi.fn<SettingsFormProps["onSave"]>(),
    onCancel: vi.fn<SettingsFormProps["onCancel"]>(),
  };
  render(
    <SettingsForm
      settings={{ inProgressLimit: 3 }}
      saving={false}
      failed={false}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

function limitInput() {
  return screen.getByRole("textbox", { name: "Work in progress limit" });
}

describe("SettingsForm", () => {
  it("shows the current work in progress limit", () => {
    renderForm({ settings: { inProgressLimit: 4 } });

    expect(limitInput()).toHaveValue("4");
  });

  it("saves a changed limit", async () => {
    const user = userEvent.setup();
    const { onSave } = renderForm();

    await user.clear(limitInput());
    await user.type(limitInput(), "8");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith({ inProgressLimit: 8 });
  });

  it("replaces the limit with what is typed after clicking it", async () => {
    const user = userEvent.setup();
    const { onSave } = renderForm();

    await user.click(limitInput());
    await user.keyboard("5{Enter}");

    expect(onSave).toHaveBeenCalledWith({ inProgressLimit: 5 });
  });

  it("keeps the limit at most 20", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.clear(limitInput());
    await user.type(limitInput(), "25");

    expect(limitInput()).toHaveValue("2");
  });

  it("cannot save without a limit", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.clear(limitInput());

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("cancels without saving", async () => {
    const user = userEvent.setup();
    const { onSave, onCancel } = renderForm();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("says when the settings could not be saved", () => {
    renderForm({ failed: true });

    expect(
      screen.getByRole("alert", { name: "Could not save your settings" }),
    ).toBeInTheDocument();
  });
});
