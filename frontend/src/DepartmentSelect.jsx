import { useDepartmentName } from './useDepartmentName.js'

// Picks one department. value is its id as a text.
// children: the other options, above the departments.
function DepartmentSelect({
  label,
  value,
  onChange,
  departments,
  disabled,
  children,
}) {
  const departmentName = useDepartmentName()
  return (
    <label className="field">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        {children}
        {departments.map((department) => (
          <option key={department.id} value={department.id}>
            {departmentName(department)}
          </option>
        ))}
      </select>
    </label>
  )
}

export default DepartmentSelect
