// "/Training/Reports" as "Training / Reports". Only to show it: the backend must
// always get the folder exactly as it is in the filing guide.
export function folderLabel(folder) {
  return folder.split('/').filter(Boolean).join(' / ')
}
