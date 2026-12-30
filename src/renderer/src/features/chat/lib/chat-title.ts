import { splitImages } from './image-references'

// Chats are titled with their first message, which can be only images.
export function getChatTitle(message: string): string {
  return splitImages(message).text || 'Image'
}
