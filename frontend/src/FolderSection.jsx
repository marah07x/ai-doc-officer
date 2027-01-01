import FolderPath from './FolderPath.jsx'
import Icon from './Icon.jsx'

// A folder, and the folders it is in.
// children: who picked it. action: a button at the end, or nothing.
function FolderSection({ title, folder, action, children }) {
  return (
    <section className="ap-section">
      <h3>{title}</h3>
      <div className="ap-folder">
        <span className="dp-details-icon">
          <Icon name="folder" />
        </span>
        <div>
          <FolderPath folder={folder} />
          {children && <p>{children}</p>}
        </div>
        {action}
      </div>
    </section>
  )
}

export default FolderSection
