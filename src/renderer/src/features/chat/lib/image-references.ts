// Claude Code attaches files that a message mentions as @"path".
const REFERENCE = /[ \t]*@"([^"\n]+\.(?:png|jpe?g|gif|webp))"/gi

export function joinImages(text: string, images: string[]): string {
  return [text, images.map((path) => `@"${path}"`).join(' ')].filter(Boolean).join('\n\n')
}

// Undoes joinImages. Also finds references inside the text.
export function splitImages(message: string): { text: string; images: string[] } {
  const images = Array.from(message.matchAll(REFERENCE), (match) => match[1])
  return { text: images.length > 0 ? message.replace(REFERENCE, '').trim() : message, images }
}
