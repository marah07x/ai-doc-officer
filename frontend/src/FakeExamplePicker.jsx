// Switches between the fake examples. Only shown in fake mode.
function FakeExamplePicker({ examples, value, onChange, disabled }) {
  return (
    <div className="examples" lang="en" dir="ltr">
      <label htmlFor="example">Fake</label>
      <select
        id="example"
        value={value}
        onChange={onChange}
        disabled={disabled}
      >
        {Object.entries(examples).map(([name, example]) => (
          <option key={name} value={name}>
            {example.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export default FakeExamplePicker
