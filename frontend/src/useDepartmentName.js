import { usePreferences, useTexts } from './preferences.jsx'

// Returns a function that gives the name of a department in the picked language.
// The department of a shared document is null. The Arabic name can be missing.
export function useDepartmentName() {
  const { language } = usePreferences()
  const texts = useTexts()
  return (department) => {
    if (!department) return texts.sharedWithAll
    return (language === 'ar' && department.name_ar) || department.name_en
  }
}

// Returns a function that says in one word who sees a document: everyone, or its
// department, or "No department".
export function useAccessName() {
  const texts = useTexts()
  const departmentName = useDepartmentName()
  return ({ is_shared, department }) => {
    if (is_shared) return texts.sharedWithAll
    return department ? departmentName(department) : texts.noDepartment
  }
}
