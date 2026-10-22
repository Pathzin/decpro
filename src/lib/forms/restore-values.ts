// React resets uncontrolled forms after a Server Action. Restore each repeated
// text field in order (FAQ questions/answers), rather than copying the first.
export function restoreFormValues(form: HTMLFormElement, snapshot: FormData) {
  const offsets = new Map<string, number>();
  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) || !element.name || element.disabled) continue;
    if (element instanceof HTMLInputElement && ["file", "submit", "button", "reset"].includes(element.type)) continue;
    const values = snapshot.getAll(element.name).filter((value): value is string => typeof value === "string");
    if (element instanceof HTMLInputElement && ["checkbox", "radio"].includes(element.type)) element.checked = values.includes(element.value);
    else if (element instanceof HTMLSelectElement && element.multiple) {
      for (const option of element.options) option.selected = values.includes(option.value);
    } else {
      const offset = offsets.get(element.name) || 0;
      element.value = values[offset] ?? "";
      offsets.set(element.name, offset + 1);
    }
  }
}
