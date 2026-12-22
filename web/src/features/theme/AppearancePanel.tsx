import {
  setColorSchemePreference,
  useColorSchemePreference,
  type ColorSchemePreference,
} from "@/features/theme/color-scheme";

const options: Array<{ value: ColorSchemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function AppearancePanel() {
  const preference = useColorSchemePreference();

  return (
    <section className="panel appearance-panel">
      <div>
        <h2>Appearance</h2>
        <p>System follows your device. This choice is saved in this browser only.</p>
      </div>
      <fieldset className="segmented">
        <legend className="visually-hidden">Color theme</legend>
        {options.map((option) => (
          <label key={option.value}>
            <input
              checked={preference === option.value}
              name="color-scheme"
              onChange={() => setColorSchemePreference(option.value)}
              type="radio"
              value={option.value}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>
    </section>
  );
}
