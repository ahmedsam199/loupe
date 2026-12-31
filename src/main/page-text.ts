// The parts we use of what Chromium tells screen readers about a page.
interface AccessibilityNode {
  nodeId: string
  // Finds the element again, for as long as the page is open.
  backendDOMNodeId?: number
  childIds?: string[]
  // Not worth reading out, though its children can be.
  ignored: boolean
  role?: { value: string }
  name?: { value: string }
  value?: { value: string | number }
  properties?: { name: string; value: { value?: unknown } }[]
}

// These only group or repeat what is inside them.
const HIDDEN_ROLES = ['generic', 'paragraph', 'LabelText', 'MenuListPopup', 'ListMarker']
const STATES = ['checked', 'disabled', 'expanded', 'invalid', 'pressed', 'required', 'selected']

// Describes a page with one line per heading, field, button and so on, such as:
//   [12] textbox "Email" = "me@example.com" (invalid)
// The number is the element's, for clicking it or typing in it.
export function toPageText(nodes: AccessibilityNode[]): string {
  const byId = new Map(nodes.map((node) => [node.nodeId, node]))
  const lines: string[] = []

  // `shown` is the text of the line this node is under, which its parts would only repeat.
  function visit(node: AccessibilityNode, depth: number, shown: string): void {
    const role = node.role?.value ?? ''
    const name = node.name?.value.trim() ?? ''
    const value = String(node.value?.value ?? '')
    const start = `${'  '.repeat(depth)}[${node.backendDOMNodeId}] `

    if (role === 'StaticText') {
      if (name && !shown.includes(name)) lines.push(start + name)
      return
    }

    const isHidden = node.ignored || HIDDEN_ROLES.includes(role)
    if (!isHidden) {
      const states = STATES.filter((state) =>
        node.properties?.some((property) => property.name === state && isOn(property.value.value))
      )
      lines.push(
        start +
          role +
          (name && ` "${name}"`) +
          (value && ` = "${value}"`) +
          (states.length > 0 ? ` (${states.join(', ')})` : '')
      )
    }
    for (const id of node.childIds ?? []) {
      const child = byId.get(id)
      if (child) visit(child, isHidden ? depth : depth + 1, isHidden ? shown : `${name}\n${value}`)
    }
  }

  // The first one is the page itself.
  for (const id of nodes[0]?.childIds ?? []) {
    const child = byId.get(id)
    if (child) visit(child, 0, '')
  }
  return lines.join('\n')
}

// Some are true, others "true" or, for a half checked box, "mixed".
function isOn(value: unknown): boolean {
  return value !== undefined && value !== false && value !== 'false'
}
