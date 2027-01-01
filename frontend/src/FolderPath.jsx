// "/Training/Reports" as "Training / Reports".
function FolderPath({ folder }) {
  const parts = folder.split('/').filter(Boolean)
  return (
    <p className="ap-folder-path">
      <bdi dir="ltr">
        {parts.slice(0, -1).map((part) => `${part} / `)}
        <strong>{parts.at(-1)}</strong>
      </bdi>
    </p>
  )
}

export default FolderPath
